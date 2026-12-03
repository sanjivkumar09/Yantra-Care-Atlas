import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import type { AggregatedArchitectureEdge } from '../../lib/graphUtils';

export interface AtlasFlowEdgeData extends Record<string, unknown> {
  archEdge: AggregatedArchitectureEdge;
  showLabel: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isActiveFlow?: boolean;
}

const REL_COLORS: Record<string, string> = {
  rest_api: '#475569',
  payment_verification: '#C2561A',
  erp_sync: '#0F766E',
  websocket: '#1D6FA5',
  redis_op: '#0F766E',
  db_read: '#0F766E',
  db_write: '#0F766E',
  background_job: '#B45309',
  auth: '#4338CA',
  notification: '#64748B',
  deployment: '#64748B',
  dependency: '#64748B',
  business_workflow: '#64748B',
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
  selected,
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
    offset: 20,
  });

  const relType = d.archEdge?.relationshipType || 'dependency';
  const strokeColor = d.isActiveFlow
    ? 'var(--yc-orange)'
    : selected || d.isHighlighted
      ? 'var(--yc-blue)'
      : REL_COLORS[relType] || 'var(--edge-default)';

  const opacity = d.isDimmed
    ? 0.2
    : d.isHighlighted || d.isActiveFlow || selected
      ? 1
      : 0.85;
  const strokeWidth = d.isActiveFlow
    ? 2.25
    : selected || d.isHighlighted
      ? 2
      : 1.5;

  const aggregatedCount = d.archEdge?.aggregatedCount;
  const rawProto = d.archEdge?.protocol?.split(' ')[0] || '';
  const hasLabelText = Boolean(rawProto);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          strokeDasharray:
            d.archEdge?.animated || d.isActiveFlow || relType === 'background_job'
              ? '5 4'
              : undefined,
        }}
      />
      {d.showLabel && hasLabelText && !d.isDimmed && d.archEdge && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium border shadow-[var(--shadow-sm)] transition-colors cursor-pointer select-none ${
              selected || d.isHighlighted || d.isActiveFlow
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--yc-blue)] font-semibold'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <span>{rawProto}</span>
            {aggregatedCount && aggregatedCount > 1 && (
              <span className="ml-1 text-[10px] text-[var(--yc-blue)] font-semibold">
                ×{aggregatedCount}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const AtlasEdge = memo(AtlasEdgeComponent);
