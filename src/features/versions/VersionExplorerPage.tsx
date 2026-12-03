import React, { useMemo, useState } from 'react';
import { GitCompare, GitCommit, Upload } from 'lucide-react';
import { atlasSnapshot, snapshotVersions } from '../../data/snapshotLoader';
import type { AtlasSnapshot } from '../../types/architecture';

export function VersionExplorerPage() {
  const [baselineJson, setBaselineJson] = useState<AtlasSnapshot | null>(null);
  const [baselineLabel, setBaselineLabel] = useState<string>('Current Active Snapshot');

  const diff = useMemo(() => {
    const base = baselineJson || atlasSnapshot;
    const prevNodes = new Set(base.nodes.map((n) => n.id));
    const curNodes = new Set(atlasSnapshot.nodes.map((n) => n.id));
    const prevEps = new Set(base.endpoints.map((e) => `${e.method} ${e.path}`));
    const curEps = new Set(atlasSnapshot.endpoints.map((e) => `${e.method} ${e.path}`));
    const prevTbls = new Set(base.tables.map((t) => t.name));
    const curTbls = new Set(atlasSnapshot.tables.map((t) => t.name));

    return {
      addedNodes: [...curNodes].filter((id) => !prevNodes.has(id)),
      removedNodes: [...prevNodes].filter((id) => !curNodes.has(id)),
      addedEndpoints: [...curEps].filter((id) => !prevEps.has(id)),
      removedEndpoints: [...prevEps].filter((id) => !curEps.has(id)),
      addedTables: [...curTbls].filter((id) => !prevTbls.has(id)),
      removedTables: [...prevTbls].filter((id) => !curTbls.has(id)),
    };
  }, [baselineJson]);

  const handleUploadSnapshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AtlasSnapshot;
      if (parsed.nodes && parsed.endpoints && parsed.tables) {
        setBaselineJson(parsed);
        setBaselineLabel(`${file.name} (${parsed.generatedAt.slice(0, 10)})`);
      }
    } catch {
      // ignore invalid JSON
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-[var(--yc-blue)]" /> Version &amp; Snapshot Explorer
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Track real repository commits across snapshots and diff architectural additions or removals. Historical snapshots are never fabricated.
          </p>
        </div>

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] text-xs cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-[var(--yc-blue)]" />
          Compare Against Snapshot JSON
          <input type="file" accept=".json" onChange={handleUploadSnapshot} className="hidden" />
        </label>
      </div>

      {/* Recorded Snapshots */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Recorded Snapshots ({snapshotVersions.length})
        </h2>
        <div className="space-y-2.5">
          {snapshotVersions.map((snap) => (
            <div key={snap.id} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono font-semibold text-[var(--yc-blue)]">{snap.id}</div>
                <div className="font-mono text-[11px] text-[var(--text-muted)]">{snap.generatedAt}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {snap.repositories.map((r) => (
                  <div key={r.id} className="p-2 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                    <div className="font-medium truncate">{r.id}</div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                      <GitCommit className="w-3 h-3" /> {r.commitHash} · {r.branch}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Diff Output */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm">Architectural Diff vs: {baselineLabel}</h2>
          {baselineJson && (
            <button
              type="button"
              onClick={() => {
                setBaselineJson(null);
                setBaselineLabel('Current Active Snapshot');
              }}
              className="text-[var(--yc-blue)] hover:underline"
            >
              Reset comparison
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded bg-[var(--bg-panel)]">
            <div className="font-semibold mb-1">Nodes</div>
            <div className="text-emerald-400 font-mono">+{diff.addedNodes.length} added</div>
            <div className="text-rose-400 font-mono">-{diff.removedNodes.length} removed</div>
          </div>
          <div className="p-3 rounded bg-[var(--bg-panel)]">
            <div className="font-semibold mb-1">API Endpoints</div>
            <div className="text-emerald-400 font-mono">+{diff.addedEndpoints.length} added</div>
            <div className="text-rose-400 font-mono">-{diff.removedEndpoints.length} removed</div>
          </div>
          <div className="p-3 rounded bg-[var(--bg-panel)]">
            <div className="font-semibold mb-1">Database Tables</div>
            <div className="text-emerald-400 font-mono">+{diff.addedTables.length} added</div>
            <div className="text-rose-400 font-mono">-{diff.removedTables.length} removed</div>
          </div>
        </div>
      </div>
    </div>
  );
}
