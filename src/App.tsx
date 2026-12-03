import React, { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AtlasShell } from './layouts/AtlasShell';
import { useAtlasStore } from './stores/useAtlasStore';

const EcosystemOverviewPage = lazy(() =>
  import('./features/architecture/EcosystemOverviewPage').then((m) => ({ default: m.EcosystemOverviewPage }))
);
const ArchitectureExplorerPage = lazy(() =>
  import('./features/architecture/ArchitectureExplorerPage').then((m) => ({ default: m.ArchitectureExplorerPage }))
);
const ApplicationExplorerPage = lazy(() =>
  import('./features/architecture/ApplicationExplorerPage').then((m) => ({ default: m.ApplicationExplorerPage }))
);
const BusinessFlowExplorerPage = lazy(() =>
  import('./features/workflows/BusinessFlowExplorerPage').then((m) => ({ default: m.BusinessFlowExplorerPage }))
);
const ApiExplorerPage = lazy(() =>
  import('./features/api/ApiExplorerPage').then((m) => ({ default: m.ApiExplorerPage }))
);
const DatabaseExplorerPage = lazy(() =>
  import('./features/database/DatabaseExplorerPage').then((m) => ({ default: m.DatabaseExplorerPage }))
);
const EventExplorerPage = lazy(() =>
  import('./features/events/EventExplorerPage').then((m) => ({ default: m.EventExplorerPage }))
);
const SourceCodeExplorerPage = lazy(() =>
  import('./features/source/SourceCodeExplorerPage').then((m) => ({ default: m.SourceCodeExplorerPage }))
);
const SecurityArchitecturePage = lazy(() =>
  import('./features/security/SecurityArchitecturePage').then((m) => ({ default: m.SecurityArchitecturePage }))
);
const InfrastructureExplorerPage = lazy(() =>
  import('./features/infrastructure/InfrastructureExplorerPage').then((m) => ({ default: m.InfrastructureExplorerPage }))
);
const DeploymentPipelinePage = lazy(() =>
  import('./features/infrastructure/DeploymentPipelinePage').then((m) => ({ default: m.DeploymentPipelinePage }))
);
const FailureSimulatorPage = lazy(() =>
  import('./features/simulator/FailureSimulatorPage').then((m) => ({ default: m.FailureSimulatorPage }))
);
const ReliabilityDocsPage = lazy(() =>
  import('./features/infrastructure/ReliabilityDocsPage').then((m) => ({ default: m.ReliabilityDocsPage }))
);
const VersionExplorerPage = lazy(() =>
  import('./features/versions/VersionExplorerPage').then((m) => ({ default: m.VersionExplorerPage }))
);
const PresentationStudioPage = lazy(() =>
  import('./features/presentation/PresentationStudioPage').then((m) => ({ default: m.PresentationStudioPage }))
);
const ExportStudioPage = lazy(() =>
  import('./features/export/ExportStudioPage').then((m) => ({ default: m.ExportStudioPage }))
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
      Loading Yantra Care Atlas module...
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
              <Route path="/overview" element={<EcosystemOverviewPage />} />
              <Route path="/architecture" element={<ArchitectureExplorerPage />} />
              <Route path="/applications" element={<ApplicationExplorerPage />} />
              <Route path="/workflows" element={<BusinessFlowExplorerPage />} />
              <Route path="/api" element={<ApiExplorerPage />} />
              <Route path="/database" element={<DatabaseExplorerPage />} />
              <Route path="/events" element={<EventExplorerPage />} />
              <Route path="/source" element={<SourceCodeExplorerPage />} />
              <Route path="/security" element={<SecurityArchitecturePage />} />
              <Route path="/infrastructure" element={<InfrastructureExplorerPage />} />
              <Route path="/deployment" element={<DeploymentPipelinePage />} />
              <Route path="/simulator" element={<FailureSimulatorPage />} />
              <Route path="/reliability" element={<ReliabilityDocsPage />} />
              <Route path="/versions" element={<VersionExplorerPage />} />
              <Route path="/presentation" element={<PresentationStudioPage />} />
              <Route path="/export" element={<ExportStudioPage />} />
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
