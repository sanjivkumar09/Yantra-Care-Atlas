import type {
  ArchitectureEdge,
  ArchitectureLayer,
  ArchitectureNode,
  ComponentCategory,
} from '../types/architecture';

export interface AggregatedArchitectureEdge extends ArchitectureEdge {
  aggregatedCount?: number;
  underlyingEdges?: ArchitectureEdge[];
  businessLabel?: string;
  technicalLabel?: string;
  routeOffset?: number;
  labelOffsetY?: number;
  hideCanvasLabel?: boolean;
}

const BUSINESS_EDGE_LABELS: Record<string, string> = {
  'app-customer-flutter->group-infra': 'Customer traffic',
  'app-customer-flutter->api-core': 'Bookings & pay',
  'app-web-portal->group-infra': 'Web & SEO',
  'app-tech-flutter->group-infra': 'Field traffic',
  'app-tech-flutter->api-core': 'Job settlements',
  'app-tech-flutter->mod-tech-store': 'Technician-only access',
  'mod-tech-store->api-core': 'Store orders',
  'app-admin-panel->api-core': 'Dispatch & billing',
  'app-tems->api-core': 'KYC & governance',
  'group-infra->api-core': 'Routed traffic',
  'group-infra->worker-core': 'Process runtime',
  'app-yantra-erp->api-core': 'Inventory sync',
  'api-core->db-mysql-primary': 'Data persistence',
  'api-core->infra-redis': 'Sessions & cache',
  'api-core->group-external': 'Payments, AI & SMS',
  'worker-core->db-mysql-primary': 'Scheduled jobs',
  'worker-core->infra-redis': 'Locks & heartbeats',
};

function deriveBusinessLabel(src: string, tgt: string, relType: string): string {
  const key = `${src}->${tgt}`;
  if (Object.prototype.hasOwnProperty.call(BUSINESS_EDGE_LABELS, key)) {
    return BUSINESS_EDGE_LABELS[key];
  }
  switch (relType) {
    case 'payment_verification':
      return 'Payment verification';
    case 'erp_sync':
      return 'Inventory synchronization';
    case 'websocket':
      return 'Live updates';
    case 'redis_op':
      return 'Session & cache state';
    case 'db_read':
    case 'db_write':
      return 'Data persistence';
    case 'background_job':
      return 'Scheduled processing';
    case 'auth':
      return 'Identity verification';
    case 'notification':
      return 'Customer & tech alerts';
    case 'deployment':
      return 'Process runtime';
    default:
      return 'Service integration';
  }
}

export const OVERVIEW_GROUP_MEMBERS: Record<string, string[]> = {
  'group-infra': ['infra-cloudflare', 'infra-vercel', 'infra-nginx', 'infra-pm2'],
  'group-external': [
    'ext-razorpay',
    'ext-firebase',
    'ext-google-oauth',
    'ext-llm-providers',
    'ext-sms-gateway',
  ],
};

export function createSyntheticOverviewGroups(
  allNodes: ArchitectureNode[]
): Record<string, ArchitectureNode> {
  const byId = new Map(allNodes.map((n) => [n.id, n]));

  const buildGroup = (
    id: string,
    name: string,
    shortDescription: string,
    layer: ArchitectureLayer,
    category: ComponentCategory,
    responsibility: string
  ): ArchitectureNode => {
    const members = (OVERVIEW_GROUP_MEMBERS[id] || [])
      .map((mid) => byId.get(mid))
      .filter((n): n is ArchitectureNode => Boolean(n));

    return {
      id,
      name,
      app: 'yantra-atlas',
      shortDescription,
      detailedDescription: shortDescription,
      layer,
      category,
      sourceRepo: 'docs',
      zoomLevel: 1,
      isGroup: true,
      responsibilities: members.map((m) => `${m.name}: ${m.shortDescription}`),
      inputs: [],
      outputs: [],
      dependencies: [],
      dependents: [],
      relatedEndpoints: [],
      relatedEntities: [],
      relatedEvents: [],
      securityConsiderations: [],
      failureScenarios: [],
      status: 'verified_implemented',
      evidenceConfidence: 'high',
      sourceRefs: [],
      lastVerifiedDate: '2026-03-31',
      visibility: 'public',
      tags: ['overview-group', responsibility],
    };
  };

  return {
    'group-infra': buildGroup(
      'group-infra',
      'Edge & Hosting',
      'Cloudflare, Vercel, Nginx & PM2',
      'infra',
      'infrastructure',
      'edge-hosting'
    ),
    'group-external': buildGroup(
      'group-external',
      'External Services',
      'Razorpay, Firebase, OAuth, LLMs & SMS',
      'external',
      'external_service',
      'third-party'
    ),
  };
}

