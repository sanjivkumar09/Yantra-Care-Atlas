import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  GitBranch,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { MermaidDiagram } from '../../components/MermaidDiagram';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import { BpmnNode, SwimlaneBandNode } from '../../graph/nodes/BpmnNodes';
import {
  buildBpmnSwimlaneGraph,
  type BpmnLayoutMode,
  type BpmnNodeData,
  type BpmnStepInspection,
  type SwimlaneBandData,
} from '../../lib/bpmnFlowBuilder';
import { useAtlasStore } from '../../stores/useAtlasStore';
import type { BusinessWorkflow } from '../../types/architecture';

type WorkflowCategory = BusinessWorkflow['category'];

const nodeTypes = { bpmnNode: BpmnNode, swimlaneBand: SwimlaneBandNode };
const edgeTypes = { atlasEdge: AtlasEdge };

type WorkflowViewMode = 'process' | 'vertical' | 'sequence' | 'state' | 'summary';

const DOMAIN_META: { id: WorkflowCategory; label: string }[] = [
  { id: 'customer_journey', label: 'Customer Journey' },
  { id: 'technician_operations', label: 'Technician Operations' },
  { id: 'erp_store', label: 'ERP & Procurement' },
  { id: 'payments_billing', label: 'Payments & Billing' },
  { id: 'realtime_notifications', label: 'Communication & Support' },
  { id: 'operations_deployment', label: 'Infrastructure & Deployment' },
];

const DOMAIN_LABEL_MAP = new Map(DOMAIN_META.map((d) => [d.id, d.label]));

