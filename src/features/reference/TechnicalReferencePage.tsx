import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Code2, Database, Radio, Server, ShieldCheck } from 'lucide-react';

const ApiExplorerPage = lazy(() =>
  import('../api/ApiExplorerPage').then((m) => ({ default: m.ApiExplorerPage }))
);
const DatabaseExplorerPage = lazy(() =>
  import('../database/DatabaseExplorerPage').then((m) => ({ default: m.DatabaseExplorerPage }))
);
const EventExplorerPage = lazy(() =>
  import('../events/EventExplorerPage').then((m) => ({ default: m.EventExplorerPage }))
);
const SourceCodeExplorerPage = lazy(() =>
  import('../source/SourceCodeExplorerPage').then((m) => ({ default: m.SourceCodeExplorerPage }))
);
const SecurityArchitecturePage = lazy(() =>
  import('../security/SecurityArchitecturePage').then((m) => ({
    default: m.SecurityArchitecturePage,
  }))
);

type RefTab = 'api' | 'database' | 'events' | 'source' | 'security';

const TABS: { id: RefTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'api', label: 'API Contracts', icon: Server },
  { id: 'database', label: 'Database & ERD', icon: Database },
  { id: 'events', label: 'Realtime Events', icon: Radio },
  { id: 'source', label: 'Source Evidence', icon: Code2 },
  { id: 'security', label: 'Security Boundaries', icon: ShieldCheck },
];

export function TechnicalReferencePage({ initialTab }: { initialTab?: RefTab }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as RefTab | null;
  const activeTab: RefTab =
    paramTab && TABS.some((t) => t.id === paramTab)
      ? paramTab
      : initialTab || 'api';

  const selectTab = (tab: RefTab) => {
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
              data-testid={`ref-tab-${t.id}`}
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
              Loading reference module...
            </div>
          }
        >
          {activeTab === 'api' && <ApiExplorerPage />}
          {activeTab === 'database' && <DatabaseExplorerPage />}
          {activeTab === 'events' && <EventExplorerPage />}
          {activeTab === 'source' && <SourceCodeExplorerPage />}
          {activeTab === 'security' && <SecurityArchitecturePage />}
        </Suspense>
      </div>
    </div>
  );
}
