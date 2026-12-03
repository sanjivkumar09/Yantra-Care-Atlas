import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Code2,
  Database,
  GitBranch,
  Layers,
  Network,
  Server,
  Shield,
  Wrench,
  X,
} from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../data/snapshotLoader';
import {
  createSyntheticOverviewGroups,
  filterArchitectureGraph,
  type AggregatedArchitectureEdge,
} from '../lib/graphUtils';
import { useAtlasStore, type InspectorTab } from '../stores/useAtlasStore';

const TABS: {
  id: InspectorTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: Layers },
  { id: 'connections', label: 'Connections', icon: Network },
  { id: 'workflows', label: 'Workflows', icon: GitBranch },
  { id: 'technical', label: 'Technical', icon: Wrench },
];

export function RightInspector() {
  const navigate = useNavigate();
  const {
    inspectorOpen,
    inspectorWidth,
    inspectorTab,
    selectedNodeId,
    selectedEdgeId,
    setInspectorWidth,
    setInspectorTab,
    selectNode,
    clearSelection,
    drillIntoSubsystem,
    activeLayers,
    activeCategories,
    activeConfidences,
    activeStatuses,
    collapsedGroupIds,
  } = useAtlasStore();

  const [mobileExpanded, setMobileExpanded] = useState(false);
  const draggingRef = useRef(false);
  const edition = getAtlasEdition();

  const syntheticGroups = useMemo(
    () => createSyntheticOverviewGroups(atlasSnapshot.nodes),
    []
  );

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    return (
      atlasSnapshot.nodes.find((n) => n.id === selectedNodeId) ??
      syntheticGroups[selectedNodeId] ??
      null
    );
  }, [selectedNodeId, syntheticGroups]);

  const selectedEdge = useMemo<AggregatedArchitectureEdge | null>(() => {
    if (!selectedEdgeId) return null;
    const direct = atlasSnapshot.edges.find((e) => e.id === selectedEdgeId);
    if (direct) return direct;

    // Resolve aggregated or overview edges dynamically
    const ovGraph = filterArchitectureGraph({
      nodes: atlasSnapshot.nodes,
      edges: atlasSnapshot.edges,
      activeLayers,
      activeCategories,
      activeConfidences,
      activeStatuses,
      effectiveZoomTier: 1,
      collapsedGroupIds,
      focusNodeId: null,
      focusMode: false,
      overviewContextMode: true,
    });
    return ovGraph.edges.find((e) => e.id === selectedEdgeId) ?? null;
  }, [
    selectedEdgeId,
    activeLayers,
    activeCategories,
    activeConfidences,
    activeStatuses,
    collapsedGroupIds,
  ]);

  if (!inspectorOpen || (!selectedNode && !selectedEdge)) {
    return null;
  }

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const nextWidth = window.innerWidth - ev.clientX - 12;
      setInspectorWidth(nextWidth);
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const parentNode = selectedNode?.parentId
    ? atlasSnapshot.nodes.find((n) => n.id === selectedNode.parentId)
    : null;
  const childNodes = selectedNode
    ? atlasSnapshot.nodes.filter((n) => n.parentId === selectedNode.id)
    : [];

  const incomingEdges = selectedNode
    ? atlasSnapshot.edges.filter((e) => e.target === selectedNode.id)
    : [];
  const outgoingEdges = selectedNode
    ? atlasSnapshot.edges.filter((e) => e.source === selectedNode.id)
    : [];

  const relatedEndpoints = selectedNode
    ? atlasSnapshot.endpoints.filter((ep) => ep.relatedNodeId === selectedNode.id)
    : [];

  const relatedTables = selectedNode
    ? atlasSnapshot.tables.filter((t) => {
        const ents = selectedNode.relatedEntities || [];
        return ents.includes(t.name) || ents.includes(t.name.replace('erp.', ''));
      })
    : [];

  const relatedEvents = selectedNode
    ? atlasSnapshot.events.filter((ev) => (ev.relatedNodeIds || []).includes(selectedNode.id))
    : [];

  const relatedWorkflows = selectedNode
    ? atlasSnapshot.workflows.filter((wf) =>
        wf.steps.some((s) => s.fromNodeId === selectedNode.id || s.toNodeId === selectedNode.id)
      )
    : selectedEdge
      ? atlasSnapshot.workflows.filter((wf) => (selectedEdge.workflows || []).includes(wf.id))
      : [];

  const headerTitle = selectedNode
    ? selectedNode.name
    : selectedEdge
      ? `${selectedEdge.source} → ${selectedEdge.target}`
      : '';

  const headerSubtitle = selectedNode
    ? `${selectedNode.layer.toUpperCase()} · ${selectedNode.category.replace(/_/g, ' ')}`
    : selectedEdge
      ? `${selectedEdge.protocol}${selectedEdge.aggregatedCount ? ` · ${selectedEdge.aggregatedCount} links` : ''}`
      : '';

  const renderInspectorContent = () => (
    <div className="flex-1 overflow-y-auto p-3.5 text-xs space-y-3">
      {selectedEdge && (
        <EdgeInspectorBody
          edge={selectedEdge}
          onJumpNode={(id) => selectNode(id)}
          onJumpWorkflow={(id) => navigate(`/workflows?id=${id}`)}
        />
      )}

      {selectedNode && inspectorTab === 'overview' && (
        <div className="space-y-3">
          <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
            <p className="text-[12px] text-[var(--text-primary)] leading-relaxed">
              {selectedNode.detailedDescription || selectedNode.shortDescription}
            </p>
          </div>

          {parentNode && (
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <span className="text-[11px] text-[var(--text-muted)]">Part of Subsystem</span>
              <button
                type="button"
                onClick={() => selectNode(parentNode.id)}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--yc-blue)] hover:underline"
              >
                {parentNode.name}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {childNodes.length > 0 && (
            <div className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center justify-between">
              <span className="text-[11.5px] text-[var(--text-secondary)]">
                Contains {childNodes.length} internal modules
              </span>
              <button
                type="button"
                onClick={() => drillIntoSubsystem(selectedNode.id)}
                className="px-2 py-1 rounded-md bg-[var(--yc-brand)] text-white text-[11px] font-medium hover:bg-[#0284C7]"
              >
                Drill In
              </button>
            </div>
          )}

          {(selectedNode.responsibilities || []).length > 0 && (
            <div>
              <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">
                Key Responsibilities
              </h4>
              <ul className="space-y-1.5">
                {(selectedNode.responsibilities || []).map((r, i) => (
                  <li
                    key={i}
                    className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] leading-snug"
                  >
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <MetaCell
              label="Code Evidence"
              value={
                selectedNode.status === 'verified_implemented'
                  ? 'Verified'
                  : selectedNode.status === 'partially_implemented'
                    ? 'Partially verified'
                    : selectedNode.status === 'inferred'
                      ? 'Inferred'
                      : selectedNode.status === 'planned'
                        ? 'Planned'
                        : selectedNode.status === 'unknown'
                          ? 'Unresolved'
                          : selectedNode.status.replace(/_/g, ' ')
              }
            />
            <MetaCell label="Confidence" value={selectedNode.evidenceConfidence} />
            <MetaCell label="Source" value={selectedNode.sourceRepo} mono />
            <MetaCell label="Scanned Date" value={selectedNode.lastVerifiedDate || 'Current'} mono />
          </div>

          {(selectedNode.securityConsiderations || []).length > 0 && (
            <div>
              <h4 className="font-semibold text-[var(--text-primary)] mb-1.5 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[var(--yc-blue)]" /> Security Boundaries
              </h4>
              <ul className="space-y-1">
                {(selectedNode.securityConsiderations || []).map((item, idx) => (
                  <li key={idx} className="text-[var(--text-secondary)] flex items-start gap-1.5">
                    <span className="text-[var(--yc-blue)] mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {selectedNode && inspectorTab === 'connections' && (
        <div className="space-y-3">
          <div>
            <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">
              Incoming ({incomingEdges.length})
            </h4>
            {incomingEdges.length === 0 ? (
              <p className="text-[var(--text-muted)]">No direct upstream edges.</p>
            ) : (
              <div className="space-y-1.5">
                {incomingEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => selectNode(edge.source)}
                    className="w-full text-left p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {edge.source}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--yc-blue)] shrink-0">
                      {edge.protocol}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">
              Outgoing ({outgoingEdges.length})
            </h4>
            {outgoingEdges.length === 0 ? (
              <p className="text-[var(--text-muted)]">No direct downstream edges.</p>
            ) : (
              <div className="space-y-1.5">
                {outgoingEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => selectNode(edge.target)}
                    className="w-full text-left p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {edge.target}
                    </span>
                    <span className="font-mono text-[10px] text-amber-400 shrink-0">
                      {edge.protocol}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedNode && inspectorTab === 'workflows' && (
        <div className="space-y-2">
          <h4 className="font-semibold text-[var(--text-primary)]">
            Business Workflows ({relatedWorkflows.length})
          </h4>
          {relatedWorkflows.length === 0 ? (
            <p className="text-[var(--text-muted)]">
              Select a service or app node to view associated business workflows.
            </p>
          ) : (
            relatedWorkflows.map((wf) => (
              <button
                key={wf.id}
                type="button"
                onClick={() => navigate(`/workflows?id=${wf.id}`)}
                className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-primary)]">{wf.title}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2">
                  {wf.summary}
                </p>
              </button>
            ))
          )}
        </div>
      )}

      {selectedNode && inspectorTab === 'technical' && (
        <div className="space-y-2.5">
          <DisclosureSection
            icon={Server}
            title={`APIs (${relatedEndpoints.length})`}
            defaultOpen={relatedEndpoints.length > 0}
          >
            {relatedEndpoints.length === 0 ? (
              <p className="text-[var(--text-muted)]">No endpoints bound directly to this node.</p>
            ) : (
              <div className="space-y-1.5">
                {relatedEndpoints.slice(0, 12).map((ep) => (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => navigate(`/reference?tab=api&q=${encodeURIComponent(ep.path)}`)}
                    className="w-full text-left p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)]"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                      <span className="px-1 rounded bg-sky-500/15 text-sky-400">{ep.method}</span>
                      <span className="truncate text-[var(--text-primary)]">{ep.path}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </DisclosureSection>

          <DisclosureSection
            icon={Database}
            title={`Data Entities (${relatedTables.length})`}
            defaultOpen={relatedTables.length > 0 && relatedEndpoints.length === 0}
          >
            {relatedTables.length === 0 ? (
              <p className="text-[var(--text-muted)]">No database tables mapped directly.</p>
            ) : (
              <div className="space-y-1.5">
                {relatedTables.map((tbl) => (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => navigate(`/reference?tab=database&table=${tbl.name}`)}
                    className="w-full text-left p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-emerald-500"
                  >
                    <div className="font-mono font-semibold text-emerald-400">{tbl.name}</div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-2">
                      {tbl.description}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </DisclosureSection>

          <DisclosureSection
            icon={Code2}
            title={`Source Evidence (${(selectedNode.sourceRefs || []).length})`}
            defaultOpen={false}
          >
            {edition === 'public' ? (
              <p className="text-[var(--text-secondary)]">
                Public edition exposes repository provenance ({selectedNode.sourceRepo}) while redacting internal source paths and file symbols.
              </p>
            ) : (selectedNode.sourceRefs || []).length === 0 ? (
              <p className="text-[var(--text-muted)]">No file references indexed.</p>
            ) : (
              <div className="space-y-1">
                {(selectedNode.sourceRefs || []).map((ref, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[10.5px] break-all"
                  >
                    {ref.file}
                    {ref.lineRange ? ` (${ref.lineRange})` : ''}
                  </div>
                ))}
              </div>
            )}
          </DisclosureSection>

          {relatedEvents.length > 0 && (
            <DisclosureSection icon={Network} title={`Realtime Events (${relatedEvents.length})`}>
              <div className="space-y-1">
                {relatedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[10.5px]"
                  >
                    {ev.name} · {ev.channelType}
                  </div>
                ))}
              </div>
            </DisclosureSection>
          )}

          {(selectedNode.failureScenarios || []).length > 0 && (
            <DisclosureSection icon={AlertTriangle} title="Failure Impact" defaultOpen={false}>
              <div className="space-y-1.5 text-[11px]">
                {selectedNode.failureScenarios.slice(0, 3).map((fs) => (
                  <div key={fs.scenarioId} className="space-y-0.5">
                    <div className="font-mono text-[10px] text-rose-400 uppercase">{fs.impact}</div>
                    <p className="text-[var(--text-secondary)]">{fs.behavior}</p>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => navigate(`/infrastructure?tab=simulator&node=${selectedNode.id}`)}
                  className="text-[var(--yc-blue)] hover:underline font-medium"
                >
                  Open in Failure Simulator →
                </button>
              </div>
            </DisclosureSection>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Inspector Drawer — never resizes graph canvas */}
      <aside
        aria-label="Component Inspector"
        style={{ width: inspectorWidth }}
        className="hidden lg:flex flex-col fixed right-3 top-14 bottom-3 z-30 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-xl overflow-hidden no-print"
        data-testid="right-inspector"
      >
        <div
          role="separator"
          aria-orientation="vertical"
          onMouseDown={startResize}
          title="Drag to resize inspector"
          className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-[var(--yc-brand)]/60 transition-colors z-10"
        />

        <InspectorHeader
          title={headerTitle}
          subtitle={headerSubtitle}
          onClose={clearSelection}
        />

        {selectedNode && <TabStrip activeTab={inspectorTab} onSelect={setInspectorTab} />}

        {renderInspectorContent()}
      </aside>

      {/* Mobile Bottom Sheet */}
      <div
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl rounded-t-2xl no-print"
        data-testid="mobile-inspector"
      >
        <div
          className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer"
          onClick={() => setMobileExpanded((v) => !v)}
        >
          <div className="min-w-0 pr-2">
            <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
              {headerTitle}
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)] truncate">
              {mobileExpanded ? 'Tap to collapse details' : 'Tap to expand details'}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close inspector"
            onClick={(e) => {
              e.stopPropagation();
              clearSelection();
              setMobileExpanded(false);
            }}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mobileExpanded && (
          <div className="max-h-[58vh] flex flex-col border-t border-[var(--border-subtle)]">
            {selectedNode && <TabStrip activeTab={inspectorTab} onSelect={setInspectorTab} />}
            {renderInspectorContent()}
          </div>
        )}
      </div>
    </>
  );
}

function DisclosureSection({
  icon: Icon,
  title,
  defaultOpen = false,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[var(--bg-hover)]"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
          <Icon className="w-3.5 h-3.5 text-[var(--yc-blue)]" />
          {title}
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        )}
      </button>
      {open && <div className="px-3 pb-2.5 pt-1 border-t border-[var(--border-subtle)]">{children}</div>}
    </div>
  );
}

function InspectorHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  return (
    <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold font-display text-[var(--text-primary)] truncate">
          {title}
        </h3>
        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-0.5">
          {subtitle}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close inspector"
        data-testid="inspector-close-btn"
        className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function TabStrip({
  activeTab,
  onSelect,
}: {
  activeTab: InspectorTab;
  onSelect: (t: InspectorTab) => void;
}) {
  return (
    <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-[var(--border-subtle)] overflow-x-auto bg-[var(--bg-panel)]">
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-2xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="w-3 h-3" />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

function MetaCell({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{label}</div>
      <div
        className={`text-[11px] font-medium text-[var(--text-primary)] mt-0.5 truncate ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function EdgeInspectorBody({
  edge,
  onJumpNode,
  onJumpWorkflow,
}: {
  edge: AggregatedArchitectureEdge;
  onJumpNode: (id: string) => void;
  onJumpWorkflow: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onJumpNode(edge.source)}
          className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px] hover:border-[var(--yc-blue)]"
        >
          {edge.source}
        </button>
        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        <button
          type="button"
          onClick={() => onJumpNode(edge.target)}
          className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px] hover:border-[var(--yc-blue)]"
        >
          {edge.target}
        </button>
      </div>

      <MetaCell label="Protocol" value={edge.protocol} mono />
      <MetaCell
        label="Data Exchanged"
        value={edge.dataExchanged || 'Structured payload exchange'}
      />
      {edge.trigger && <MetaCell label="Trigger" value={edge.trigger} />}
      {edge.failureBehavior && <MetaCell label="Failure Behavior" value={edge.failureBehavior} />}

      {edge.underlyingEdges && edge.underlyingEdges.length > 1 && (
        <div>
          <div className="text-[11px] font-semibold mb-1.5">
            Bundled Connections ({edge.underlyingEdges.length})
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {edge.underlyingEdges.map((sub) => (
              <div
                key={sub.id}
                className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
              >
                <div className="font-mono text-[10px] text-[var(--yc-blue)]">
                  {sub.source} → {sub.target} ({sub.protocol})
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{sub.trigger}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(edge.workflows || []).length > 0 && (
        <div>
          <div className="text-[11px] font-semibold mb-1">Associated Workflows</div>
          <div className="flex flex-wrap gap-1.5">
            {(edge.workflows || []).map((wId) => (
              <button
                key={wId}
                type="button"
                onClick={() => onJumpWorkflow(wId)}
                className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] font-mono text-[10.5px]"
              >
                {wId}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
