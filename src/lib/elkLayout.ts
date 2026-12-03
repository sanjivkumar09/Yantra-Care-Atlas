import ELK from 'elkjs/lib/elk.bundled.js';
import type { Edge, Node } from '@xyflow/react';
import type { LayoutDirection } from '../stores/useAtlasStore';

const elk = new ELK();

export interface LayoutNodeInput {
  id: string;
  width: number;
  height: number;
}

const OVERVIEW_COORDS_RIGHT: Record<string, { x: number; y: number }> = {
  // Customer Experience
  'app-customer-flutter': { x: 40, y: 48 },
  'app-web-portal': { x: 40, y: 158 },
  // Technician Operations
  'app-tech-flutter': { x: 40, y: 332 },
  'mod-tech-store': { x: 40, y: 452 },
  // Administration
  'app-admin-panel': { x: 460, y: 48 },
  'app-tems': { x: 460, y: 158 },
  // Hosting & Delivery (distinct boundary)
  'group-infra': { x: 460, y: 332 },
  // ERP & Commerce (distinct boundary)
  'app-yantra-erp': { x: 460, y: 482 },
  // Core Platform (central orchestration hub)
  'api-core': { x: 895, y: 168 },
  // Background Processing (distinct boundary)
  'worker-core': { x: 895, y: 376 },
  // Data & Persistence
  'db-mysql-primary': { x: 1320, y: 98 },
  'infra-redis': { x: 1320, y: 210 },
  // External Integrations (distinct boundary)
  'group-external': { x: 1320, y: 394 },
};

export const OVERVIEW_C4_ZONES_RIGHT: {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}[] = [
  { id: 'zone-customer', label: 'Customer Experience', x: 20, y: 12, width: 290, height: 254 },
  { id: 'zone-tech', label: 'Technician Operations', x: 20, y: 296, width: 290, height: 282 },
  { id: 'zone-admin', label: 'Administration', x: 440, y: 12, width: 290, height: 254 },
  { id: 'zone-hosting', label: 'Hosting & Delivery', x: 440, y: 296, width: 290, height: 126 },
  { id: 'zone-erp', label: 'ERP & Commerce', x: 440, y: 446, width: 290, height: 132 },
  { id: 'zone-core', label: 'Core Platform', x: 875, y: 126, width: 302, height: 168 },
  { id: 'zone-worker', label: 'Background Processing', x: 875, y: 332, width: 302, height: 152 },
  { id: 'zone-data', label: 'Data & Persistence', x: 1300, y: 62, width: 290, height: 256 },
  { id: 'zone-external', label: 'External Integrations', x: 1300, y: 356, width: 290, height: 146 },
];

const OVERVIEW_COORDS_DOWN: Record<string, { x: number; y: number }> = {
  // Tier 1: Customer & Technician Frontends (2-column compact vertical stack)
  'app-customer-flutter': { x: 24, y: 24 },
  'app-web-portal': { x: 326, y: 24 },
  'app-tech-flutter': { x: 24, y: 152 },
  'mod-tech-store': { x: 326, y: 152 },
  // Tier 2: Edge, Administration & ERP
  'group-infra': { x: 24, y: 300 },
  'app-yantra-erp': { x: 326, y: 300 },
  'app-admin-panel': { x: 24, y: 428 },
  'app-tems': { x: 326, y: 428 },
  // Tier 3: Core Platform & Worker
  'api-core': { x: 24, y: 576 },
  'worker-core': { x: 326, y: 576 },
  // Tier 4: Persistence & External Integrations
  'db-mysql-primary': { x: 24, y: 724 },
  'infra-redis': { x: 326, y: 724 },
  'group-external': { x: 175, y: 852 },
};

export function computeOverviewZoneLayout(
  nodes: Node[],
  direction: LayoutDirection = 'RIGHT'
): Map<string, { x: number; y: number }> {
  const table = direction === 'DOWN' ? OVERVIEW_COORDS_DOWN : OVERVIEW_COORDS_RIGHT;
  const positions = new Map<string, { x: number; y: number }>();
  let fallbackIndex = 0;

  for (const node of nodes) {
    const preset = table[node.id];
    if (preset) {
      positions.set(node.id, { ...preset });
    } else {
      const col = fallbackIndex % 3;
      const row = Math.floor(fallbackIndex / 3);
      positions.set(node.id, {
        x: 60 + col * 310,
        y: 560 + row * 120,
      });
      fallbackIndex += 1;
    }
  }
  return positions;
}

export function computeDeterministicFallbackLayout(
  nodes: Node[],
  direction: LayoutDirection = 'RIGHT'
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const cols = direction === 'DOWN' ? 4 : 3;
  nodes.forEach((node, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    positions.set(node.id, {
      x: 40 + col * 300,
      y: 40 + row * 130,
    });
  });
  return positions;
}

export async function computeElkLayout(
  nodes: Node[],
  edges: Edge[],
  direction: LayoutDirection = 'RIGHT'
): Promise<Map<string, { x: number; y: number }>> {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  if (nodes.length === 0) return new Map();

  const graph = {
    id: 'yantra-atlas-root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.spacing.nodeNode': '48',
      'elk.layered.spacing.nodeNodeBetweenLayers': '146',
      'elk.layered.spacing.edgeNodeBetweenLayers': '48',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.padding': '[top=36,left=36,bottom=36,right=36]',
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: n.measured?.width ?? 254,
      height: n.measured?.height ?? 148,
    })),
    edges: validEdges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  };

  try {
    const laidOut = await elk.layout(graph);
    const positions = new Map<string, { x: number; y: number }>();
    for (const child of laidOut.children || []) {
      positions.set(child.id, {
        x: child.x ?? 0,
        y: child.y ?? 0,
      });
    }
    return positions;
  } catch {
    return computeDeterministicFallbackLayout(nodes, direction);
  }
}
