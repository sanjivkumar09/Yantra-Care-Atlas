import React from 'react';
import { Settings } from 'lucide-react';
import { useAtlasStore } from '../../stores/useAtlasStore';

export function SettingsPage() {
  const {
    theme,
    setTheme,
    showMinimap,
    setShowMinimap,
    showEdgeLabels,
    setShowEdgeLabels,
    reducedMotion,
    setReducedMotion,
    resetFilters,
  } = useAtlasStore();

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
          <Settings className="w-4 h-4 text-[var(--yc-blue)]" /> Atlas Settings
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Preferences are persisted locally in your browser without any backend server.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)] text-xs">
        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">Color Theme</div>
            <div className="text-[var(--text-secondary)]">Switch between engineering dark and light themes.</div>
          </div>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}
            className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">Graph Minimap</div>
            <div className="text-[var(--text-secondary)]">Show overview minimap in Architecture Explorer.</div>
          </div>
          <input type="checkbox" checked={showMinimap} onChange={(e) => setShowMinimap(e.target.checked)} />
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">Edge Protocol Labels</div>
            <div className="text-[var(--text-secondary)]">Display communication protocol pills on graph connections.</div>
          </div>
          <input type="checkbox" checked={showEdgeLabels} onChange={(e) => setShowEdgeLabels(e.target.checked)} />
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">Reduced Motion</div>
            <div className="text-[var(--text-secondary)]">Minimize UI transitions for accessibility.</div>
          </div>
          <input type="checkbox" checked={reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} />
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">Reset Graph Filters</div>
            <div className="text-[var(--text-secondary)]">Restore all layers, confidence levels, and statuses.</div>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)]"
          >
            Reset Filters
          </button>
        </div>
      </div>
    </div>
  );
}
