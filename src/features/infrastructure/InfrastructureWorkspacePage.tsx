import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, FileCode2, Flame, Rocket } from 'lucide-react';

const InfrastructureExplorerPage = lazy(() =>
  import('./InfrastructureExplorerPage').then((m) => ({
    default: m.InfrastructureExplorerPage,
  }))
);
const DeploymentPipelinePage = lazy(() =>
  import('./DeploymentPipelinePage').then((m) => ({ default: m.DeploymentPipelinePage }))
);
const FailureSimulatorPage = lazy(() =>
  import('../simulator/FailureSimulatorPage').then((m) => ({
    default: m.FailureSimulatorPage,
  }))
);
const ReliabilityDocsPage = lazy(() =>
  import('./ReliabilityDocsPage').then((m) => ({ default: m.ReliabilityDocsPage }))
);

type InfraTab = 'topology' | 'deployment' | 'simulator' | 'reliability';

const TABS: { id: InfraTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'topology', label: 'Infrastructure Topology', icon: FileCode2 },
  { id: 'deployment', label: 'Deployment Pipeline', icon: Rocket },
  { id: 'simulator', label: 'Failure Simulator', icon: Flame },
  { id: 'reliability', label: 'Reliability & Recovery', icon: Activity },
];

export function InfrastructureWorkspacePage({ initialTab }: { initialTab?: InfraTab }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as InfraTab | null;
  const activeTab: InfraTab =
    paramTab && TABS.some((t) => t.id === paramTab)
      ? paramTab
      : initialTab || 'topology';

  const selectTab = (tab: InfraTab) => {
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
              data-testid={`infra-tab-${t.id}`}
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
              Loading infrastructure workspace...
            </div>
          }
        >
          {activeTab === 'topology' && <InfrastructureExplorerPage />}
          {activeTab === 'deployment' && <DeploymentPipelinePage />}
          {activeTab === 'simulator' && <FailureSimulatorPage />}
          {activeTab === 'reliability' && <ReliabilityDocsPage />}
        </Suspense>
      </div>
    </div>
  );
}
