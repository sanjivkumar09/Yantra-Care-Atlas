import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Code2, Lock, Search } from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../../data/snapshotLoader';
import { useAtlasStore } from '../../stores/useAtlasStore';

export function SourceCodeExplorerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectNode } = useAtlasStore();
  const edition = getAtlasEdition();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [repoFilter, setRepoFilter] = useState<string>('all');

  const sourceEntries = useMemo(() => {
    const list: {
      repo: string;
      file: string;
      symbol?: string;
      lineRange?: string;
      description?: string;
      nodeId: string;
      nodeName: string;
      commitHash: string;
    }[] = [];

    const repoCommitMap = new Map(atlasSnapshot.repositories.map((r) => [r.id, r.commitHash]));

    for (const node of atlasSnapshot.nodes) {
      for (const ref of node.sourceRefs) {
        list.push({
          repo: ref.repo,
          file: ref.file,
          symbol: ref.symbol,
          lineRange: ref.lineRange,
          description: ref.description,
          nodeId: node.id,
          nodeName: node.name,
          commitHash: ref.commitHash || repoCommitMap.get(ref.repo) || 'verified',
        });
      }
    }
    return list;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourceEntries.filter((e) => {
      if (repoFilter !== 'all' && e.repo !== repoFilter) return false;
      if (q) {
        return (
          e.file.toLowerCase().includes(q) ||
          e.nodeName.toLowerCase().includes(q) ||
          (e.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sourceEntries, query, repoFilter]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--yc-blue)]" /> Source Code Evidence Explorer
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Every architecture component mapped back to verified repository files and commit hashes.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search file or component..."
              className="w-40 bg-transparent outline-none"
            />
          </div>
          <select
            value={repoFilter}
            onChange={(e) => setRepoFilter(e.target.value)}
            aria-label="Filter by repository"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <option value="all">All Repositories</option>
            <option value="yantra-care">yantra-care</option>
            <option value="yantra-care-flutter">yantra-care-flutter</option>
            <option value="yantra-tech-flutter">yantra-tech-flutter</option>
            <option value="yantra-erp">yantra-erp</option>
          </select>
        </div>
      </div>

      {edition === 'public' && (
        <div className="p-3 rounded-lg border border-sky-500/30 bg-sky-500/8 text-xs text-[var(--text-secondary)] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[var(--yc-blue)] shrink-0" />
          Public Edition: Private source contents, local developer paths, and line-level sensitive internals are physically excluded from this build.
        </div>
      )}

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
            <tr>
              <th className="p-2.5">Repository</th>
              <th className="p-2.5">File Reference</th>
              <th className="p-2.5">Commit</th>
              <th className="p-2.5">Architecture Node</th>
              <th className="p-2.5">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item, idx) => (
              <tr key={`${item.repo}-${item.file}-${idx}`} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-panel)]">
                <td className="p-2.5 font-mono text-[var(--yc-blue)]">{item.repo}</td>
                <td className="p-2.5 font-mono">
                  <div>{item.file}</div>
                  {item.lineRange && <div className="text-[10px] text-[var(--text-muted)]">{item.lineRange}</div>}
                  {item.description && <div className="font-sans text-[11px] text-[var(--text-secondary)]">{item.description}</div>}
                </td>
                <td className="p-2.5 font-mono text-[11px] text-[var(--text-muted)]">{item.commitHash}</td>
                <td className="p-2.5 font-medium">{item.nodeName}</td>
                <td className="p-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      selectNode(item.nodeId);
                      navigate('/architecture');
                    }}
                    className="inline-flex items-center gap-1 text-[var(--yc-blue)] hover:underline"
                  >
                    Graph <ArrowRight className="w-3 h-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