function WorkflowCanvas({
  workflow,
  layoutMode,
  activeStepIdx,
  selectedInspectionId,
  onSelectInspection,
  playing,
  onTogglePlay,
  onStepPrev,
  onStepNext,
  onRestart,
  onJumpStage,
  speedMs,
  onChangeSpeed,
}: {
  workflow: (typeof atlasSnapshot.workflows)[number];
  layoutMode: BpmnLayoutMode;
  activeStepIdx: number;
  selectedInspectionId: string | null;
  onSelectInspection: (id: string | null) => void;
  playing: boolean;
  onTogglePlay: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onRestart: () => void;
  onJumpStage: (idx: number) => void;
  speedMs: number;
  onChangeSpeed: (ms: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { fitView, zoomIn, zoomOut, setCenter, getNodes, getViewport } = useReactFlow();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [followProcess, setFollowProcess] = useState(false);

  const built = useMemo(
    () => buildBpmnSwimlaneGraph(workflow, layoutMode),
    [workflow, layoutMode]
  );
  const activeStepNumber = workflow.steps[activeStepIdx]?.stepNumber;
  const activeLaneId =
    activeStepNumber !== undefined ? built.stepLaneIds[activeStepNumber] : undefined;

  const styledNodes = useMemo(
    () =>
      built.nodes.map((n) => {
        if (n.type === 'swimlaneBand') {
          const sd = n.data as SwimlaneBandData;
          return {
            ...n,
            data: {
              ...sd,
              isActiveLane: Boolean(activeLaneId && n.id === `band-${activeLaneId}`),
            } satisfies SwimlaneBandData,
          };
        }
        if (n.type !== 'bpmnNode') return n;
        const d = n.data as BpmnNodeData;
        const isActive =
          d.inspection.kind === 'process' && d.inspection.stepNumber === activeStepNumber;
        const isSelected = selectedInspectionId === d.inspection.id;
        return {
          ...n,
          selected: isSelected,
          data: {
            ...d,
            isActiveStep: isActive,
            isSelected,
            highlightDimmed: false,
          } satisfies BpmnNodeData,
        };
      }),
    [built.nodes, activeStepNumber, activeLaneId, selectedInspectionId]
  );

  const styledEdges = useMemo(
    () =>
      built.edges.map((e) => {
        const edgeData = e.data as AtlasFlowEdgeData | undefined;
        const isActiveTarget =
          activeStepNumber !== undefined && e.target === `step-${activeStepNumber}`;
        const rel = edgeData?.archEdge?.relationshipType;
        const isWarning = rel === 'exception_path' || rel === 'background_job';
        const strokeColor = isActiveTarget
          ? '#C2561A'
          : isWarning
            ? '#B45309'
            : rel === 'recovery_path'
              ? '#1D6FA5'
              : '#64748B';
        return {
          ...e,
          animated: isActiveTarget && playing,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 13,
            height: 13,
            color: strokeColor,
          },
          data: edgeData
            ? ({
                ...edgeData,
                isHighlighted: isActiveTarget,
                isActiveFlow: isActiveTarget,
                isDimmed: false,
              } satisfies AtlasFlowEdgeData)
            : undefined,
        };
      }),
    [built.edges, activeStepNumber, playing]
  );

  // Re-fit smoothly whenever workflow or layoutMode changes
  useEffect(() => {
    const t = setTimeout(() => {
      fitView({ padding: 0.12, duration: 220, minZoom: 0.25, maxZoom: 1.05 });
    }, 45);
    return () => clearTimeout(t);
  }, [workflow.id, layoutMode, fitView]);

  // Optional Follow Process: pans only when enabled and pauses cleanly if user moves camera manually
  useEffect(() => {
    if (!followProcess || activeStepNumber === undefined) return;
    const node = getNodes().find((n) => n.id === `step-${activeStepNumber}`);
    if (!node) return;
    const w = node.measured?.width ?? 232;
    const h = node.measured?.height ?? 86;
    setCenter(node.position.x + w / 2, node.position.y + h / 2, {
      zoom: Math.max(0.75, getViewport().zoom),
      duration: 240,
    });
  }, [followProcess, activeStepNumber, getNodes, getViewport, setCenter]);

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const selectedInspection: BpmnStepInspection | null = selectedInspectionId
    ? built.inspectionById[selectedInspectionId] ?? null
    : null;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 w-full bg-[var(--bg-canvas)]"
      data-testid="workflow-diagram-canvas"
    >
      <ReactFlow
        nodes={styledNodes}
        edges={styledEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={(_, n) => {
          if (n.type === 'bpmnNode') onSelectInspection(n.id);
        }}
        onMoveStart={(event) => {
          // Only user pointer/wheel drags (`event !== null`) disengage Follow; programmatic setCenter leaves it enabled
          if (event && followProcess) setFollowProcess(false);
        }}
        onPaneClick={() => onSelectInspection(null)}
        minZoom={0.25}
        maxZoom={1.75}
        panOnDrag
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--grid-dot)" />
      </ReactFlow>

      {/* Bottom Compact Playback & Canvas Controls */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div
          className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs px-2 py-1 shadow-[var(--shadow-sm)] text-[12px]"
          data-testid="workflow-playback-bar"
        >
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart workflow"
            title="Restart"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onStepPrev}
            aria-label="Previous step"
            title="Previous step"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            data-testid="workflow-play-toggle"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[var(--yc-brand)] text-white text-[12px] font-medium hover:opacity-95"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onStepNext}
            aria-label="Next step"
            title="Next step"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 text-[12px] font-medium text-[var(--text-secondary)]" data-testid="workflow-step-counter">
            Stage {activeStepIdx + 1} of {workflow.steps.length}
          </span>
          <select
            value={activeStepIdx}
            onChange={(e) => onJumpStage(Number(e.target.value))}
            aria-label="Jump to stage"
            className="hidden sm:inline-block px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11.5px] text-[var(--text-primary)] max-w-[170px] outline-none"
          >
            {workflow.steps.map((s, idx) => (
              <option key={s.stepNumber} value={idx}>
                {s.stepNumber}. {s.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFollowProcess((v) => !v)}
            aria-pressed={followProcess}
            title="Follow active stage during playback"
            className={`px-2 py-1 rounded border text-[11.5px] font-medium transition-colors ${
              followProcess
                ? 'border-[var(--yc-blue)] bg-[var(--yc-blue-soft)] text-[var(--yc-brand)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            Follow
          </button>
          <select
            value={speedMs}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            aria-label="Playback speed"
            className="px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11.5px] text-[var(--text-secondary)] outline-none"
          >
            <option value={2400}>0.75x</option>
            <option value={1800}>1.0x</option>
            <option value={1100}>1.5x</option>
            <option value={750}>2.0x</option>
          </select>
        </div>

        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs px-2 py-1 shadow-[var(--shadow-sm)] text-[12px]">
          <button
            type="button"
            onClick={() => zoomIn({ duration: 150 })}
            aria-label="Zoom in"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomOut({ duration: 150 })}
            aria-label="Zoom out"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.12, duration: 220, minZoom: 0.25, maxZoom: 1.05 })}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen diagram'}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Optional Contextual Step Inspector Drawer (only appears when user clicks a stage) */}
      {selectedInspection && (
        <StepInspectionDrawer
          inspection={selectedInspection}
          onClose={() => onSelectInspection(null)}
        />
      )}
    </div>
  );
}

function StepInspectionDrawer({
  inspection,
  onClose,
}: {
  inspection: BpmnStepInspection;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { selectNode } = useAtlasStore();
  const [techOpen, setTechOpen] = useState(false);

  return (
    <aside
      aria-label="Process step details"
      data-testid="workflow-step-inspector"
      className="fixed lg:absolute right-3 top-14 lg:top-3 bottom-16 z-30 w-[calc(100vw-24px)] sm:w-[360px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--yc-blue)]">
            <span>{inspection.stepNumber ? `Stage ${inspection.stepNumber}` : inspection.kind}</span>
            <span className="text-[10.5px] font-medium normal-case px-1.5 py-0 rounded bg-[var(--bg-panel)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {inspection.verificationStatus}
            </span>
          </div>
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)] leading-snug mt-0.5">
            {inspection.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close step inspector"
          className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-[12.5px]">
        <div>
          <div className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1">
            Process Explanation
          </div>
          <p className="text-[var(--text-primary)] leading-relaxed">
            {inspection.businessSummary}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <InfoRow label="Responsible Actor" value={inspection.actor} />
          <InfoRow label="Trigger" value={inspection.trigger} />
          <InfoRow label="Expected Result" value={inspection.expectedResult} />
        </div>

        {inspection.branches.length > 0 && (
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
              Conditional Behavior
            </div>
            <div className="space-y-1.5">
              {inspection.branches.map((b, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
                >
                  <div className="font-medium text-[var(--text-primary)]">{b.condition}</div>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{b.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Progressive Disclosure: Expandable Technical Details */}
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
          <button
            type="button"
            onClick={() => setTechOpen((v) => !v)}
            className="w-full px-3 py-2 flex items-center justify-between text-left text-[12px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            data-testid="workflow-tech-toggle"
          >
            <span>Technical Details</span>
            {techOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {techOpen && (
            <div className="px-3 pb-3 pt-2 border-t border-[var(--border-subtle)] space-y-2 text-[12px]">
              {inspection.technicalDetails.protocol && (
                <div>
                  <span className="text-[11px] text-[var(--text-muted)]">Protocol: </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {inspection.technicalDetails.protocol}
                  </span>
                </div>
              )}
              {inspection.technicalDetails.action && (
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Operation / Endpoint:</div>
                  <div className="font-mono text-[11px] text-[var(--text-primary)] break-all mt-0.5">
                    {inspection.technicalDetails.action}
                  </div>
                </div>
              )}
              {inspection.technicalDetails.dataExchanged && (
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Payload / Data:</div>
                  <div className="font-mono text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {inspection.technicalDetails.dataExchanged}
                  </div>
                </div>
              )}
              {inspection.technicalDetails.fromComponent && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/architecture');
                      selectNode(inspection.technicalDetails.fromComponent!);
                    }}
                    className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[11px] hover:border-[var(--yc-blue)]"
                  >
                    {inspection.technicalDetails.fromComponent}
                  </button>
                  {inspection.technicalDetails.toComponent && (
                    <>
                      <span>→</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/architecture');
                          selectNode(inspection.technicalDetails.toComponent!);
                        }}
                        className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[11px] hover:border-[var(--yc-blue)]"
                      >
                        {inspection.technicalDetails.toComponent}
                      </button>
                    </>
                  )}
                </div>
              )}
              {inspection.technicalDetails.recoveryLogic && (
                <div className="pt-1 text-[11.5px] text-[var(--text-secondary)]">
                  Recovery: {inspection.technicalDetails.recoveryLogic}
                </div>
              )}
              {inspection.technicalDetails.sourceEvidence && (
                <div className="pt-1 text-[11px] text-[var(--text-muted)]">
                  Evidence: {inspection.technicalDetails.sourceEvidence}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </div>
      <div className="text-[12.5px] text-[var(--text-primary)] mt-0.5 leading-snug">{value}</div>
    </div>
  );
}

export function BusinessFlowExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || atlasSnapshot.workflows[0]?.id;

  const [selectedWfId, setSelectedWfId] = useState(initialId);
  const [viewMode, setViewMode] = useState<WorkflowViewMode>('process');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1800);
  const [searchQuery, setSearchQuery] = useState('');
  const [browserOpen, setBrowserOpen] = useState(true);
  const [selectedInspectionId, setSelectedInspectionId] = useState<string | null>(null);

  const workflow = useMemo(
    () =>
      atlasSnapshot.workflows.find((w) => w.id === selectedWfId) ||
      atlasSnapshot.workflows[0],
    [selectedWfId]
  );

  // Only expand the domain matching the active workflow by default
  const [expandedDomains, setExpandedDomains] = useState<Set<WorkflowCategory>>(
    () => new Set([workflow.category])
  );

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && paramId !== selectedWfId) {
      setSelectedWfId(paramId);
      setActiveStepIdx(0);
      setPlaying(false);
      setSelectedInspectionId(null);
    }
  }, [searchParams, selectedWfId]);

  useEffect(() => {
    setExpandedDomains((prev) => {
      if (prev.has(workflow.category)) return prev;
      return new Set([workflow.category]);
    });
  }, [workflow.category]);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedInspectionId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectWorkflow = useCallback(
    (wfId: string) => {
      setSelectedWfId(wfId);
      const next = new URLSearchParams(searchParams);
      next.set('id', wfId);
      setSearchParams(next, { replace: true });
      setActiveStepIdx(0);
      setPlaying(false);
      setSelectedInspectionId(null);
    },
    [searchParams, setSearchParams]
  );

  const toggleDomain = (cat: WorkflowCategory) => {
    setExpandedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const q = searchQuery.trim().toLowerCase();
  const groupedWorkflows = useMemo(
    () =>
      DOMAIN_META.map((dom) => {
        const items = atlasSnapshot.workflows.filter((w) => {
          if (w.category !== dom.id) return false;
          if (!q) return true;
          return (
            w.title.toLowerCase().includes(q) ||
            w.summary.toLowerCase().includes(q)
          );
        });
        return { ...dom, items };
      }).filter((g) => g.items.length > 0),
    [q]
  );

  const currentDomainLabel = DOMAIN_LABEL_MAP.get(workflow.category) || 'Process';

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[var(--bg-app)]">
      {/* Collapsible Domain-Organized Workflow Sidebar */}
      {browserOpen && (
        <aside
          aria-label="Business workflow catalog"
          data-testid="workflow-browser"
          className="hidden md:flex w-72 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex-col min-h-0 overflow-hidden"
        >
          <div className="p-3 border-b border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Business Processes
              </span>
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                aria-label="Collapse workflow browser"
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] focus-within:border-[var(--border-focus)]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search processes..."
                aria-label="Search business workflows"
                data-testid="workflow-search-input"
                className="w-full bg-transparent text-[12.5px] outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-[var(--text-muted)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {groupedWorkflows.map((group) => {
              const isExpanded = Boolean(q) || expandedDomains.has(group.id);
              return (
                <div key={group.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleDomain(group.id)}
                    data-testid={`wf-domain-${group.id}`}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-left text-[12px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]"
                  >
                    <span>{group.label}</span>
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="pl-2 space-y-0.5 pb-1">
                      {group.items.map((wf) => {
                        const active = wf.id === workflow.id;
                        return (
                          <button
                            key={wf.id}
                            type="button"
                            onClick={() => handleSelectWorkflow(wf.id)}
                            data-testid={`wf-item-${wf.id}`}
                            className={`w-full text-left px-2.5 py-2 rounded-md text-[12.5px] leading-snug transition-colors ${
                              active
                                ? 'bg-[var(--yc-blue-soft)] text-[var(--yc-brand)] font-semibold'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {wf.title.replace(/^\d+\.\s*/, '')}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Main Dominant Diagram Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Clean Enterprise Workflow Header */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {!browserOpen && (
              <button
                type="button"
                onClick={() => setBrowserOpen(true)}
                aria-label="Expand workflow browser"
                className="hidden md:inline-flex mt-0.5 p-1.5 rounded-md border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] shrink-0"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                <span>Business Flows</span>
                <ChevronRight className="w-3 h-3" />
                <span>{currentDomainLabel}</span>
              </div>
              <h1 className="text-[15px] sm:text-[16px] font-semibold text-[var(--text-primary)] leading-tight mt-0.5">
                {workflow.title.replace(/^\d+\.\s*/, '')}
              </h1>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                {workflow.summary}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Compact Mobile Selector */}
            <select
              value={workflow.id}
              onChange={(e) => handleSelectWorkflow(e.target.value)}
              aria-label="Select business process"
              className="md:hidden px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[12px] text-[var(--text-primary)] max-w-[220px]"
            >
              {atlasSnapshot.workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.title.replace(/^\d+\.\s*/, '')}
                </option>
              ))}
            </select>

            {/* Restrained Segmented View Switch */}
            <div
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-[12px]"
              role="group"
              aria-label="Workflow visualization mode"
            >
              {(
                [
                  ['process', 'Swimlanes'],
                  ['vertical', 'Vertical'],
                  ['sequence', 'Sequence'],
                  ['state', 'State'],
                  ['summary', 'Summary'],
                ] as [WorkflowViewMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  data-testid={`wf-mode-${mode}`}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                    viewMode === mode
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-[var(--shadow-sm)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Full-Height Diagram or Alternate Mode Container (Zero Nested Scrollbars on Process View) */}
        {(viewMode === 'process' || viewMode === 'vertical') && (
          <ReactFlowProvider>
            <WorkflowCanvas
              workflow={workflow}
              layoutMode={viewMode === 'vertical' ? 'vertical' : 'swimlanes'}
              activeStepIdx={activeStepIdx}
              selectedInspectionId={selectedInspectionId}
              onSelectInspection={setSelectedInspectionId}
              playing={playing}
              onTogglePlay={() => setPlaying((p) => !p)}
              onStepPrev={() => {
                setPlaying(false);
                setActiveStepIdx((i) => Math.max(0, i - 1));
              }}
              onStepNext={() => {
                setPlaying(false);
                setActiveStepIdx((i) => Math.min(workflow.steps.length - 1, i + 1));
              }}
              onRestart={() => {
                setPlaying(false);
                setActiveStepIdx(0);
              }}
              onJumpStage={(idx) => {
                setPlaying(false);
                setActiveStepIdx(idx);
              }}
              speedMs={speedMs}
              onChangeSpeed={setSpeedMs}
            />
          </ReactFlowProvider>
        )}

        {viewMode === 'sequence' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <MermaidDiagram chart={workflow.sequenceMermaid} title={`${workflow.id}-sequence`} />
          </div>
        )}

        {viewMode === 'state' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <MermaidDiagram chart={workflow.stateMachineMermaid} title={`${workflow.id}-state`} />
          </div>
        )}

        {viewMode === 'summary' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl space-y-5">
            {workflow.preconditions.length > 0 && (
              <section className="space-y-1.5">
                <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Preconditions
                </h2>
                <ul className="list-disc list-inside text-[13px] text-[var(--text-secondary)] space-y-1">
                  {workflow.preconditions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <table className="w-full text-left text-[12.5px] border-collapse">
                <thead className="bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] text-[11.5px] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-3 font-medium">Stage</th>
                    <th className="p-3 font-medium">Actor</th>
                    <th className="p-3 font-medium">Step &amp; Outcome</th>
                    <th className="p-3 font-medium">State Transition</th>
                  </tr>
                </thead>
                <tbody>
                  {workflow.steps.map((s) => (
                    <tr key={s.stepNumber} className="border-b border-[var(--border-subtle)]">
                      <td className="p-3 font-medium text-[var(--yc-blue)]">{s.stepNumber}</td>
                      <td className="p-3 font-medium text-[var(--text-primary)]">{s.actor}</td>
                      <td className="p-3 text-[var(--text-secondary)]">
                        <div className="font-medium text-[var(--text-primary)]">{s.title}</div>
                        <div className="text-[12px] mt-0.5">{s.action}</div>
                      </td>
                      <td className="p-3 text-[12px] text-[var(--yc-teal)] font-medium">
                        {s.stateTransition || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {workflow.alternativeBranches.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Exceptions &amp; Recovery Paths
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {workflow.alternativeBranches.map((br) => (
                    <div
                      key={br.title}
                      className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-1 text-[12.5px]"
                    >
                      <div className="font-semibold text-[var(--text-primary)] flex items-center justify-between gap-2">
                        <span>{br.title}</span>
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {br.verified ? 'Verified' : 'Inferred'}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)]">{br.behavior}</p>
                      <p className="text-[12px] text-[var(--yc-teal)]">Recovery: {br.recovery}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
