import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from '@xyflow/react';
import { Activity, AlertTriangle, CheckCircle2, Flame, ShieldAlert } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import { AtlasNodeCard, type AtlasFlowNodeData } from '../../graph/nodes/AtlasNodeCard';
import { computeElkLayout } from '../../lib/elkLayout';

const nodeTypes = { atlasNode: AtlasNodeCard };
const edgeTypes = { atlasEdge: AtlasEdge };

export function FailureSimulatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialScenario = searchParams.get('scenario') || atlasSnapshot.failureScenarios[0]?.id;
  const [selectedId, setSelectedId] = useState(initialScenario);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  const scenario = useMemo(
    () =>
      atlasSnapshot.failureScenarios.find((s) => s.id === selectedId) ||
      atlasSnapshot.failureScenarios[0],
    [selectedId]
  );

  useEffect(() => {
    const p = searchParams.get('scenario');
    if (p && p !== selectedId) setSelectedId(p);
  }, [searchParams]);

  useEffect(() => {
    if (!scenario) return;
    let cancelled = false;
    const failedSet = new Set(scenario.failedNodeIds);
    const degradedSet = new Set(scenario.degradedNodeIds);

    const l1Nodes = atlasSnapshot.nodes.filter(
      (n) =>
        n.zoomLevel === 1 ||
        failedSet.has(n.id) ||
        degradedSet.has(n.id) ||
        scenario.unaffectedNodeIds.includes(n.id)
    );
    const visIds = new Set(l1Nodes.map((n) => n.id));

    const rawNodes: Node[] = l1Nodes.map((archNode) => {
      let highlightState: AtlasFlowNodeData['highlightState'] = 'none';
      if (failedSet.has(archNode.id)) highlightState = 'failed';
      else if (degradedSet.has(archNode.id)) highlightState = 'degraded';
      else highlightState = 'unaffected';

      return {
        id: archNode.id,
        type: 'atlasNode',
        position: { x: 0, y: 0 },
        data: {
          archNode,
          zoomLevel: archNode.zoomLevel,
          hasChildren: false,
          isCollapsed: false,
          isSelected: archNode.id === scenario.targetNodeId,
          highlightState,
        } satisfies AtlasFlowNodeData,
      };
    });

    const rawEdges: Edge[] = atlasSnapshot.edges
      .filter((e) => visIds.has(e.source) && visIds.has(e.target))
      .map((archEdge) => {
        const touchesFailed = failedSet.has(archEdge.source) || failedSet.has(archEdge.target);
        return {
          id: archEdge.id,
          source: archEdge.source,
          target: archEdge.target,
          type: 'atlasEdge',
          animated: touchesFailed,
          markerEnd: { type: MarkerType.ArrowClosed },
          data: {
            archEdge,
            showLabel: false,
            isHighlighted: touchesFailed,
            isDimmed: !touchesFailed,
            isActiveFlow: touchesFailed,
          } satisfies AtlasFlowEdgeData,
        };
      });

    computeElkLayout(rawNodes, rawEdges, 'RIGHT').then((posMap) => {
      if (cancelled) return;
      setNodes(rawNodes.map((n) => ({ ...n, position: posMap.get(n.id) || { x: 0, y: 0 } })));
      setEdges(rawEdges);
    });

    return () => {
      cancelled = true;
    };
  }, [scenario]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      {/* Scenario Picker */}
      <aside className="lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col max-h-56 lg:max-h-none overflow-hidden">
        <div className="p-3 border-b border-[var(--border-subtle)]">
          <h1 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-rose-400" /> Failure Simulator ({atlasSnapshot.failureScenarios.length})
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            100% client-side hypothetical simulation. Zero calls to production services.
          </p>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {atlasSnapshot.failureScenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setSelectedId(sc.id);
                const next = new URLSearchParams(searchParams);
                next.set('scenario', sc.id);
                setSearchParams(next, { replace: true });
              }}
              data-testid={`sim-scenario-${sc.id}`}
              className={`w-full text-left px-2.5 py-2 rounded-md border text-xs transition-colors ${
                sc.id === scenario.id
                  ? 'bg-rose-500/12 border-rose-500/40 text-[var(--text-primary)] font-medium'
                  : 'border-transparent hover:bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="truncate">{sc.title}</div>
              <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] mt-0.5">
                {sc.severity} · {sc.failedNodeIds.length} failed · {sc.degradedNodeIds.length} degraded
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Simulation Output */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="p-3.5 rounded-xl border border-rose-500/35 bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 font-mono text-[10px] font-bold uppercase">
                SIMULATED {scenario.severity}
              </span>
              <h2 className="text-sm sm:text-base font-bold font-display text-[var(--text-primary)]">
                {scenario.title}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">{scenario.summary}</p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="px-2 py-1 rounded bg-rose-500/15 text-rose-400">Failed: {scenario.failedNodeIds.length}</span>
            <span className="px-2 py-1 rounded bg-amber-500/15 text-amber-400">Degraded: {scenario.degradedNodeIds.length}</span>
            <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400">Unaffected: {scenario.unaffectedNodeIds.length}</span>
          </div>
        </div>

        {/* Impact Graph */}
        <div className="h-[320px] rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-app)]">
          <ReactFlowProvider>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--grid-dot)" />
            </ReactFlow>
          </ReactFlowProvider>
        </div>

        {/* Impact Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-lg border border-rose-500/30 bg-[var(--bg-surface)] space-y-1.5">
            <div className="font-semibold text-rose-400 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Customer Feature Impact
            </div>
            <ul className="space-y-1 text-[var(--text-secondary)] list-disc list-inside">
              {scenario.customerFeatureImpact.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div className="p-3.5 rounded-lg border border-amber-500/30 bg-[var(--bg-surface)] space-y-1.5">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Technician Feature Impact
            </div>
            <ul className="space-y-1 text-[var(--text-secondary)] list-disc list-inside">
              {scenario.technicianFeatureImpact.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-[var(--bg-surface)] space-y-1.5">
            <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Unaffected Services
            </div>
            <ul className="space-y-1 text-[var(--text-secondary)] list-disc list-inside">
              {scenario.unaffectedServices.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </div>
        </div>

        {/* Verified Behaviors & Recovery */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
            <div className="font-semibold text-[var(--text-primary)]">Expected System Behavior</div>
            {scenario.expectedBehavior.map((b, i) => (
              <div key={i} className="p-2 rounded bg-[var(--bg-panel)] flex items-start justify-between gap-2">
                <span className="text-[var(--text-secondary)]">{b.text}</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-400 font-mono text-[10px] shrink-0">
                  {b.verified ? 'VERIFIED' : 'HYPOTHETICAL'}
                </span>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
            <div className="font-semibold text-[var(--text-primary)]">Recovery Procedures &amp; Data Consistency</div>
            {scenario.recoveryProcedures.map((r, i) => (
              <div key={i} className="p-2 rounded bg-[var(--bg-panel)] text-[var(--text-secondary)]">
                {r.text}
              </div>
            ))}
            <div className="p-2 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <strong>Data Consistency:</strong> {scenario.dataConsistencyImplications}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> Checks: {scenario.monitoringChecks.join(' · ')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
