import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import type { ArchitectureEdge } from '../../types/architecture';

export interface AtlasFlowEdgeData extends Record<string, unknown> {
  archEdge: ArchitectureEdge;
  showLabel: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isActiveFlow?: boolean;
}

const REL_COLORS: Record<string, string> = {
  rest_api: '#38BDF8',
  payment_verification: '#F97316',
  erp_sync: '#14B8A6',
  websocket: '#A855F7',
  redis_op: '#EF4444',
  db_read: '#10B981',
  db_write: '#10B981',
  background_job: '#F59E0B',
  auth: '#6366F1',
  notification: '#EC4899',
  deployment: '#64748B',
  dependency: '#94A3B8',
};

function AtlasEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps) {
  const d = (data || {}) as AtlasFlowEdgeData;
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const relType = d.archEdge?.relationshipType || 'dependency';
  const strokeColor = d.isActiveFlow
    ? '#F97316'
    : d.isHighlighted
      ? '#38BDF8'
      : REL_COLORS[relType] || '#64748B';

  const opacity = d.isDimmed ? 0.16 : d.isHighlighted || d.isActiveFlow ? 1 : 0.72;
  const strokeWidth = d.isActiveFlow ? 2.6 : d.isHighlighted ? 2.1 : 1.35;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          strokeDasharray: d.archEdge?.animated || d.isActiveFlow ? '5 4' : undefined,
        }}
      />
      {d.showLabel && !d.isDimmed && d.archEdge && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono border shadow-xs transition-opacity ${
              d.isHighlighted || d.isActiveFlow
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[#38BDF8]'
                : 'bg-[var(--bg-surface)]/95 text-[var(--text-muted)] border-[var(--border-subtle)]'
            }`}
          >
            {d.archEdge.protocol.split(' ')[0]}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const AtlasEdge = memo(AtlasEdgeComponent);
