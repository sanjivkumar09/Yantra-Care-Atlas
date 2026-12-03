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
  rest_api: '#38BDF8',
  payment_verification: '#FB923C',
  erp_sync: '#2DD4BF',
  websocket: '#C084FC',
  redis_op: '#F87171',
  db_read: '#34D399',
  db_write: '#10B981',
  background_job: '#FBBF24',
  auth: '#818CF8',
  notification: '#F472B6',
  deployment: '#94A3B8',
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
    borderRadius: 12,
    offset: 22,
  });

  const relType = d.archEdge?.relationshipType || 'dependency';
  const strokeColor = d.isActiveFlow
    ? '#F97316'
    : selected || d.isHighlighted
      ? '#0EA5E9'
      : REL_COLORS[relType] || '#94A3B8';

  const opacity = d.isDimmed
    ? 0.2
    : d.isHighlighted || d.isActiveFlow || selected
      ? 1
      : 0.85;
  const strokeWidth = d.isActiveFlow
    ? 2.75
    : selected || d.isHighlighted
      ? 2.25
      : 1.75;

  const aggregatedCount = d.archEdge?.aggregatedCount;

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
          strokeDasharray: d.archEdge?.animated || d.isActiveFlow ? '6 4' : undefined,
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
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono border shadow-xs transition-all cursor-pointer select-none ${
              selected || d.isHighlighted || d.isActiveFlow
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[#0EA5E9] font-semibold'
                : 'bg-[var(--bg-surface)]/95 text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <span>{d.archEdge.protocol.split(' ')[0]}</span>
            {aggregatedCount && aggregatedCount > 1 && (
              <span className="ml-1 text-[9px] text-[#0EA5E9] font-semibold">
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
