import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AppWindow,
  BookOpen,
  Compass,
  ExternalLink,
  GitBranch,
  GitCompare,
  Github,
  Info,
  Menu,
  Moon,
  MoreHorizontal,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Search,
  Server,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { getAtlasEdition } from '../data/snapshotLoader';
import { useAtlasStore } from '../stores/useAtlasStore';
import { CommandPalette } from '../components/CommandPalette';
import { RightInspector } from '../components/RightInspector';

interface PrimaryNavItem {
  label: string;
  to: string;
  matchPrefixes: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: PrimaryNavItem[] = [
  {
    label: 'System Map',
    to: '/architecture',
    matchPrefixes: ['/architecture', '/overview', '/applications'],
    icon: Network,
  },
  {
    label: 'Business Flows',
    to: '/workflows',
    matchPrefixes: ['/workflows'],
    icon: GitBranch,
  },
  {
    label: 'Technical Reference',
    to: '/reference',
    matchPrefixes: ['/reference', '/api', '/database', '/events', '/source', '/security'],
    icon: BookOpen,
  },
  {
    label: 'Infrastructure',
    to: '/infrastructure',
    matchPrefixes: ['/infrastructure', '/deployment', '/simulator', '/reliability'],
    icon: Server,
  },
  {
    label: 'Presentation',
    to: '/presentation',
    matchPrefixes: ['/presentation', '/export'],
    icon: Presentation,
  },
];

export function AtlasShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const utilityRef = useRef<HTMLDivElement>(null);
  const [utilityOpen, setUtilityOpen] = useState(false);

  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    setCommandPaletteOpen,
    clearSelection,
  } = useAtlasStore();

  const edition = getAtlasEdition();
  const logoSrc = `${import.meta.env.BASE_URL}branding/yc-icon.png`;

  useEffect(() => {
    clearSelection();
  }, [location.pathname, clearSelection]);

  useEffect(() => {
    if (!utilityOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (utilityRef.current && !utilityRef.current.contains(e.target as Node)) {
        setUtilityOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [utilityOpen]);

  const isNavActive = (item: PrimaryNavItem) =>
    item.matchPrefixes.some((p) => location.pathname === p || location.pathname.startsWith(`${p}/`));

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Compact Top Bar */}
      <header className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 flex items-center justify-between gap-2 z-30 no-print">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Toggle navigation menu"
            data-testid="mobile-menu-toggle"
            className="md:hidden p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:inline-flex p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/architecture')}
            className="flex items-center gap-2 text-left min-w-0"
          >
            <img
              src={logoSrc}
              alt="Yantra Care"
              className="w-6 h-6 object-contain shrink-0"
            />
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
              {edition === 'local' ? 'LOCAL' : 'PUBLIC'}
            </span>
          </button>
        </div>

        {/* Right: Quick Search + Theme + Utility Menu */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            data-testid="global-search-trigger"
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quick Jump</span>
            <kbd className="hidden md:inline-block px-1 py-0 text-[10px] font-mono rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            data-testid="theme-toggle"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <div ref={utilityRef} className="relative">
            <button
              type="button"
              onClick={() => setUtilityOpen((v) => !v)}
              aria-label="More views and settings"
              data-testid="utility-menu-btn"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {utilityOpen && (
              <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-xl p-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/overview');
                    setUtilityOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <Compass className="w-3.5 h-3.5 text-[#0EA5E9]" />
                  Ecosystem Summary
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/applications');
                    setUtilityOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <AppWindow className="w-3.5 h-3.5 text-[#0EA5E9]" />
                  Application Catalog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/versions');
                    setUtilityOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <GitCompare className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  Version History
                </button>
                <div className="my-1 border-t border-[var(--border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    navigate('/settings');
                    setUtilityOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/about');
                    setUtilityOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  About Atlas
                </button>
                <a
                  href="https://github.com/sanjivkumar09/Yantra-Care-Atlas"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setUtilityOpen(false)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Github className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    GitHub Repository
                  </span>
                  <ExternalLink className="w-3 h-3 text-[var(--text-muted)]" />
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Row */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Clean 5-Workspace Desktop Sidebar */}
        <aside
          aria-label="Primary navigation"
          className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 no-print ${
            sidebarCollapsed ? 'w-14' : 'w-48'
          }`}
          data-testid="primary-sidebar"
        >
          <nav className="p-2 space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0EA5E9]/12 text-[#0EA5E9] border border-[#0EA5E9]/25'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer Nav */}
        {mobileNavOpen && (
          <div
            className="md:hidden fixed inset-0 top-12 z-40 bg-black/50 no-print"
            onClick={() => setMobileNavOpen(false)}
          >
            <nav
              className="w-60 h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-2.5 space-y-1 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium ${
                      active
                        ? 'bg-[#0EA5E9]/12 text-[#0EA5E9]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}

        {/* Active Workspace Canvas */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-app)]">
          {children}
        </main>

        <RightInspector />
      </div>

      <CommandPalette />
    </div>
  );
}
