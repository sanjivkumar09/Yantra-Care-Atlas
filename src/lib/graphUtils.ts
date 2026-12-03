import type { ArchitectureEdge, ArchitectureNode } from '../types/architecture';

export function computeUpstreamDownstream(
  rootId: string | null,
  edges: ArchitectureEdge[]
): { upstream: Set<string>; downstream: Set<string>; connectedEdges: Set<string> } {
  const upstream = new Set<string>();
  const downstream = new Set<string>();
  const connectedEdges = new Set<string>();

  if (!rootId) return { upstream, downstream, connectedEdges };

  // BFS downstream (outgoing)
  const qDown: string[] = [rootId];
  const visitedDown = new Set<string>([rootId]);
  while (qDown.length > 0) {
    const cur = qDown.shift()!;
    for (const e of edges) {
      if (e.source === cur) {
        connectedEdges.add(e.id);
        if (!visitedDown.has(e.target)) {
          visitedDown.add(e.target);
          downstream.add(e.target);
          qDown.push(e.target);
        }
      }
    }
  }

  // BFS upstream (incoming)
  const qUp: string[] = [rootId];
  const visitedUp = new Set<string>([rootId]);
  while (qUp.length > 0) {
    const cur = qUp.shift()!;
    for (const e of edges) {
      if (e.target === cur) {
        connectedEdges.add(e.id);
        if (!visitedUp.has(e.source)) {
          visitedUp.add(e.source);
          upstream.add(e.source);
          qUp.push(e.source);
        }
      }
    }
  }

  return { upstream, downstream, connectedEdges };
}

export function resolveEffectiveZoomTier(
  mode: 'auto' | 1 | 2 | 3,
  viewportZoom: number
): 1 | 2 | 3 {
  if (mode !== 'auto') return mode;
  if (viewportZoom < 0.62) return 1;
  if (viewportZoom < 1.05) return 2;
  return 3;
}

export function filterArchitectureGraph(params: {
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  activeLayers: string[];
  activeCategories: string[];
  activeConfidences: string[];
  activeStatuses: string[];
  effectiveZoomTier: 1 | 2 | 3;
  collapsedGroupIds: string[];
  focusNodeId: string | null;
  focusMode: boolean;
}) {
  const {
    nodes,
    edges,
    activeLayers,
    activeCategories,
    activeConfidences,
    activeStatuses,
    effectiveZoomTier,
    collapsedGroupIds,
    focusNodeId,
    focusMode,
  } = params;

  const collapsedSet = new Set(collapsedGroupIds);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // Determine which nodes are visible based on filters, semantic zoom, and collapsed parents
  const visibleNodes = nodes.filter((n) => {
    if (n.zoomLevel > effectiveZoomTier) return false;
    if (!activeLayers.includes(n.layer)) return false;
    if (!activeCategories.includes(n.category)) return false;
    if (!activeConfidences.includes(n.evidenceConfidence)) return false;
    if (!activeStatuses.includes(n.status)) return false;

    // Check ancestor collapse
    let curParent = n.parentId;
    while (curParent) {
      if (collapsedSet.has(curParent)) return false;
      curParent = nodeById.get(curParent)?.parentId;
    }
    return true;
  });

  const visibleIdSet = new Set(visibleNodes.map((n) => n.id));

  // Helper to roll up hidden/collapsed child node to nearest visible ancestor
  const resolveVisibleEndpoint = (id: string): string | null => {
    let cur: string | undefined = id;
    while (cur) {
      if (visibleIdSet.has(cur)) return cur;
      cur = nodeById.get(cur)?.parentId;
    }
    return null;
  };

  const rolledEdges: ArchitectureEdge[] = [];
  const seenPairs = new Set<string>();

  for (const edge of edges) {
    const src = resolveVisibleEndpoint(edge.source);
    const tgt = resolveVisibleEndpoint(edge.target);
    if (!src || !tgt || src === tgt) continue;
    const key = `${src}->${tgt}:${edge.relationshipType}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    rolledEdges.push({
      ...edge,
      source: src,
      target: tgt,
    });
  }

  if (focusMode && focusNodeId && visibleIdSet.has(focusNodeId)) {
    const { upstream, downstream, connectedEdges } = computeUpstreamDownstream(focusNodeId, rolledEdges);
    const focusedIds = new Set<string>([focusNodeId, ...upstream, ...downstream]);
    return {
      nodes: visibleNodes.filter((n) => focusedIds.has(n.id)),
      edges: rolledEdges.filter((e) => connectedEdges.has(e.id)),
    };
  }

  return {
    nodes: visibleNodes,
    edges: rolledEdges,
  };
}
