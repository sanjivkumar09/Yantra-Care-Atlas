import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Layers,
  Radio,
  Server,
  ShieldCheck,
  Smartphone,
  Store,
  Wrench,
} from 'lucide-react';
import type { ArchitectureLayer, ArchitectureNode } from '../../types/architecture';

export interface AtlasFlowNodeData extends Record<string, unknown> {
  archNode: ArchitectureNode;
  zoomLevel: 1 | 2 | 3 | 4;
  hasChildren: boolean;
  childCount?: number;
  isCollapsed: boolean;
  isSelected: boolean;
  highlightState:
    | 'none'
    | 'selected'
    | 'upstream'
    | 'downstream'
    | 'dimmed'
    | 'failed'
    | 'degraded'
    | 'unaffected';
  overviewMode?: boolean;
  layoutDirection?: 'RIGHT' | 'DOWN';
  onToggleCollapse?: (id: string) => void;
  onDrillDown?: (id: string) => void;
}

const LAYER_META: Record<
  ArchitectureLayer,
  { accent: string; tint: string; label: string }
> = {
  customer: {
    accent: '#0EA5E9',
    tint: 'bg-sky-500/10 text-sky-500',
    label: 'Customer',
  },
  technician: {
    accent: '#F97316',
    tint: 'bg-orange-500/10 text-orange-500',
    label: 'Technician',
  },
  admin: {
    accent: '#6366F1',
    tint: 'bg-indigo-500/10 text-indigo-400',
    label: 'Admin',
  },
  erp: {
    accent: '#14B8A6',
    tint: 'bg-teal-500/10 text-teal-400',
    label: 'ERP',
  },
  backend: {
    accent: '#2563EB',
    tint: 'bg-blue-500/10 text-blue-400',
    label: 'Core',
  },
  data: {
    accent: '#10B981',
    tint: 'bg-emerald-500/10 text-emerald-400',
    label: 'Data',
  },
  infra: {
    accent: '#64748B',
    tint: 'bg-slate-500/10 text-slate-400',
    label: 'Edge',
  },
  external: {
    accent: '#A855F7',
    tint: 'bg-purple-500/10 text-purple-400',
    label: 'External',
  },
};

function CategoryIcon({ category }: { category: ArchitectureNode['category'] }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (category) {
    case 'client_app':
      return <Smartphone className={cls} />;
    case 'web_portal':
      return <Globe className={cls} />;
    case 'admin_tems':
      return <ShieldCheck className={cls} />;
    case 'erp_store':
      return <Store className={cls} />;
    case 'api_gateway':
      return <Server className={cls} />;
    case 'realtime':
      return <Radio className={cls} />;
    case 'worker_job':
      return <Cpu className={cls} />;
    case 'database':
      return <Database className={cls} />;
    case 'cache':
      return <Layers className={cls} />;
    case 'infrastructure':
      return <HardDrive className={cls} />;
    default:
      return <Wrench className={cls} />;
  }
}

function getCategoryBorderShape(archNode: ArchitectureNode): string {
  if (archNode.isGroup || archNode.category === 'external_service') {
    return 'border-dashed';
  }
  return 'border-solid';
}

