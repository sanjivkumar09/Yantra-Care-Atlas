import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Lock, Search, Server, Unlock } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { useAtlasStore } from '../../stores/useAtlasStore';

const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  POST: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  PUT: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  PATCH: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  DELETE: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function ApiExplorerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectNode } = useAtlasStore();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [appFilter, setAppFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [authFilter, setAuthFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const modules = useMemo(
    () => ['all', ...new Set(atlasSnapshot.endpoints.map((e) => e.module))].sort(),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return atlasSnapshot.endpoints.filter((ep) => {
      if (appFilter !== 'all' && ep.app !== appFilter) return false;
      if (methodFilter !== 'all' && ep.method !== methodFilter) return false;
      if (authFilter === 'auth' && !ep.authRequired) return false;
      if (authFilter === 'public' && ep.authRequired) return false;
      if (moduleFilter !== 'all' && ep.module !== moduleFilter) return false;
      if (q) {
        return (
          ep.path.toLowerCase().includes(q) ||
          ep.controller.toLowerCase().includes(q) ||
          ep.module.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query, appFilter, methodFilter, authFilter, moduleFilter]);

  const selected = useMemo(
    () => filtered.find((e) => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Header & Filters */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
              <Server className="w-4 h-4 text-[var(--yc-blue)]" /> API Explorer
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {filtered.length} of {atlasSnapshot.endpoints.length} verified endpoints extracted from Express AST &amp; ERP backend. Static synthetic documentation only — never calls production.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter path, controller, or module..."
              className="w-full bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              data-testid="api-search-input"
            />
          </div>

          <select
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
            aria-label="Filter by backend application"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="all">All Apps</option>
            <option value="yantra_api">Yantra Care API</option>
            <option value="yantra_erp">Yantra ERP Backend</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by HTTP method"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="all">All Methods</option>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
            <option value="DELETE">DELETE</option>
          </select>

          <select
            value={authFilter}
            onChange={(e) => setAuthFilter(e.target.value)}
            aria-label="Filter by authentication requirement"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="all">All Auth</option>
            <option value="auth">Auth Required</option>
            <option value="public">Public</option>
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            aria-label="Filter by module"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] max-w-[180px]"
          >
            {modules.map((m) => (
              <option key={m} value={m}>
                {m === 'all' ? 'All Modules' : m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div className="lg:w-1/2 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] overflow-y-auto p-2 space-y-1">
          {filtered.slice(0, 200).map((ep) => (
            <button
              key={ep.id}
              type="button"
              onClick={() => setSelectedId(ep.id)}
              className={`w-full text-left px-2.5 py-2 rounded-md border text-xs transition-colors flex items-center justify-between gap-2 ${
                selected?.id === ep.id
                  ? 'bg-[var(--yc-blue-soft)] border-[var(--yc-blue)]/40'
                  : 'border-transparent bg-[var(--bg-surface)] hover:bg-[var(--bg-panel)]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold w-14 text-center shrink-0 ${METHOD_COLORS[ep.method] || ''}`}>
                  {ep.method}
                </span>
                <span className="font-mono text-[11.5px] text-[var(--text-primary)] truncate">{ep.path}</span>
              </div>
              <span className="shrink-0 text-[var(--text-muted)]">
                {ep.authRequired ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 text-emerald-400" />}
              </span>
            </button>
          ))}
          {filtered.length > 200 && (
            <div className="p-2 text-center text-[11px] text-[var(--text-muted)]">
              Showing first 200 of {filtered.length} matching endpoints. Narrow your search to view more.
            </div>
          )}
        </div>

        <div className="lg:w-1/2 overflow-y-auto p-4 space-y-4 bg-[var(--bg-app)]">
          {!selected ? (
            <div className="text-xs text-[var(--text-muted)]">No matching endpoints.</div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded border font-mono text-xs font-bold ${METHOD_COLORS[selected.method] || ''}`}>
                      {selected.method}
                    </span>
                    <code className="text-sm font-mono font-semibold text-[var(--text-primary)] break-all">
                      {selected.path}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectNode(selected.relatedNodeId);
                      navigate('/architecture');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] text-xs"
                  >
                    Node: {selected.relatedNodeId} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{selected.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Controller / Handler</div>
                  <div className="font-mono mt-0.5 text-[var(--text-primary)]">{selected.controller}</div>
                </div>
                <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Authorization Roles</div>
                  <div className="font-mono mt-0.5 text-[var(--text-primary)]">{selected.authorizationRoles.join(', ')}</div>
                </div>
                <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Calling Applications</div>
                  <div className="mt-0.5 text-[var(--text-primary)]">{selected.callers.join(', ')}</div>
                </div>
                <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Expected Error Codes</div>
                  <div className="font-mono mt-0.5 text-[var(--text-primary)]">{selected.errorCodes.join(', ')}</div>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2 text-xs">
                <div className="font-semibold text-[var(--text-primary)]">Source Evidence</div>
                {selected.sourceRefs.map((r, i) => (
                  <div key={i} className="font-mono text-[11px] text-[var(--text-secondary)]">
                    [{r.repo}] {r.file} {r.lineRange ? `(${r.lineRange})` : ''}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
