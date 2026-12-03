import React from 'react';
import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';

export function ReliabilityDocsPage() {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" /> Reliability Documentation &amp; Evidence Gaps
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Verified health probes, connection ceilings, idempotency invariants, and transparent documentation of inferred or unresolved items.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
          <h2 className="text-sm font-bold font-display">Health &amp; Readiness Separation</h2>
          <ul className="space-y-1.5 text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span><code className="font-mono">/health/live</code> confirms Node.js event loop responsiveness without database dependency.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span><code className="font-mono">/health/ready</code> runs <code className="font-mono">pingDatabase(3000)</code> + <code className="font-mono">getSchemaReadiness()</code> and returns 503 on shutdown or missing schema.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span><code className="font-mono">yc:worker:status</code> Redis key tracks dedicated worker PID, uptime, active jobs, and cron metrics (45s TTL).</span>
            </li>
          </ul>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
          <h2 className="text-sm font-bold font-display">Connection &amp; Idempotency Ceilings</h2>
          <ul className="space-y-1.5 text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span>Total Yantra Care MySQL pool ceiling: 22 connections (API 12+4, Worker 4+2) within 151 <code className="font-mono">max_connections</code>.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span><code className="font-mono">executeIdempotentPayment()</code> uses <code className="font-mono">SELECT ... FOR UPDATE</code> + <code className="font-mono">webhook_events</code> deduplication.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span><code className="font-mono">store_sync_jobs</code> uses generated <code className="font-mono">active_store_lock</code> unique constraint to prevent duplicate ERP syncs.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Honest Unresolved / Inferred Findings */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold font-display flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-amber-400" /> Unresolved, Inferred &amp; Partially Verified Items
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {atlasSnapshot.unresolvedFindings.map((u) => (
            <div key={u.id} className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{u.area}</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono text-[10px] uppercase">
                  {u.classification}
                </span>
              </div>
              <p className="text-[var(--text-secondary)]">{u.description}</p>
              <p className="text-[11px] text-[var(--text-muted)]"><strong>Reason:</strong> {u.reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
