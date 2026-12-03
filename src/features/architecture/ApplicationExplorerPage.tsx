import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { useAtlasStore } from '../../stores/useAtlasStore';

const APP_GROUPS = [
  { id: 'customer_app', label: 'Customer Flutter App' },
  { id: 'web_admin', label: 'Website, Admin & TEMS' },
  { id: 'technician_app', label: 'Technician Flutter App' },
  { id: 'yantra_erp', label: 'Yantra ERP & Store' },
  { id: 'yantra_api', label: 'Yantra Care API' },
  { id: 'yantra_worker', label: 'Yantra Worker' },
  { id: 'infrastructure', label: 'Infrastructure & Data' },
  { id: 'external', label: 'External Gateways' },
];

export function ApplicationExplorerPage() {
  const navigate = useNavigate();
  const { selectNode } = useAtlasStore();
  const [selectedApp, setSelectedApp] = useState<string>('customer_app');

  const appNodes = atlasSnapshot.nodes.filter((n) => n.app === selectedApp);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)]">Application Explorer</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Drill into each application’s modules, responsibilities, endpoints, and security boundaries.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {APP_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedApp(g.id)}
            className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors ${
              selectedApp === g.id
                ? 'bg-[var(--yc-blue-soft)] border-[var(--yc-blue)] text-[var(--yc-blue)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {appNodes.map((node) => (
          <div
            key={node.id}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--yc-blue)]" />
                  <h2 className="text-sm font-semibold font-display text-[var(--text-primary)]">{node.name}</h2>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                  {node.id} · L{node.zoomLevel} · {node.category}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  selectNode(node.id);
                  navigate('/architecture');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] text-[11px]"
              >
                Focus Graph <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">{node.detailedDescription}</p>

            <div className="space-y-1">
              {node.responsibilities.slice(0, 4).map((r) => (
                <div key={r} className="text-[11.5px] text-[var(--text-secondary)] flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </div>
              ))}
            </div>

            {node.relatedEndpoints.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {node.relatedEndpoints.slice(0, 4).map((ep) => (
                  <span key={ep} className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-muted)]">
                    {ep}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
