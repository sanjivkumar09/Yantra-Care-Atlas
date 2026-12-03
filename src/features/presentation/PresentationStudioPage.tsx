import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
  Moon,
  Presentation,
  Sun,
} from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import { AtlasNodeCard, type AtlasFlowNodeData } from '../../graph/nodes/AtlasNodeCard';
import { computeElkLayout } from '../../lib/elkLayout';
import { useAtlasStore } from '../../stores/useAtlasStore';

const nodeTypes = { atlasNode: AtlasNodeCard };
const edgeTypes = { atlasEdge: AtlasEdge };

function PresentationCanvas({ focusNodeIds }: { focusNodeIds: string[] }) {
  const { fitView } = useReactFlow();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  useEffect(() => {
    let cancelled = false;
    const focusSet = new Set(focusNodeIds);
    const l1AndFocused = atlasSnapshot.nodes.filter(
      (n) => n.zoomLevel === 1 || focusSet.has(n.id)
    );
    const visIds = new Set(l1AndFocused.map((n) => n.id));

    const rawNodes: Node[] = l1AndFocused.map((archNode) => ({
      id: archNode.id,
      type: 'atlasNode',
      position: { x: 0, y: 0 },
      data: {
        archNode,
        zoomLevel: archNode.zoomLevel,
        hasChildren: false,
        isCollapsed: false,
        isSelected: focusSet.has(archNode.id),
        highlightState: focusSet.has(archNode.id) ? 'selected' : 'dimmed',
      } satisfies AtlasFlowNodeData,
    }));

    const rawEdges: Edge[] = atlasSnapshot.edges
      .filter((e) => visIds.has(e.source) && visIds.has(e.target))
      .map((archEdge) => {
        const active = focusSet.has(archEdge.source) && focusSet.has(archEdge.target);
        return {
          id: archEdge.id,
          source: archEdge.source,
          target: archEdge.target,
          type: 'atlasEdge',
          animated: active,
          markerEnd: { type: MarkerType.ArrowClosed },
          data: {
            archEdge,
            showLabel: active,
            isHighlighted: active,
            isDimmed: !active,
          } satisfies AtlasFlowEdgeData,
        };
      });

    computeElkLayout(rawNodes, rawEdges, 'RIGHT').then((posMap) => {
      if (cancelled) return;
      setNodes(rawNodes.map((n) => ({ ...n, position: posMap.get(n.id) || { x: 0, y: 0 } })));
      setEdges(rawEdges);
      setTimeout(() => {
        const fitAll = focusNodeIds.length === 0 || focusNodeIds.length >= 4;
        fitView({
          nodes: fitAll ? undefined : focusNodeIds.map((id) => ({ id })),
          padding: fitAll ? 0.18 : 0.25,
          duration: 280,
        });
      }, 220);
    });

    return () => {
      cancelled = true;
    };
  }, [focusNodeIds.join(','), fitView]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      minZoom={0.25}
      fitView
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--grid-dot)" />
    </ReactFlow>
  );
}

export function PresentationStudioPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useAtlasStore();
  const [sceneIdx, setSceneIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const scenes = atlasSnapshot.presentationScenes;
  const scene = scenes[sceneIdx] || scenes[0];
  const wordmarkSrc = `${import.meta.env.BASE_URL}branding/yc-logo.png`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setSceneIdx((i) => Math.min(scenes.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setSceneIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scenes.length]);

  const toggleFs = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  const progressPct = useMemo(
    () => Math.round(((sceneIdx + 1) / scenes.length) * 100),
    [sceneIdx, scenes.length]
  );

  return (
    <div ref={containerRef} className="flex-1 flex flex-col min-h-0 bg-[var(--bg-app)]">
      {/* Presentation Top Bar */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-white rounded-md px-2.5 py-1 border border-[var(--border-subtle)] shrink-0 shadow-[var(--shadow-sm)]">
            <img
              src={wordmarkSrc}
              alt="Yantra Care official wordmark"
              className={sceneIdx === 0 || sceneIdx === scenes.length - 1 ? 'h-6 object-contain' : 'h-4.5 object-contain'}
            />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-[var(--yc-blue)] flex items-center gap-1.5">
              <Presentation className="w-3.5 h-3.5" /> Scene {scene.order} of {scenes.length} · {progressPct}%
            </div>
            <h1 className="text-[15px] sm:text-base font-semibold text-[var(--text-primary)] truncate">
              {scene.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch presentation to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[12px] font-medium ${
              showNotes
                ? 'border-[var(--yc-blue)] text-[var(--yc-brand)] bg-[var(--yc-blue-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Speaker Notes
          </button>
          <button
            type="button"
            onClick={toggleFs}
            className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]"
            aria-label="Toggle fullscreen presentation"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Clean Progress Indicator */}
      <div className="h-[3px] bg-[var(--bg-panel)] shrink-0">
        <div
          className="h-full bg-[var(--yc-brand)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Canvas + Notes */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div className="flex-1 min-h-[280px] relative">
          <ReactFlowProvider>
            <PresentationCanvas focusNodeIds={scene.focusNodeIds} />
          </ReactFlowProvider>
        </div>

        {showNotes && (
          <aside className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 overflow-y-auto space-y-4 text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                Scene Summary
              </div>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">{scene.subtitle}</p>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                Speaker Notes
              </div>
              <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">{scene.speakerNotes}</p>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">
                Key Takeaways
              </div>
              <ul className="space-y-1.5">
                {scene.keyTakeaways.map((kt) => (
                  <li key={kt} className="flex items-start gap-1.5 text-[var(--text-secondary)]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{kt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          disabled={sceneIdx === 0}
          onClick={() => setSceneIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        <div className="flex items-center gap-1 overflow-x-auto">
          {scenes.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSceneIdx(idx)}
              className={`w-6 h-6 rounded font-mono text-[11px] ${
                idx === sceneIdx
                  ? 'bg-[#0E395B] text-white font-bold'
                  : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {s.order}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={sceneIdx === scenes.length - 1}
          onClick={() => setSceneIdx((i) => Math.min(scenes.length - 1, i + 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0E395B] hover:bg-[#1D6FA5] text-white disabled:opacity-40"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
