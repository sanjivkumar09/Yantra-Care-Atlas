import React from 'react';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';

export function SecurityArchitecturePage() {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--yc-blue)]" /> Security Architecture &amp; Trust Boundaries
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Verified authentication, RBAC boundaries, fail-closed Redis token revocation, server billing authority, and encrypted ERP tunnel controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {atlasSnapshot.securityBoundaries.map((sb) => (
          <div
            key={sb.id}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold font-display text-[var(--text-primary)]">{sb.title}</h2>
                <div className="font-mono text-[11px] text-[var(--yc-blue)] mt-0.5">{sb.mechanism}</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[10px] uppercase">
                {sb.layer}
              </span>
            </div>

            <p className="text-[var(--text-secondary)] leading-relaxed">{sb.description}</p>

            <div>
              <div className="font-semibold text-[var(--text-primary)] mb-1">Verified Controls</div>
              <ul className="space-y-1">
                {sb.controls.map((c) => (
                  <li key={c} className="flex items-start gap-1.5 text-[var(--text-secondary)]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3" /> Protects: {sb.protectedAssets.join(', ')}
              </span>
              <span className="font-mono">{sb.sourceRefs.map((r) => r.file).join(', ')}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
