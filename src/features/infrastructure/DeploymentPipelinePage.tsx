import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Rocket, RotateCcw } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';

export function DeploymentPipelinePage() {
  const [selectedStageId, setSelectedStageId] = useState(atlasSnapshot.deploymentStages[0]?.id);
  const selected =
    atlasSnapshot.deploymentStages.find((s) => s.id === selectedStageId) ||
    atlasSnapshot.deploymentStages[0];

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <Rocket className="w-4 h-4 text-[#F97316]" /> Automated Deployment &amp; Rollback Pipeline
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Verified sequence implemented in <code className="font-mono">deploy/deploy.sh</code> and <code className="font-mono">deploy/rollback.sh</code>.
        </p>
      </div>

      {/* Stage Stepper */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
        {atlasSnapshot.deploymentStages.map((stage) => {
          const active = stage.id === selected?.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedStageId(stage.id)}
              className={`text-left p-3 rounded-xl border transition-colors ${
                active
                  ? 'border-[var(--yc-blue)] bg-[var(--yc-blue-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="font-mono text-[10.5px] text-[var(--yc-blue)]">STAGE {stage.order}</div>
              <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">{stage.name}</div>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold font-display text-[var(--text-primary)]">
                Stage {selected.order}: {selected.name}
              </h2>
              {selected.sourceRef && (
                <span className="font-mono text-[11px] text-[var(--text-muted)]">{selected.sourceRef}</span>
              )}
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">{selected.description}</p>
            <div>
              <div className="font-semibold mb-1.5 text-[var(--text-primary)]">Automated Preflight &amp; Verification Checks</div>
              <ul className="space-y-1.5">
                {selected.checks.map((chk) => (
                  <li key={chk} className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    {chk}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl border border-amber-500/35 bg-[var(--bg-surface)] space-y-1.5">
              <div className="font-semibold text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Failure Behavior
              </div>
              <p className="text-[var(--text-secondary)]">{selected.failureBehavior}</p>
            </div>
            {selected.rollbackLimitation && (
              <div className="p-4 rounded-xl border border-rose-500/35 bg-[var(--bg-surface)] space-y-1.5">
                <div className="font-semibold text-rose-400 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" /> Rollback Limitation
                </div>
                <p className="text-[var(--text-secondary)]">{selected.rollbackLimitation}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
