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
    item.matchPrefixes.some(
      (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
    );

  // Fullscreen distraction-free presentation canvas omits nav chrome when requested via query
  const isPresentMode =
    location.pathname.startsWith('/presentation') &&
    new URLSearchParams(location.search).get('mode') === 'fullscreen';

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Compact Enterprise Top Header with Integrated Workspace Navigation */}
      {!isPresentMode && (
        <header className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 flex items-center justify-between gap-4 z-30 no-print">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(!mobileNavOpen)}
                aria-label="Toggle navigation menu"
                data-testid="mobile-menu-toggle"
                className="lg:hidden p-1.5 rounded-md border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
              >
                {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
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
                <span className="font-semibold text-[14px] tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                  Yantra Care Atlas
                </span>
                <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-panel)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                  {edition === 'local' ? 'Local Edition' : 'Public Snapshot'}
                </span>
              </button>
            </div>

            {/* Clean Top-Level Horizontal Workspace Tabs (desktop lg+) */}
            <nav
              aria-label="Primary workspaces"
              data-testid="primary-nav"
              className="hidden lg:flex items-center gap-1 h-12"
            >
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`relative h-full inline-flex items-center gap-1.5 px-3 text-[13px] transition-colors whitespace-nowrap ${
                      active
                        ? 'font-semibold text-[var(--yc-brand)]'
                        : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[var(--yc-brand)]"
                      />
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              data-testid="global-search-trigger"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-hover)] text-[12px] text-[var(--text-secondary)] transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline-block px-1.5 py-0 text-[10px] font-mono rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              data-testid="theme-toggle"
              className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div ref={utilityRef} className="relative">
              <button
                type="button"
                onClick={() => setUtilityOpen((v) => !v)}
                aria-label="Workspace utilities and settings"
                data-testid="utility-menu-btn"
                className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {utilityOpen && (
                <div className="absolute right-0 top-10 z-50 w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] p-1.5 text-[12.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/overview');
                      setUtilityOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                  >
                    <Compass className="w-3.5 h-3.5 text-[var(--yc-blue)]" />
                    Ecosystem Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/applications');
                      setUtilityOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                  >
                    <AppWindow className="w-3.5 h-3.5 text-[var(--yc-blue)]" />
                    Application Catalog
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/versions');
                      setUtilityOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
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
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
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
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                  >
                    <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    About Atlas
                  </button>
                  <a
                    href="https://github.com/sanjivkumar09/Yantra-Care-Atlas"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setUtilityOpen(false)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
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
      )}

      {/* Mobile & Tablet Drawer Navigation */}
      {mobileNavOpen && (
        <div
          className="lg:hidden fixed inset-0 top-12 z-40 bg-black/40 no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <nav
            aria-label="Mobile workspace navigation"
            className="w-64 h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-2.5 space-y-1 overflow-y-auto shadow-[var(--shadow-lg)]"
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
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-[13px] font-medium ${
                    active
                      ? 'bg-[var(--yc-blue-soft)] text-[var(--yc-brand)] font-semibold'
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

      {/* Full-Width Workspace Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-app)]">
          {children}
        </main>
        <RightInspector />
      </div>

      <CommandPalette />
    </div>
  );
}
