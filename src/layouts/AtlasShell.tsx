import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AppWindow,
  BookOpen,
  Code2,
  Compass,
  Database,
  Download,
  FileCode2,
  Flame,
  GitBranch,
  GitCompare,
  Github,
  Info,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Radio,
  Rocket,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../data/snapshotLoader';
import { useAtlasStore } from '../stores/useAtlasStore';
import { CommandPalette } from '../components/CommandPalette';
import { RightInspector } from '../components/RightInspector';

interface NavSection {
  title: string;
  items: { label: string; to: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Explore',
    items: [
      { label: 'Ecosystem Overview', to: '/overview', icon: Compass },
      { label: 'Architecture Explorer', to: '/architecture', icon: Network },
      { label: 'Application Explorer', to: '/applications', icon: AppWindow },
      { label: 'Business Flow Explorer', to: '/workflows', icon: GitBranch },
    ],
  },
  {
    title: 'Technical Documentation',
    items: [
      { label: 'API Explorer', to: '/api', icon: Server },
      { label: 'Database Explorer', to: '/database', icon: Database },
      { label: 'Event Explorer', to: '/events', icon: Radio },
      { label: 'Source Code Explorer', to: '/source', icon: Code2 },
      { label: 'Security Architecture', to: '/security', icon: ShieldCheck },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Infrastructure Explorer', to: '/infrastructure', icon: FileCode2 },
      { label: 'Deployment Pipeline', to: '/deployment', icon: Rocket },
      { label: 'Failure Simulator', to: '/simulator', icon: Flame },
      { label: 'Reliability Docs', to: '/reliability', icon: Activity },
    ],
  },
  {
    title: 'Tools',
    items: [
      { label: 'Version Explorer', to: '/versions', icon: GitCompare },
      { label: 'Presentation Studio', to: '/presentation', icon: Presentation },
      { label: 'Export Studio', to: '/export', icon: Download },
      { label: 'Settings', to: '/settings', icon: Settings },
      { label: 'About Atlas', to: '/about', icon: Info },
    ],
  },
];

export function AtlasShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    setCommandPaletteOpen,
  } = useAtlasStore();

  const edition = getAtlasEdition();
  const logoSrc = `${import.meta.env.BASE_URL}branding/yc-icon.png`;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top Navigation */}
      <header className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 flex items-center justify-between gap-2 z-30 no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Toggle mobile navigation"
            className="md:hidden p-1.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:inline-flex p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="flex items-center gap-2 text-left min-w-0"
          >
            <img
              src={logoSrc}
              alt="Yantra Care official icon"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display font-bold text-sm tracking-tight text-[var(--text-primary)] truncate">
                Yantra Care <span className="text-[#0EA5E9]">Atlas</span>
              </span>
              <span
                className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                  edition === 'local'
                    ? 'bg-orange-500/12 text-orange-400 border-orange-500/30'
                    : 'bg-sky-500/12 text-sky-400 border-sky-500/30'
                }`}
              >
                {edition === 'local' ? 'LOCAL DEV' : 'PUBLIC SNAPSHOT'}
              </span>
            </div>
          </button>

          <div className="hidden xl:flex items-center gap-1.5 pl-3 ml-2 border-l border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{atlasSnapshot.repositories.length} repos</span>
            <span>·</span>
            <span>{atlasSnapshot.nodes.length} nodes</span>
            <span>·</span>
            <span>{atlasSnapshot.endpoints.length} APIs</span>
            <span>·</span>
            <span>{atlasSnapshot.tables.length} tables</span>
          </div>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            data-testid="global-search-trigger"
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Search &amp; Commands</span>
            <kbd className="hidden md:inline-block px-1 py-0 text-[10px] font-mono rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            data-testid="theme-toggle"
            className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/presentation')}
            title="Presentation Studio"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#F97316] text-xs font-medium text-[var(--text-primary)]"
          >
            <Presentation className="w-3.5 h-3.5 text-[#F97316]" />
            <span className="hidden lg:inline">Present</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/export')}
            title="Export Studio"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[#0EA5E9] text-xs font-medium text-[var(--text-primary)]"
          >
            <Download className="w-3.5 h-3.5 text-[#0EA5E9]" />
            <span className="hidden lg:inline">Export</span>
          </button>

          <a
            href="https://github.com/sanjivkumar09/Yantra-Care-Atlas"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository"
            className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]"
          >
            <Github className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Main Workspace Row */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Primary navigation"
          className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 overflow-y-auto no-print ${
            sidebarCollapsed ? 'w-14' : 'w-56'
          }`}
        >
          <nav className="p-2 space-y-4">
            {NAV_SECTIONS.map((sec) => (
              <div key={sec.title}>
                {!sidebarCollapsed && (
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {sec.title}
                  </div>
                )}
                <div className="space-y-0.5">
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-[#0EA5E9]/12 text-[#0EA5E9] border border-[#0EA5E9]/25'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)] border border-transparent'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Drawer Nav */}
        {mobileNavOpen && (
          <div
            className="md:hidden fixed inset-0 top-12 z-40 bg-black/50 no-print"
            onClick={() => setMobileNavOpen(false)}
          >
            <nav
              className="w-64 h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-3 space-y-4 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {NAV_SECTIONS.map((sec) => (
                <div key={sec.title}>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {sec.title}
                  </div>
                  <div className="space-y-0.5">
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileNavOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium ${
                              isActive
                                ? 'bg-[#0EA5E9]/12 text-[#0EA5E9]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-app)]">
          {children}
        </main>

        {/* Right Inspector */}
        <RightInspector />
      </div>

      <CommandPalette />
    </div>
  );
}
