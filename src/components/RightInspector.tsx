import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Code2,
  Database,
  GitBranch,
  Layers,
  ListChecks,
  Network,
  Server,
  Shield,
  X,
} from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../data/snapshotLoader';
import { useAtlasStore, type InspectorTab } from '../stores/useAtlasStore';

const TABS: { id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Layers },
  { id: 'responsibilities', label: 'Resp.', icon: ListChecks },
  { id: 'connections', label: 'Links', icon: Network },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'api', label: 'API', icon: Server },
  { id: 'source', label: 'Source', icon: Code2 },
  { id: 'failure', label: 'Failures', icon: AlertTriangle },
  { id: 'workflows', label: 'Flows', icon: GitBranch },
];

export function RightInspector() {
  const navigate = useNavigate();
  const {
    inspectorOpen,
    inspectorWidth,
    inspectorTab,
    selectedNodeId,
    selectedEdgeId,
    setInspectorOpen,
    setInspectorWidth,
    setInspectorTab,
    selectNode,
  } = useAtlasStore();

  const [mobileExpanded, setMobileExpanded] = useState(false);
  const draggingRef = useRef(false);
  const edition = getAtlasEdition();

  const selectedNode = selectedNodeId
    ? atlasSnapshot.nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;
  const selectedEdge = selectedEdgeId
    ? atlasSnapshot.edges.find((e) => e.id === selectedEdgeId) ?? null
    : null;

  if (!inspectorOpen || (!selectedNode && !selectedEdge)) {
    return null;
  }

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const nextWidth = window.innerWidth - ev.clientX;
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
    ? atlasSnapshot.tables.filter((t) => selectedNode.relatedEntities.includes(t.name) || selectedNode.relatedEntities.includes(t.name.replace('erp.', '')))
    : [];

  const relatedWorkflows = selectedNode
    ? atlasSnapshot.workflows.filter((wf) =>
        wf.steps.some((s) => s.fromNodeId === selectedNode.id || s.toNodeId === selectedNode.id)
      )
    : selectedEdge
      ? atlasSnapshot.workflows.filter((wf) => selectedEdge.workflows.includes(wf.id))
      : [];

  return (
    <>
      {/* Desktop Resizable Inspector */}
      <aside
        aria-label="Component Inspector"
        style={{ width: inspectorWidth }}
        className="hidden lg:flex flex-col shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] relative h-full overflow-hidden no-print"
        data-testid="right-inspector"
      >
        {/* Drag handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          onMouseDown={startResize}
          title="Drag to resize inspector"
          className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-[#0EA5E9]/60 transition-colors z-10"
        />

        <InspectorHeader
          title={selectedNode ? selectedNode.name : selectedEdge ? `${selectedEdge.source} → ${selectedEdge.target}` : ''}
          subtitle={
            selectedNode
              ? `${selectedNode.layer.toUpperCase()} · ${selectedNode.category} · L${selectedNode.zoomLevel}`
              : selectedEdge
                ? `${selectedEdge.relationshipType} · ${selectedEdge.protocol}`
                : ''
          }
          onClose={() => setInspectorOpen(false)}
        />

        <TabStrip activeTab={inspectorTab} onSelect={setInspectorTab} />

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
              <div className="p-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
                <p className="text-[var(--text-primary)] leading-relaxed">{selectedNode.detailedDescription}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <MetaCell label="Status" value={selectedNode.status.replace(/_/g, ' ')} />
                <MetaCell label="Confidence" value={selectedNode.evidenceConfidence} />
                <MetaCell label="Repository" value={selectedNode.sourceRepo} mono />
                <MetaCell label="Verified" value={selectedNode.lastVerifiedDate} mono />
              </div>
              {selectedNode.securityConsiderations.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[var(--text-primary)] mb-1.5 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#0EA5E9]" /> Security Boundaries
                  </h4>
                  <ul className="space-y-1">
                    {selectedNode.securityConsiderations.map((item, idx) => (
                      <li key={idx} className="text-[var(--text-secondary)] flex items-start gap-1.5">
                        <span className="text-[#0EA5E9] mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {selectedNode && inspectorTab === 'responsibilities' && (
            <div className="space-y-3">
              <div>
                <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">Core Responsibilities</h4>
                <ul className="space-y-1.5">
                  {selectedNode.responsibilities.map((r, i) => (
                    <li key={i} className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]">
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <div className="p-2.5 rounded border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--text-primary)] mb-1">Inputs</div>
                  <ul className="space-y-0.5 text-[var(--text-secondary)]">
                    {selectedNode.inputs.map((inp, i) => (
                      <li key={i}>→ {inp}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-2.5 rounded border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--text-primary)] mb-1">Outputs</div>
                  <ul className="space-y-0.5 text-[var(--text-secondary)]">
                    {selectedNode.outputs.map((out, i) => (
                      <li key={i}>← {out}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {selectedNode && inspectorTab === 'connections' && (
            <div className="space-y-3">
              <div>
                <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">
                  Inbound Dependencies ({incomingEdges.length})
                </h4>
                {incomingEdges.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No inbound edges.</p>
                ) : (
                  <div className="space-y-1.5">
                    {incomingEdges.map((edge) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => selectNode(edge.source)}
                        className="w-full text-left p-2 rounded border border-[var(--border-subtle)] hover:border-[#0EA5E9] bg-[var(--bg-panel)] transition-colors"
                      >
                        <div className="flex items-center justify-between font-medium text-[var(--text-primary)]">
                          <span>{edge.source}</span>
                          <span className="font-mono text-[10px] text-[#0EA5E9]">{edge.protocol}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{edge.dataExchanged}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-semibold text-[var(--text-primary)] mb-1.5">
                  Outbound Calls ({outgoingEdges.length})
                </h4>
                {outgoingEdges.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No outbound edges.</p>
                ) : (
                  <div className="space-y-1.5">
                    {outgoingEdges.map((edge) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => selectNode(edge.target)}
                        className="w-full text-left p-2 rounded border border-[var(--border-subtle)] hover:border-[#F97316] bg-[var(--bg-panel)] transition-colors"
                      >
                        <div className="flex items-center justify-between font-medium text-[var(--text-primary)]">
                          <span>{edge.target}</span>
                          <span className="font-mono text-[10px] text-[#F97316]">{edge.protocol}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{edge.dataExchanged}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedNode && inspectorTab === 'data' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[var(--text-primary)]">Related Entities ({relatedTables.length || selectedNode.relatedEntities.length})</h4>
                <button
                  type="button"
                  onClick={() => navigate('/database')}
                  className="text-[11px] text-[#0EA5E9] hover:underline"
                >
                  Open ERD →
                </button>
              </div>
              {(relatedTables.length > 0 ? relatedTables.map((t) => t.name) : selectedNode.relatedEntities).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => navigate(`/database?table=${encodeURIComponent(name)}`)}
                  className="w-full text-left p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#10B981] flex items-center justify-between"
                >
                  <span className="font-mono text-[var(--text-primary)]">{name}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>
              ))}
              {selectedNode.relatedEntities.length === 0 && (
                <p className="text-[var(--text-muted)]">No direct database entities mapped.</p>
              )}
            </div>
          )}

          {selectedNode && inspectorTab === 'api' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[var(--text-primary)]">Mapped Endpoints ({relatedEndpoints.length})</h4>
                <button
                  type="button"
                  onClick={() => navigate('/api')}
                  className="text-[11px] text-[#0EA5E9] hover:underline"
                >
                  API Explorer →
                </button>
              </div>
              {relatedEndpoints.slice(0, 25).map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => navigate(`/api?q=${encodeURIComponent(ep.path)}`)}
                  className="w-full text-left p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#0EA5E9]"
                >
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 font-semibold">{ep.method}</span>
                    <span className="truncate text-[var(--text-primary)]">{ep.path}</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">{ep.controller}</div>
                </button>
              ))}
              {relatedEndpoints.length === 0 && selectedNode.relatedEndpoints.map((p) => (
                <div key={p} className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px]">
                  {p}
                </div>
              ))}
            </div>
          )}

          {selectedNode && inspectorTab === 'source' && (
            <div className="space-y-2.5">
              <div className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px] text-[var(--text-secondary)]">
                Edition: <strong className="text-[var(--text-primary)]">{edition === 'local' ? 'Local Developer Edition' : 'Public Sanitized Edition'}</strong>
              </div>
              {selectedNode.sourceRefs.map((ref, idx) => (
                <div key={idx} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#0EA5E9]">{ref.repo}</span>
                    {ref.lineRange && <span className="font-mono text-[10px] text-[var(--text-muted)]">{ref.lineRange}</span>}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--text-primary)] break-all">{ref.file}</div>
                  {ref.description && <div className="text-[11px] text-[var(--text-secondary)]">{ref.description}</div>}
                </div>
              ))}
            </div>
          )}

          {selectedNode && inspectorTab === 'failure' && (
            <div className="space-y-2">
              {selectedNode.failureScenarios.length === 0 ? (
                <p className="text-[var(--text-muted)]">No specific failure scenarios attached.</p>
              ) : (
                selectedNode.failureScenarios.map((fs, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => navigate(`/simulator?scenario=${fs.scenarioId}`)}
                    className="w-full text-left p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#F97316] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">{fs.scenarioId}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold ${
                          fs.impact === 'failed'
                            ? 'bg-rose-500/15 text-rose-400'
                            : fs.impact === 'degraded'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {fs.impact}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">{fs.behavior}</p>
                  </button>
                ))
              )}
            </div>
          )}

          {inspectorTab === 'workflows' && (
            <div className="space-y-2">
              {relatedWorkflows.length === 0 ? (
                <p className="text-[var(--text-muted)]">No mapped business workflows for this selection.</p>
              ) : (
                relatedWorkflows.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => navigate(`/workflows?id=${wf.id}`)}
                    className="w-full text-left p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#0EA5E9] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-medium text-[var(--text-primary)]">{wf.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{wf.summary}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Sheet Inspector */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl no-print">
        <div
          className="flex items-center justify-between px-3 py-2 cursor-pointer"
          onClick={() => setMobileExpanded((v) => !v)}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
              {selectedNode ? selectedNode.name : selectedEdge?.id}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {mobileExpanded ? 'Tap to collapse inspector' : 'Tap to expand inspector details'}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close inspector"
            onClick={(e) => {
              e.stopPropagation();
              setInspectorOpen(false);
            }}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {mobileExpanded && selectedNode && (
          <div className="max-h-[52vh] overflow-y-auto px-3 pb-4 text-xs space-y-2 border-t border-[var(--border-subtle)] pt-2">
            <p className="text-[var(--text-secondary)]">{selectedNode.detailedDescription}</p>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              Repo: {selectedNode.sourceRepo} · Status: {selectedNode.status}
            </div>
          </div>
        )}
      </div>
    </>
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
        <h3 className="text-sm font-semibold font-display text-[var(--text-primary)] truncate">{title}</h3>
        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-0.5">{subtitle}</div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close inspector"
        className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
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
    <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-[var(--border-subtle)] overflow-x-auto bg-[var(--bg-panel)]">
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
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
    <div className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{label}</div>
      <div className={`text-[11px] font-medium text-[var(--text-primary)] mt-0.5 truncate ${mono ? 'font-mono' : ''}`}>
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
  edge: (typeof atlasSnapshot.edges)[number];
  onJumpNode: (id: string) => void;
  onJumpWorkflow: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onJumpNode(edge.source)}
          className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px] hover:border-[#0EA5E9]"
        >
          {edge.source}
        </button>
        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        <button
          type="button"
          onClick={() => onJumpNode(edge.target)}
          className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] font-mono text-[11px] hover:border-[#0EA5E9]"
        >
          {edge.target}
        </button>
      </div>
      <MetaCell label="Protocol" value={edge.protocol} mono />
      <MetaCell label="Data Exchanged" value={edge.dataExchanged} />
      <MetaCell label="Trigger" value={edge.trigger} />
      <MetaCell label="Failure Behavior" value={edge.failureBehavior} />
      <MetaCell label="Supporting Evidence" value={edge.supportingEvidence} mono />
      {edge.workflows.length > 0 && (
        <div>
          <div className="text-[11px] font-semibold mb-1">Associated Workflows</div>
          <div className="flex flex-wrap gap-1.5">
            {edge.workflows.map((wId) => (
              <button
                key={wId}
                type="button"
                onClick={() => onJumpWorkflow(wId)}
                className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#0EA5E9] font-mono text-[10.5px]"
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
