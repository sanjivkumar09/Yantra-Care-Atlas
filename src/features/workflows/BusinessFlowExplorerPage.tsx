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
import {
  AlertCircle,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { MermaidDiagram } from '../../components/MermaidDiagram';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import { AtlasNodeCard, type AtlasFlowNodeData } from '../../graph/nodes/AtlasNodeCard';
import { computeElkLayout } from '../../lib/elkLayout';
import { useAtlasStore } from '../../stores/useAtlasStore';

const nodeTypes = { atlasNode: AtlasNodeCard };
const edgeTypes = { atlasEdge: AtlasEdge };

type WorkflowViewMode = 'flowchart' | 'sequence' | 'state' | 'dataflow' | 'text';

export function BusinessFlowExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectNode } = useAtlasStore();

  const initialId = searchParams.get('id') || atlasSnapshot.workflows[0]?.id;
  const [selectedWfId, setSelectedWfId] = useState(initialId);
  const [viewMode, setViewMode] = useState<WorkflowViewMode>('flowchart');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1800);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [flowNodes, setFlowNodes] = useState<Node[]>([]);
  const [flowEdges, setFlowEdges] = useState<Edge[]>([]);

  const workflow = useMemo(
    () =>
      atlasSnapshot.workflows.find((w) => w.id === selectedWfId) ||
      atlasSnapshot.workflows[0],
    [selectedWfId]
  );

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && paramId !== selectedWfId) {
      setSelectedWfId(paramId);
      setActiveStepIdx(0);
      setPlaying(false);
    }
  }, [searchParams]);

  // Playback timer
  useEffect(() => {
    if (!playing || !workflow) return;
    const timer = setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev + 1 >= workflow.steps.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => clearInterval(timer);
  }, [playing, speedMs, workflow]);

  // Compute ELK layout once per selected workflow (never re-run on step playback!)
  const [wfLayoutPos, setWfLayoutPos] = useState<Map<string, { x: number; y: number }>>(new Map());

  useEffect(() => {
    if (!workflow) return;
    let cancelled = false;
    const nodeIds = new Set<string>();
    for (const s of workflow.steps) {
      nodeIds.add(s.fromNodeId);
      nodeIds.add(s.toNodeId);
    }
    const nodeById = new Map(atlasSnapshot.nodes.map((n) => [n.id, n]));
    const rawNodes: Node[] = [...nodeIds]
      .map((id) => nodeById.get(id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n))
      .map((archNode) => ({
        id: archNode.id,
        type: 'atlasNode',
        position: { x: 0, y: 0 },
        data: {
          archNode,
          zoomLevel: archNode.zoomLevel,
          hasChildren: false,
          isCollapsed: false,
          isSelected: false,
          highlightState: 'none',
          overviewMode: true,
        } satisfies AtlasFlowNodeData,
      }));

    const rawEdges: Edge[] = workflow.steps.map((s) => ({
      id: `wf-step-${s.stepNumber}`,
      source: s.fromNodeId,
      target: s.toNodeId,
    }));

    computeElkLayout(rawNodes, rawEdges, 'RIGHT').then((posMap) => {
      if (!cancelled) setWfLayoutPos(posMap);
    });

    return () => {
      cancelled = true;
    };
  }, [workflow?.id]);

  // Sync step highlight state without shifting positions
  useEffect(() => {
    if (!workflow) return;
    const nodeIds = new Set<string>();
    for (const s of workflow.steps) {
      nodeIds.add(s.fromNodeId);
      nodeIds.add(s.toNodeId);
    }
    const activeStep = workflow.steps[activeStepIdx] || workflow.steps[0];
    const nodeById = new Map(atlasSnapshot.nodes.map((n) => [n.id, n]));

    setFlowNodes(
      [...nodeIds]
        .map((id) => nodeById.get(id))
        .filter((n): n is NonNullable<typeof n> => Boolean(n))
        .map((archNode) => {
          const isFrom = activeStep?.fromNodeId === archNode.id;
          const isTo = activeStep?.toNodeId === archNode.id;
          return {
            id: archNode.id,
            type: 'atlasNode',
            position: wfLayoutPos.get(archNode.id) || { x: 0, y: 0 },
            data: {
              archNode,
              zoomLevel: archNode.zoomLevel,
              hasChildren: false,
              isCollapsed: false,
              isSelected: isFrom || isTo,
              highlightState: isTo ? 'selected' : isFrom ? 'upstream' : 'none',
              overviewMode: true,
            } satisfies AtlasFlowNodeData,
          };
        })
    );

    setFlowEdges(
      workflow.steps.map((s) => {
        const isActive = s.stepNumber === activeStep?.stepNumber;
        return {
          id: `wf-step-${s.stepNumber}`,
          source: s.fromNodeId,
          target: s.toNodeId,
          type: 'atlasEdge',
          animated: isActive,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: isActive ? '#F97316' : '#38BDF8',
          },
          data: {
            archEdge: {
              id: `wf-step-${s.stepNumber}`,
              source: s.fromNodeId,
              target: s.toNodeId,
              direction: 'unidirectional',
              relationshipType: 'business_workflow',
              protocol: `${s.stepNumber}. ${s.protocol}`,
              dataExchanged: s.dataExchanged,
              trigger: s.action,
              workflows: [workflow.id],
              failureBehavior: 'See workflow branches',
              supportingEvidence: s.sourceEvidence,
              visibility: 'public',
            },
            showLabel: true,
            isHighlighted: isActive,
            isDimmed: false,
            isActiveFlow: isActive,
          } satisfies AtlasFlowEdgeData,
        };
      })
    );
  }, [workflow, activeStepIdx, wfLayoutPos]);

  const filteredWorkflows = useMemo(
    () =>
      atlasSnapshot.workflows.filter(
        (w) => categoryFilter === 'all' || w.category === categoryFilter
      ),
    [categoryFilter]
  );

  const activeStep = workflow.steps[activeStepIdx] || workflow.steps[0];

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      {/* Workflow Selector Rail */}
      <aside className="lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col max-h-56 lg:max-h-none overflow-hidden">
        <div className="p-3 border-b border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between">
            <h1 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-[#0EA5E9]" /> Business Workflows ({filteredWorkflows.length})
            </h1>
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter workflows by category"
            className="w-full px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-xs text-[var(--text-primary)] outline-none"
          >
            <option value="all">All Categories (26)</option>
            <option value="customer_journey">Customer Journey</option>
            <option value="technician_operations">Technician Operations</option>
            <option value="payments_billing">Payments &amp; Billing</option>
            <option value="erp_store">ERP &amp; Store Sync</option>
            <option value="realtime_notifications">Notifications &amp; Realtime</option>
            <option value="operations_deployment">Operations &amp; Deployment</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {filteredWorkflows.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => {
                setSelectedWfId(wf.id);
                const next = new URLSearchParams(searchParams);
                next.set('id', wf.id);
                setSearchParams(next, { replace: true });
                setActiveStepIdx(0);
                setPlaying(false);
              }}
              className={`w-full text-left px-2.5 py-2 rounded-md border text-xs transition-colors ${
                wf.id === workflow.id
                  ? 'bg-[#0EA5E9]/12 border-[#0EA5E9]/40 text-[var(--text-primary)] font-medium'
                  : 'border-transparent hover:bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="truncate">{wf.title}</div>
              <div className="text-[10.5px] text-[var(--text-muted)] font-mono mt-0.5">
                {wf.steps.length} steps · {wf.alternativeBranches.length} branch(es)
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Workflow Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Workflow Header & View Switcher */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold font-display text-[var(--text-primary)] truncate">
              {workflow.title}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] truncate">{workflow.summary}</p>
          </div>

          <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-xs">
            {(
              [
                ['flowchart', 'Flowchart'],
                ['sequence', 'Sequence'],
                ['state', 'State Machine'],
                ['dataflow', 'Data Flow'],
                ['text', 'Explanation'],
              ] as [WorkflowViewMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  viewMode === mode
                    ? 'bg-[var(--bg-surface)] text-[#0EA5E9] shadow-2xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setActiveStepIdx(0);
              }}
              aria-label="Restart workflow"
              className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[#0EA5E9]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setActiveStepIdx((i) => Math.max(0, i - 1));
              }}
              aria-label="Previous step"
              className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[#0EA5E9]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              data-testid="workflow-play-toggle"
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#0E395B] hover:bg-[#1D6FA5] text-white font-medium"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setActiveStepIdx((i) => Math.min(workflow.steps.length - 1, i + 1));
              }}
              aria-label="Next step"
              className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[#0EA5E9]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <select
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              aria-label="Playback speed"
              className="ml-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-mono"
            >
              <option value={2400}>0.75x</option>
              <option value={1800}>1.0x</option>
              <option value={1100}>1.5x</option>
              <option value={750}>2.0x</option>
            </select>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {workflow.steps.map((s, idx) => (
              <button
                key={s.stepNumber}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setActiveStepIdx(idx);
                }}
                className={`px-2 py-0.5 rounded font-mono text-[11px] border transition-colors ${
                  idx === activeStepIdx
                    ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316] font-semibold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                Step {s.stepNumber}
              </button>
            ))}
          </div>
        </div>

        {/* Active View Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Active Step Spotlight Banner */}
          {activeStep && (
            <div className="p-3 rounded-lg border border-[#F97316]/40 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span className="px-1.5 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] font-mono text-[10.5px]">
                    STEP {activeStep.stepNumber}/{workflow.steps.length}
                  </span>
                  <span>{activeStep.title}</span>
                  <span className="text-[11px] font-mono text-[#0EA5E9]">({activeStep.protocol})</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{activeStep.action}</p>
                <div className="text-[11px] text-[var(--text-muted)] font-mono">
                  Data: {activeStep.dataExchanged} · Evidence: {activeStep.sourceEvidence}
                </div>
              </div>
              {activeStep.stateTransition && (
                <span className="px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px] text-emerald-400 shrink-0">
                  {activeStep.stateTransition}
                </span>
              )}
            </div>
          )}

          {viewMode === 'flowchart' && (
            <div className="h-[380px] rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-app)]">
              <ReactFlowProvider>
                <ReactFlow
                  key={`${workflow.id}-${wfLayoutPos.size}`}
                  nodes={flowNodes}
                  edges={flowEdges}
                  nodeTypes={nodeTypes}
                  edgeTypes={edgeTypes}
                  onNodeClick={(_e, n) => selectNode(n.id)}
                  fitView
                  fitViewOptions={{ padding: 0.18, maxZoom: 1.05 }}
                  proOptions={{ hideAttribution: true }}
                >
                  <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--grid-dot)" />
                </ReactFlow>
              </ReactFlowProvider>
            </div>
          )}

          {viewMode === 'sequence' && (
            <MermaidDiagram chart={workflow.sequenceMermaid} title={`${workflow.id}-sequence`} />
          )}

          {viewMode === 'state' && (
            <MermaidDiagram chart={workflow.stateMachineMermaid} title={`${workflow.id}-state`} />
          )}

          {viewMode === 'dataflow' && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Source → Target</th>
                    <th className="p-2.5">Protocol</th>
                    <th className="p-2.5">Data Exchanged</th>
                    <th className="p-2.5">State Transition</th>
                  </tr>
                </thead>
                <tbody>
                  {workflow.steps.map((s, idx) => (
                    <tr
                      key={s.stepNumber}
                      onClick={() => setActiveStepIdx(idx)}
                      className={`border-b border-[var(--border-subtle)] cursor-pointer ${
                        idx === activeStepIdx ? 'bg-[#F97316]/8' : 'hover:bg-[var(--bg-panel)]'
                      }`}
                    >
                      <td className="p-2.5 font-mono">{s.stepNumber}</td>
                      <td className="p-2.5 font-medium">{s.actor}</td>
                      <td className="p-2.5 font-mono text-[11px]">{s.fromNodeId} → {s.toNodeId}</td>
                      <td className="p-2.5 font-mono text-[#0EA5E9]">{s.protocol}</td>
                      <td className="p-2.5 text-[var(--text-secondary)]">{s.dataExchanged}</td>
                      <td className="p-2.5 font-mono text-[11px] text-emerald-400">{s.stateTransition || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'text' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <h3 className="text-xs font-semibold mb-1.5">Actors &amp; Preconditions</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  <strong>Actors:</strong> {workflow.actors.join(' · ')}
                </p>
                <ul className="mt-1.5 list-disc list-inside text-xs text-[var(--text-secondary)]">
                  {workflow.preconditions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
              {workflow.steps.map((s) => (
                <div key={s.stepNumber} className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {s.stepNumber}. {s.title} — <span className="font-mono text-[#0EA5E9]">{s.actor}</span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{s.action}</p>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">Evidence: {s.sourceEvidence}</div>
                </div>
              ))}
            </div>
          )}

          {/* Alternative / Failure / Recovery Branches */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" /> Alternative, Failure &amp; Recovery Branches
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workflow.alternativeBranches.map((br) => (
                <div
                  key={br.title}
                  className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{br.title}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-400 font-mono text-[10px]">
                      {br.verified ? 'VERIFIED' : 'HYPOTHETICAL'}
                    </span>
                  </div>
                  <div className="text-[var(--text-muted)]"><strong>Trigger:</strong> {br.trigger}</div>
                  <div className="text-[var(--text-secondary)]"><strong>Behavior:</strong> {br.behavior}</div>
                  <div className="text-[#0EA5E9]"><strong>Recovery:</strong> {br.recovery}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