export function computeUpstreamDownstream(
  rootId: string | null,
  edges: ArchitectureEdge[]
): { upstream: Set<string>; downstream: Set<string>; connectedEdges: Set<string> } {
  const upstream = new Set<string>();
  const downstream = new Set<string>();
  const connectedEdges = new Set<string>();

  if (!rootId) return { upstream, downstream, connectedEdges };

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
  mode: 'auto' | 1 | 2 | 3 | 4,
  viewportZoom: number
): 1 | 2 | 3 | 4 {
  if (mode !== 'auto') return mode;
  if (viewportZoom < 0.62) return 1;
  if (viewportZoom < 1.05) return 2;
  if (viewportZoom < 1.35) return 3;
  return 4;
}

const OVERVIEW_MAJOR_IDS = new Set([
  'app-customer-flutter',
  'app-web-portal',
  'app-tech-flutter',
  'mod-tech-store',
  'app-admin-panel',
  'app-tems',
  'app-yantra-erp',
  'api-core',
  'worker-core',
  'db-mysql-primary',
  'infra-redis',
]);

export function filterArchitectureGraph(params: {
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  activeLayers: string[];
  activeCategories: string[];
  activeConfidences: string[];
  activeStatuses: string[];
  effectiveZoomTier: 1 | 2 | 3 | 4;
  collapsedGroupIds: string[];
  focusNodeId: string | null;
  focusMode: boolean;
  overviewContextMode?: boolean;
  activeSubsystemId?: string | null;
}): {
  nodes: ArchitectureNode[];
  edges: AggregatedArchitectureEdge[];
} {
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
    overviewContextMode = false,
    activeSubsystemId = null,
  } = params;

  const collapsedSet = new Set(collapsedGroupIds);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const syntheticGroups = createSyntheticOverviewGroups(nodes);

  const passesFilters = (n: ArchitectureNode) =>
    activeLayers.includes(n.layer) &&
    activeCategories.includes(n.category) &&
    activeConfidences.includes(n.evidenceConfidence) &&
    activeStatuses.includes(n.status);

  let visibleNodes: ArchitectureNode[] = [];
  const memberToGroup = new Map<string, string>();

  if (activeSubsystemId) {
    // Drill-down view: show members of subsystem (or synthetic group) + direct 1-hop external peers
    const groupMembers = OVERVIEW_GROUP_MEMBERS[activeSubsystemId];
    const focusSet = new Set<string>();

    if (groupMembers) {
      for (const mid of groupMembers) focusSet.add(mid);
    } else {
      focusSet.add(activeSubsystemId);
      // Include all descendants of activeSubsystemId
      let added = true;
      while (added) {
        added = false;
        for (const n of nodes) {
          if (n.parentId && focusSet.has(n.parentId) && !focusSet.has(n.id)) {
            focusSet.add(n.id);
            added = true;
          }
        }
      }
    }

    // Add 1-hop direct external peers (mapped to their top-level L1 container unless already inside focusSet)
    const resolvePeer = (id: string): string => {
      if (focusSet.has(id)) return id;
      let cur = nodeById.get(id);
      while (cur?.parentId && cur.zoomLevel > 1) {
        if (focusSet.has(cur.parentId)) return cur.id;
        cur = nodeById.get(cur.parentId);
      }
      return cur?.id ?? id;
    };

    const peerSet = new Set<string>();
    for (const e of edges) {
      if (focusSet.has(e.source) && !focusSet.has(e.target)) {
        peerSet.add(resolvePeer(e.target));
      }
      if (focusSet.has(e.target) && !focusSet.has(e.source)) {
        peerSet.add(resolvePeer(e.source));
      }
    }

    visibleNodes = nodes.filter(
      (n) => (focusSet.has(n.id) || peerSet.has(n.id)) && passesFilters(n)
    );
  } else if (overviewContextMode) {
    // Composed high-level ecosystem overview: clean 12-13 nodes with Edge & External grouped
    const useInfraGroup = collapsedSet.has('group-infra') || !collapsedSet.has('__expand_group-infra');
    const useExtGroup = collapsedSet.has('group-external') || !collapsedSet.has('__expand_group-external');

    if (useInfraGroup) {
      for (const id of OVERVIEW_GROUP_MEMBERS['group-infra']) memberToGroup.set(id, 'group-infra');
    }
    if (useExtGroup) {
      for (const id of OVERVIEW_GROUP_MEMBERS['group-external']) memberToGroup.set(id, 'group-external');
    }

    visibleNodes = nodes.filter((n) => {
      if (memberToGroup.has(n.id)) return false;
      if (!OVERVIEW_MAJOR_IDS.has(n.id) && n.zoomLevel > 1) return false;
      if (OVERVIEW_MAJOR_IDS.has(n.id) || n.zoomLevel === 1) {
        return passesFilters(n);
      }
      return false;
    });

    if (useInfraGroup && passesFilters(syntheticGroups['group-infra'])) {
      visibleNodes.push(syntheticGroups['group-infra']);
    }
    if (useExtGroup && passesFilters(syntheticGroups['group-external'])) {
      visibleNodes.push(syntheticGroups['group-external']);
    }
  } else {
    visibleNodes = nodes.filter((n) => {
      if (n.zoomLevel > effectiveZoomTier) return false;
      if (!passesFilters(n)) return false;

      let curParent = n.parentId;
      while (curParent) {
        if (collapsedSet.has(curParent)) return false;
        curParent = nodeById.get(curParent)?.parentId;
      }
      return true;
    });
  }

  const visibleIdSet = new Set(visibleNodes.map((n) => n.id));

  const resolveVisibleEndpoint = (id: string): string | null => {
    const grouped = memberToGroup.get(id);
    if (grouped && visibleIdSet.has(grouped)) return grouped;

    let cur: string | undefined = id;
    while (cur) {
      const mapped = memberToGroup.get(cur);
      if (mapped && visibleIdSet.has(mapped)) return mapped;
      if (visibleIdSet.has(cur)) return cur;
      cur = nodeById.get(cur)?.parentId;
    }
    return null;
  };

  // Bundle edges cleanly so multiple sub-module flows between two subsystems aggregate
  const bundleByPair = new Map<string, ArchitectureEdge[]>();

  for (const edge of edges) {
    const src = resolveVisibleEndpoint(edge.source);
    const tgt = resolveVisibleEndpoint(edge.target);
    if (!src || !tgt || src === tgt) continue;
    const key = overviewContextMode || activeSubsystemId
      ? `${src}->${tgt}`
      : `${src}->${tgt}:${edge.relationshipType}`;
    const list = bundleByPair.get(key) || [];
    list.push(edge);
    bundleByPair.set(key, list);
  }

  const rolledEdges: AggregatedArchitectureEdge[] = [];
  for (const [key, list] of bundleByPair.entries()) {
    const first = list[0];
    const [src, tgt] = key.split(':')[0].split('->');
    const businessLabel = deriveBusinessLabel(src, tgt, first.relationshipType);
    if (list.length === 1) {
      rolledEdges.push({
        ...first,
        source: src,
        target: tgt,
        businessLabel,
        technicalLabel: first.protocol.split(' ')[0],
      });
    } else {
      const protocols = [...new Set(list.map((e) => e.protocol.split(' ')[0]))].slice(0, 2);
      const uniqueTriggers = [...new Set(list.map((e) => e.trigger))];
      const technicalLabel = protocols.join(' / ');
      rolledEdges.push({
        ...first,
        id: `agg-${src}-${tgt}-${first.relationshipType}`,
        source: src,
        target: tgt,
        protocol: technicalLabel,
        businessLabel,
        technicalLabel,
        trigger:
          uniqueTriggers.length === 1
            ? uniqueTriggers[0]
            : `${list.length} integrated flows`,
        dataExchanged: `${list.length} aggregated flows: ${uniqueTriggers.slice(0, 4).join('; ')}`,
        aggregatedCount: list.length,
        underlyingEdges: list,
      });
    }
  }

  // Ensure Customer <-> Store separation edge does not merge under app-tech-flutter when mod-tech-store is shown
  if (overviewContextMode && visibleIdSet.has('app-tech-flutter') && visibleIdSet.has('mod-tech-store')) {
    const alreadyLinked = rolledEdges.some(
      (e) =>
        (e.source === 'app-tech-flutter' && e.target === 'mod-tech-store') ||
        (e.source === 'mod-tech-store' && e.target === 'app-tech-flutter')
    );
    if (!alreadyLinked) {
      rolledEdges.push({
        id: 'rel-tech-to-store',
        source: 'app-tech-flutter',
        target: 'mod-tech-store',
        relationshipType: 'dependency',
        protocol: 'Role-gated',
        businessLabel: 'Technician-only access',
        technicalLabel: 'Role-gated REST',
        hideCanvasLabel: true,
        trigger: 'Technician-only store module',
        dataExchanged:
          'Only verified technicians inside Yantra Pro can access Store purchases; customers cannot access this module.',
        direction: 'unidirectional',
        workflows: [],
        failureBehavior: 'Store tab hidden if technician verification is incomplete.',
        supportingEvidence: 'Role-gated module boundary in Yantra Pro Flutter & Backend',
        visibility: 'public',
      });
    }
  }

  // Hide canvas pills on secondary cross-column skip edges whose labels would sit behind middle-column groups,
  // while keeping full businessLabel/technicalLabel metadata in the graph model & Inspector.
  const SUPPRESS_OVERVIEW_PILL = new Set([
    'app-customer-flutter->api-core',
    'app-tech-flutter->api-core',
    'mod-tech-store->api-core',
  ]);

  // Explicit label offsets (Y) in Overview for crossing right-hand corridor edges so no two pills collide
  const OVERVIEW_LABEL_Y_OVERRIDES: Record<string, number> = {
    'worker-core->infra-redis': -18,
    'api-core->group-external': 52,
    'worker-core->db-mysql-primary': -10,
  };

  // Stagger parallel edges sharing source or target channels so paths and labels stay separated
  const bySourceCount = new Map<string, number>();
  const byTargetCount = new Map<string, number>();
  rolledEdges.forEach((edge) => {
    const sIdx = bySourceCount.get(edge.source) || 0;
    const tIdx = byTargetCount.get(edge.target) || 0;
    bySourceCount.set(edge.source, sIdx + 1);
    byTargetCount.set(edge.target, tIdx + 1);
    const pairKey = `${edge.source}->${edge.target}`;
    edge.routeOffset = (sIdx % 4) * 14 - 16;
    edge.labelOffsetY =
      overviewContextMode && Object.prototype.hasOwnProperty.call(OVERVIEW_LABEL_Y_OVERRIDES, pairKey)
        ? OVERVIEW_LABEL_Y_OVERRIDES[pairKey]
        : ((sIdx + tIdx) % 3 - 1) * 14;
    if (overviewContextMode && SUPPRESS_OVERVIEW_PILL.has(pairKey)) {
      edge.hideCanvasLabel = true;
    }
  });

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

