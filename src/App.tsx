import React, { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AtlasShell } from './layouts/AtlasShell';
import { useAtlasStore } from './stores/useAtlasStore';

const EcosystemOverviewPage = lazy(() =>
  import('./features/architecture/EcosystemOverviewPage').then((m) => ({
    default: m.EcosystemOverviewPage,
  }))
);
const ArchitectureExplorerPage = lazy(() =>
  import('./features/architecture/ArchitectureExplorerPage').then((m) => ({
    default: m.ArchitectureExplorerPage,
  }))
);
const ApplicationExplorerPage = lazy(() =>
  import('./features/architecture/ApplicationExplorerPage').then((m) => ({
    default: m.ApplicationExplorerPage,
  }))
);
const BusinessFlowExplorerPage = lazy(() =>
  import('./features/workflows/BusinessFlowExplorerPage').then((m) => ({
    default: m.BusinessFlowExplorerPage,
  }))
);
const TechnicalReferencePage = lazy(() =>
  import('./features/reference/TechnicalReferencePage').then((m) => ({
    default: m.TechnicalReferencePage,
  }))
);
const InfrastructureWorkspacePage = lazy(() =>
  import('./features/infrastructure/InfrastructureWorkspacePage').then((m) => ({
    default: m.InfrastructureWorkspacePage,
  }))
);
const PresentationWorkspacePage = lazy(() =>
  import('./features/presentation/PresentationWorkspacePage').then((m) => ({
    default: m.PresentationWorkspacePage,
  }))
);
const VersionExplorerPage = lazy(() =>
  import('./features/versions/VersionExplorerPage').then((m) => ({
    default: m.VersionExplorerPage,
  }))
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AboutAtlasPage = lazy(() =>
  import('./features/settings/AboutAtlasPage').then((m) => ({ default: m.AboutAtlasPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center text-xs font-mono text-[var(--text-muted)]">
      Loading workspace...
    </div>
  );
}

export function App() {
  const { theme, reducedMotion } = useAtlasStore();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
  }, [theme]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'user' : 'never'}>
      <HashRouter>
        <AtlasShell>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<Navigate to="/architecture" replace />} />
              <Route path="/architecture" element={<ArchitectureExplorerPage />} />
              <Route path="/overview" element={<EcosystemOverviewPage />} />
              <Route path="/applications" element={<ApplicationExplorerPage />} />
              <Route path="/workflows" element={<BusinessFlowExplorerPage />} />

              <Route path="/reference" element={<TechnicalReferencePage />} />
              <Route path="/api" element={<TechnicalReferencePage initialTab="api" />} />
              <Route path="/database" element={<TechnicalReferencePage initialTab="database" />} />
              <Route path="/events" element={<TechnicalReferencePage initialTab="events" />} />
              <Route path="/source" element={<TechnicalReferencePage initialTab="source" />} />
              <Route path="/security" element={<TechnicalReferencePage initialTab="security" />} />

              <Route path="/infrastructure" element={<InfrastructureWorkspacePage />} />
              <Route path="/deployment" element={<InfrastructureWorkspacePage initialTab="deployment" />} />
              <Route path="/simulator" element={<InfrastructureWorkspacePage initialTab="simulator" />} />
              <Route path="/reliability" element={<InfrastructureWorkspacePage initialTab="reliability" />} />

              <Route path="/presentation" element={<PresentationWorkspacePage />} />
              <Route path="/export" element={<PresentationWorkspacePage initialTab="export" />} />

              <Route path="/versions" element={<VersionExplorerPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/about" element={<AboutAtlasPage />} />
              <Route path="*" element={<Navigate to="/architecture" replace />} />
            </Routes>
          </Suspense>
        </AtlasShell>
      </HashRouter>
    </MotionConfig>
  );
}

export default App;
