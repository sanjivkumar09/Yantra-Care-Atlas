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
  // Customer zone
  'app-customer-flutter': { x: 40, y: 54 },
  'app-web-portal': { x: 40, y: 174 },
  // Technician & Technician-Only Store zone
  'app-tech-flutter': { x: 40, y: 344 },
  'mod-tech-store': { x: 40, y: 468 },
  // Admin, Edge Infra & ERP zone
  'app-admin-panel': { x: 376, y: 54 },
  'app-tems': { x: 376, y: 174 },
  'group-infra': { x: 376, y: 344 },
  'app-yantra-erp': { x: 376, y: 468 },
  // Core Backend Platform (central orchestration)
  'api-core': { x: 716, y: 224 },
  'worker-core': { x: 716, y: 374 },
  // Data & External integrations
  'db-mysql-primary': { x: 1056, y: 112 },
  'infra-redis': { x: 1056, y: 256 },
  'group-external': { x: 1056, y: 416 },
};

export const OVERVIEW_C4_ZONES_RIGHT: {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}[] = [
  { id: 'zone-customer', label: 'Customer Apps', x: 20, y: 14, width: 288, height: 270 },
  { id: 'zone-tech', label: 'Technician & Store', x: 20, y: 304, width: 288, height: 276 },
  { id: 'zone-admin', label: 'Administration', x: 356, y: 14, width: 288, height: 270 },
  { id: 'zone-erp', label: 'Hosting & ERP', x: 356, y: 304, width: 288, height: 276 },
  { id: 'zone-core', label: 'Core Platform', x: 696, y: 180, width: 288, height: 312 },
  { id: 'zone-data', label: 'Data & Integrations', x: 1036, y: 64, width: 292, height: 476 },
];

const OVERVIEW_COORDS_DOWN: Record<string, { x: number; y: number }> = {
  // Top tier: Clients & Operators
  'app-customer-flutter': { x: 30, y: 30 },
  'app-web-portal': { x: 290, y: 30 },
  'app-tech-flutter': { x: 550, y: 30 },
  'mod-tech-store': { x: 810, y: 30 },
  // Second tier: Edge, Admin, ERP
  'group-infra': { x: 90, y: 185 },
  'app-admin-panel': { x: 350, y: 185 },
  'app-tems': { x: 610, y: 185 },
  'app-yantra-erp': { x: 870, y: 185 },
  // Third tier: Core Platform (Center)
  'api-core': { x: 350, y: 345 },
  'worker-core': { x: 630, y: 345 },
  // Fourth tier: Data & External
  'db-mysql-primary': { x: 180, y: 500 },
  'infra-redis': { x: 470, y: 500 },
  'group-external': { x: 760, y: 500 },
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
      'elk.spacing.nodeNode': '40',
      'elk.layered.spacing.nodeNodeBetweenLayers': '82',
      'elk.layered.spacing.edgeNodeBetweenLayers': '36',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.padding': '[top=36,left=36,bottom=36,right=36]',
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: n.measured?.width ?? 236,
      height: n.measured?.height ?? 84,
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