function AtlasNodeCardComponent({ data }: NodeProps) {
  const d = data as AtlasFlowNodeData;
  const {
    archNode,
    hasChildren,
    childCount,
    isCollapsed,
    highlightState,
    overviewMode,
    layoutDirection = 'RIGHT',
    onToggleCollapse,
    onDrillDown,
  } = d;

  const layer = LAYER_META[archNode.layer];
  const isVertical = layoutDirection === 'DOWN';
  const targetPos = isVertical ? Position.Top : Position.Left;
  const sourcePos = isVertical ? Position.Bottom : Position.Right;

  let ringClass = 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]';
  let opacityClass = 'opacity-100';
  if (highlightState === 'selected') {
    ringClass = 'border-[#0EA5E9] ring-2 ring-[#0EA5E9]/35 shadow-md';
  } else if (highlightState === 'upstream') {
    ringClass = 'border-emerald-500 ring-1 ring-emerald-500/35';
  } else if (highlightState === 'downstream') {
    ringClass = 'border-amber-500 ring-1 ring-amber-500/35';
  } else if (highlightState === 'failed') {
    ringClass = 'border-rose-500 ring-2 ring-rose-500/40';
  } else if (highlightState === 'degraded') {
    ringClass = 'border-amber-500 ring-2 ring-amber-500/30';
  } else if (highlightState === 'dimmed') {
    opacityClass = 'opacity-35';
  }

  const isTechOnlyStore = archNode.id === 'mod-tech-store';
  const isDatabase = archNode.category === 'database' || archNode.category === 'cache';
  const isCoreHub = archNode.id === 'api-core';
  const shapeBorder = getCategoryBorderShape(archNode);
  const canExpandOrDrill = Boolean(hasChildren || archNode.isGroup);

  const width = overviewMode ? 232 : 244;

  return (
    <div
      className={`group relative ${isDatabase ? 'rounded-2xl' : 'rounded-xl'} border ${shapeBorder} bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all duration-150 ${ringClass} ${opacityClass}`}
      style={{
        width,
        boxShadow: isCoreHub
          ? '0 0 0 1px rgba(37, 99, 235, 0.25), var(--shadow-sm)'
          : undefined,
      }}
      data-testid={`arch-node-${archNode.id}`}
    >
      <Handle
        type="target"
        position={targetPos}
        className="!w-2 !h-2 !bg-[var(--border-strong)] !border-[var(--bg-surface)]"
      />

      <div
        className={`h-1 w-full ${isDatabase ? 'rounded-t-2xl' : 'rounded-t-xl'}`}
        style={{ backgroundColor: layer.accent }}
      />

      <div className={overviewMode ? 'px-3 py-2.5' : 'px-3 py-2.5'}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0 ${layer.tint}`}
              aria-hidden="true"
            >
              <CategoryIcon category={archNode.category} />
            </span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold leading-tight truncate font-display">
                {archNode.name}
              </div>
              {isTechOnlyStore && (
                <div className="text-[9.5px] font-semibold uppercase tracking-wide text-orange-400 mt-0.5">
                  Technician-Only Access
                </div>
              )}
              {!overviewMode && (
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                  {layer.label}
                </div>
              )}
            </div>
          </div>

          {canExpandOrDrill && (onDrillDown || onToggleCollapse) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (overviewMode && onDrillDown) {
                  onDrillDown(archNode.id);
                } else if (onToggleCollapse) {
                  onToggleCollapse(archNode.id);
                } else if (onDrillDown) {
                  onDrillDown(archNode.id);
                }
              }}
              title={
                overviewMode
                  ? `Explore ${archNode.name} internals`
                  : isCollapsed
                    ? 'Expand subsystem'
                    : 'Collapse subsystem'
              }
              aria-label={
                overviewMode
                  ? `Inspect ${archNode.name} subsystem`
                  : isCollapsed
                    ? `Expand ${archNode.name}`
                    : `Collapse ${archNode.name}`
              }
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-hover)] text-[10px] font-medium text-[var(--text-secondary)] shrink-0"
              data-testid={`drill-node-${archNode.id}`}
            >
              {childCount && childCount > 0 ? <span>{childCount}</span> : null}
              {overviewMode || isCollapsed ? (
                <ChevronRight className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
        </div>

        <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-secondary)] line-clamp-1">
          {archNode.shortDescription}
        </p>
      </div>

      <Handle
        type="source"
        position={sourcePos}
        className="!w-2 !h-2 !bg-[var(--border-strong)] !border-[var(--bg-surface)]"
      />
    </div>
  );
}

export const AtlasNodeCard = memo(AtlasNodeCardComponent);
