import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Presentation } from 'lucide-react';

const PresentationStudioPage = lazy(() =>
  import('./PresentationStudioPage').then((m) => ({ default: m.PresentationStudioPage }))
);
const ExportStudioPage = lazy(() =>
  import('../export/ExportStudioPage').then((m) => ({ default: m.ExportStudioPage }))
);

type PresTab = 'walkthrough' | 'export';

const TABS: { id: PresTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'walkthrough', label: 'Guided Walkthrough', icon: Presentation },
  { id: 'export', label: 'Export Diagrams & Docs', icon: Download },
];

export function PresentationWorkspacePage({ initialTab }: { initialTab?: PresTab }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as PresTab | null;
  const activeTab: PresTab =
    paramTab && TABS.some((t) => t.id === paramTab)
      ? paramTab
      : initialTab || 'walkthrough';

  const selectTab = (tab: PresTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--bg-app)]">
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-1.5 flex items-center gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              data-testid={`pres-tab-${t.id}`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[var(--yc-brand)] text-white shadow-[var(--shadow-sm)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)]">
              Loading presentation workspace...
            </div>
          }
        >
          {activeTab === 'walkthrough' && <PresentationStudioPage />}
          {activeTab === 'export' && <ExportStudioPage />}
        </Suspense>
      </div>
    </div>
  );
}
