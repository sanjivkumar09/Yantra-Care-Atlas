import type { AtlasSnapshot } from '../types/architecture';

export type SearchResultGroup =
  | 'Components'
  | 'APIs'
  | 'Database Tables'
  | 'Workflows'
  | 'Events'
  | 'Source Files';

export interface GlobalSearchResult {
  id: string;
  group: SearchResultGroup;
  title: string;
  subtitle: string;
  route: string;
  nodeId?: string;
  score: number;
}

export function fuzzyScore(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  const t = target.toLowerCase();
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.includes(q)) return 75;

  // Ordered subsequence fuzzy match
  let qi = 0;
  let consecutive = 0;
  let bestConsecutive = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
      consecutive++;
      if (consecutive > bestConsecutive) bestConsecutive = consecutive;
    } else {
      consecutive = 0;
    }
  }
  if (qi === q.length) {
    return 40 + Math.min(30, bestConsecutive * 5);
  }
  return 0;
}

export function searchAtlas(snapshot: AtlasSnapshot, query: string, limitPerGroup = 6): GlobalSearchResult[] {
  const q = query.trim();
  if (!q) return [];
  const results: GlobalSearchResult[] = [];

  // 1. Components / Nodes
  const nodeMatches: GlobalSearchResult[] = [];
  for (const n of snapshot.nodes) {
    const score = Math.max(
      fuzzyScore(q, n.name),
      fuzzyScore(q, n.id) * 0.9,
      fuzzyScore(q, n.shortDescription) * 0.8
    );
    if (score > 0) {
      nodeMatches.push({
        id: `node-${n.id}`,
        group: 'Components',
        title: n.name,
        subtitle: `${n.layer.toUpperCase()} · ${n.shortDescription}`,
        route: '/architecture',
        nodeId: n.id,
        score,
      });
    }
  }
  results.push(...nodeMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  // 2. APIs
  const apiMatches: GlobalSearchResult[] = [];
  for (const ep of snapshot.endpoints) {
    const label = `${ep.method} ${ep.path}`;
    const score = Math.max(fuzzyScore(q, label), fuzzyScore(q, ep.controller) * 0.85, fuzzyScore(q, ep.module) * 0.8);
    if (score > 0) {
      apiMatches.push({
        id: `api-${ep.id}`,
        group: 'APIs',
        title: label,
        subtitle: `${ep.app} · ${ep.controller}`,
        route: `/api?q=${encodeURIComponent(ep.path)}`,
        nodeId: ep.relatedNodeId,
        score,
      });
    }
  }
  results.push(...apiMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  // 3. Database Tables
  const tblMatches: GlobalSearchResult[] = [];
  for (const tbl of snapshot.tables) {
    const score = Math.max(fuzzyScore(q, tbl.name), fuzzyScore(q, tbl.domain) * 0.75);
    if (score > 0) {
      tblMatches.push({
        id: `tbl-${tbl.id}`,
        group: 'Database Tables',
        title: tbl.name,
        subtitle: `${tbl.sourceSystem} · ${tbl.columns.length} cols`,
        route: `/database?table=${encodeURIComponent(tbl.name)}`,
        score,
      });
    }
  }
  results.push(...tblMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  // 4. Workflows
  const wfMatches: GlobalSearchResult[] = [];
  for (const wf of snapshot.workflows) {
    const score = Math.max(fuzzyScore(q, wf.title), fuzzyScore(q, wf.summary) * 0.8);
    if (score > 0) {
      wfMatches.push({
        id: `wf-${wf.id}`,
        group: 'Workflows',
        title: wf.title,
        subtitle: `${wf.steps.length} steps · ${wf.category}`,
        route: `/workflows?id=${encodeURIComponent(wf.id)}`,
        score,
      });
    }
  }
  results.push(...wfMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  // 5. Real-time Events
  const evMatches: GlobalSearchResult[] = [];
  for (const ev of snapshot.events) {
    const score = Math.max(fuzzyScore(q, ev.name), fuzzyScore(q, ev.channelType) * 0.8);
    if (score > 0) {
      evMatches.push({
        id: `ev-${ev.id}`,
        group: 'Events',
        title: ev.name,
        subtitle: `${ev.channelType} · ${ev.publisher} -> ${ev.subscriber}`,
        route: `/events?q=${encodeURIComponent(ev.name)}`,
        score,
      });
    }
  }
  results.push(...evMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  // 6. Source Refs
  const srcSeen = new Set<string>();
  const srcMatches: GlobalSearchResult[] = [];
  for (const n of snapshot.nodes) {
    for (const ref of n.sourceRefs) {
      const key = `${ref.repo}:${ref.file}`;
      if (srcSeen.has(key)) continue;
      const score = fuzzyScore(q, ref.file);
      if (score > 0) {
        srcSeen.add(key);
        srcMatches.push({
          id: `src-${key}`,
          group: 'Source Files',
          title: ref.file,
          subtitle: `${ref.repo} · ${n.name}`,
          route: `/source?q=${encodeURIComponent(ref.file)}`,
          nodeId: n.id,
          score,
        });
      }
    }
  }
  results.push(...srcMatches.sort((a, b) => b.score - a.score).slice(0, limitPerGroup));

  return results;
}