export function resolveNodeNavigationTarget(
  nodeId: string,
  allNodes: ArchitectureNode[]
): {
  targetSubsystemId: string | null;
  targetDetailLevel: 'overview' | 'modules' | 'technical';
  focusNodeId: string;
} {
  const byId = new Map(allNodes.map((n) => [n.id, n]));
  const target = byId.get(nodeId);
  if (!target) {
    return { targetSubsystemId: null, targetDetailLevel: 'overview', focusNodeId: nodeId };
  }

  if (OVERVIEW_MAJOR_IDS.has(nodeId)) {
    return { targetSubsystemId: null, targetDetailLevel: 'overview', focusNodeId: nodeId };
  }

  for (const [groupId, members] of Object.entries(OVERVIEW_GROUP_MEMBERS)) {
    if (members.includes(nodeId)) {
      return { targetSubsystemId: groupId, targetDetailLevel: 'overview', focusNodeId: nodeId };
    }
  }

  if (target.parentId) {
    let topParent = target.parentId;
    while (byId.get(topParent)?.parentId) {
      topParent = byId.get(topParent)!.parentId!;
    }
    return {
      targetSubsystemId: topParent,
      targetDetailLevel: target.zoomLevel >= 3 ? 'technical' : 'modules',
      focusNodeId: nodeId,
    };
  }

  return {
    targetSubsystemId: null,
    targetDetailLevel: target.zoomLevel >= 3 ? 'technical' : target.zoomLevel === 2 ? 'modules' : 'overview',
    focusNodeId: nodeId,
  };
}
