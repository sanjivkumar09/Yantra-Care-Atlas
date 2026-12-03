import React from 'react';
import { Info, ShieldCheck } from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../../data/snapshotLoader';

export function AboutAtlasPage() {
  const edition = getAtlasEdition();
  const wordmarkSrc = `${import.meta.env.BASE_URL}branding/yc-logo.png`;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-w-4xl">
      <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
        <div className="inline-flex items-center bg-white rounded-md px-3 py-1.5 border border-slate-200">
          <img src={wordmarkSrc} alt="Yantra Care official logo" className="h-7 object-contain" />
        </div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <Info className="w-4 h-4 text-[var(--yc-blue)]" /> About Yantra Care Atlas
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          Yantra Care Atlas is an independent, static-first interactive architecture documentation platform built from verified source analysis across the Yantra Care Web/API/Admin/TEMS repository, Customer Flutter app, Yantra Pro Technician Flutter app, and Yantra ERP desktop platform.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-2">
          <div className="p-2.5 rounded bg-[var(--bg-panel)]">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Edition</div>
            <div className="font-mono font-semibold mt-0.5">{edition}</div>
          </div>
          <div className="p-2.5 rounded bg-[var(--bg-panel)]">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Schema</div>
            <div className="font-mono font-semibold mt-0.5">v{atlasSnapshot.schemaVersion}</div>
          </div>
          <div className="p-2.5 rounded bg-[var(--bg-panel)]">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Snapshot Date</div>
            <div className="font-mono font-semibold mt-0.5">{atlasSnapshot.generatedAt.slice(0, 10)}</div>
          </div>
          <div className="p-2.5 rounded bg-[var(--bg-panel)]">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Hosting</div>
            <div className="font-mono font-semibold mt-0.5">Static / GitHub Pages</div>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs space-y-2">
        <div className="font-semibold flex items-center gap-1.5 text-[var(--text-primary)]">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Public vs Local Security Guarantee
        </div>
        <p className="text-[var(--text-secondary)] leading-relaxed">
          The public GitHub Pages edition uses an allowlist-based physical sanitizer and automated CI privacy checks to ensure zero environment secrets, private IPs, SSH/Tailscale addresses, local filesystem paths, customer/technician PII, or debug routes are ever emitted into public build artifacts.
        </p>
      </div>
    </div>
  );
}
