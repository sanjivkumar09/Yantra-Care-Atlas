import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command, CornerDownLeft, Moon, Presentation, Search, Sun, X } from 'lucide-react';
import { atlasSnapshot } from '../data/snapshotLoader';
import { searchAtlas, type GlobalSearchResult } from '../lib/search';
import { useAtlasStore } from '../stores/useAtlasStore';

const QUICK_COMMANDS = [
  { id: 'cmd-arch', title: 'Go to System Map', subtitle: 'Interactive ecosystem architecture canvas', route: '/architecture' },
  { id: 'cmd-wf', title: 'Go to Business Flows', subtitle: 'Animated end-to-end operational workflows', route: '/workflows' },
  { id: 'cmd-api', title: 'Go to Technical Reference · APIs', subtitle: 'Verified REST endpoints & service callers', route: '/reference?tab=api' },
  { id: 'cmd-db', title: 'Go to Technical Reference · Database', subtitle: 'Interactive schema & entity relationships', route: '/reference?tab=database' },
  { id: 'cmd-sim', title: 'Go to Infrastructure · Failure Simulator', subtitle: 'Client-side resilience & outage modeling', route: '/infrastructure?tab=simulator' },
  { id: 'cmd-pres', title: 'Launch Presentation Walkthrough', subtitle: 'Guided stakeholder scenes', route: '/presentation' },
  { id: 'cmd-exp', title: 'Open Export Studio', subtitle: 'SVG, PNG, JSON, Markdown, PDF & HTML', route: '/presentation?tab=export' },
];

export function CommandPalette() {
  const navigate = useNavigate();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    theme,
    toggleTheme,
    recentSearches,
    addRecentSearch,
    selectNode,
  } = useAtlasStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return searchAtlas(atlasSnapshot, query, 5);
  }, [query]);

  const grouped = useMemo(() => {
    const map = new Map<string, GlobalSearchResult[]>();
    for (const r of searchResults) {
      const list = map.get(r.group) || [];
      list.push(r);
      map.set(r.group, list);
    }
    return [...map.entries()];
  }, [searchResults]);

  const flatItems = useMemo(() => {
    if (query.trim()) return searchResults;
    return QUICK_COMMANDS.map((c) => ({
      id: c.id,
      group: 'Components' as const,
      title: c.title,
      subtitle: c.subtitle,
      route: c.route,
      score: 100,
    }));
  }, [query, searchResults]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, commandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  const executeItem = (item: GlobalSearchResult) => {
    if (query.trim()) addRecentSearch(query.trim());
    if (item.nodeId) selectNode(item.nodeId);
    setCommandPaletteOpen(false);
    setQuery('');
    navigate(item.route);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(flatItems.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && flatItems[activeIndex]) {
      e.preventDefault();
      executeItem(flatItems[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4 no-print"
      onClick={() => setCommandPaletteOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Global Search and Command Palette"
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search components, APIs, database tables, workflows, events, or commands..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            data-testid="command-palette-input"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {!query.trim() && (
            <>
              <div className="flex items-center justify-between px-2 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Quick Actions & Navigation
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setCommandPaletteOpen(false);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px] hover:border-[var(--yc-blue)]"
                  >
                    {theme === 'dark' ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                    Switch Theme
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandPaletteOpen(false);
                      navigate('/presentation');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px] hover:border-[#F97316]"
                  >
                    <Presentation className="w-3 h-3" />
                    Present
                  </button>
                </div>
              </div>
              <div className="space-y-0.5">
                {flatItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => executeItem(item)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      idx === activeIndex ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-panel)]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">{item.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{item.subtitle}</div>
                    </div>
                    <CornerDownLeft className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>
                ))}
              </div>
              {recentSearches.length > 0 && (
                <div className="px-2 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                    Recent Searches
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setQuery(r)}
                        className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px] hover:border-[var(--yc-blue)]"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {query.trim() && grouped.length === 0 && (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching components, APIs, tables, workflows, or events for "{query}".
            </div>
          )}

          {query.trim() &&
            grouped.map(([groupName, items]) => (
              <div key={groupName}>
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {groupName}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const globalIdx = flatItems.findIndex((f) => f.id === item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => executeItem(item)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors ${
                          globalIdx === activeIndex ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-panel)]'
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">{item.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{item.subtitle}</div>
                        </div>
                        <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">{item.route}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>

        <div className="px-3.5 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <Command className="w-3 h-3" /> Arrow keys to navigate · Enter to jump · Esc to close
          </span>
          <span className="font-mono">
            {atlasSnapshot.nodes.length} nodes · {atlasSnapshot.endpoints.length} APIs · {atlasSnapshot.tables.length} tables
          </span>
        </div>
      </div>
    </div>
  );
}
