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

export interface C4ZoneBandData extends Record<string, unknown> {
  label: string;
  width: number;
  height: number;
}

function C4ZoneBandComponent({ data }: NodeProps) {
  const d = data as C4ZoneBandData;
  return (
    <div
      style={{ width: d.width, height: d.height }}
      className="rounded-xl border border-dashed border-[var(--border-strong)]/80 bg-[var(--bg-panel)]/45 pointer-events-none select-none px-3.5 py-2.5"
    >
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {d.label}
      </div>
    </div>
  );
}

export const C4ZoneBandNode = memo(C4ZoneBandComponent);

const LAYER_META: Record<ArchitectureLayer, { accent: string; tint: string; label: string }> = {
  customer: {
    accent: '#1D6FA5',
    tint: 'bg-[var(--yc-blue-soft)] text-[var(--yc-blue)]',
    label: 'Customer',
  },
  technician: {
    accent: '#C2561A',
    tint: 'bg-[var(--yc-orange-soft)] text-[var(--yc-orange)]',
    label: 'Technician',
  },
  admin: {
    accent: '#4F46E5',
    tint: 'bg-[var(--bg-panel)] text-[var(--text-secondary)]',
    label: 'Administration',
  },
  erp: {
    accent: '#0F766E',
    tint: 'bg-[var(--yc-teal-soft)] text-[var(--yc-teal)]',
    label: 'ERP & Store',
  },
  backend: {
    accent: '#0E395B',
    tint: 'bg-[var(--yc-blue-soft)] text-[var(--yc-brand)]',
    label: 'Core Platform',
  },
  data: {
    accent: '#0F766E',
    tint: 'bg-[var(--yc-teal-soft)] text-[var(--yc-teal)]',
    label: 'Data & Cache',
  },
  infra: {
    accent: '#64748B',
    tint: 'bg-[var(--bg-panel)] text-[var(--text-secondary)]',
    label: 'Infrastructure',
  },
  external: {
    accent: '#6B7280',
    tint: 'bg-[var(--bg-panel)] text-[var(--text-secondary)]',
    label: 'External Integration',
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

const OVERVIEW_DISPLAY_MAP: Record<
  string,
  { name: string; description: string }
> = {
  'app-customer-flutter': {
    name: 'Customer App',
    description: 'Bookings, live tracking & payments',
  },
  'app-web-portal': {
    name: 'Website & PWA',
    description: 'Service discovery & web booking',
  },
  'app-tech-flutter': {
    name: 'Technician App',
    description: 'Job execution, offline sync & tools',
  },
  'mod-tech-store': {
    name: 'Technician Parts Store',
    description: 'Exclusive spare-parts procurement',
  },
  'app-admin-panel': {
    name: 'Admin & District Portal',
    description: 'Dispatch control, pricing & approvals',
  },
  'app-tems': {
    name: 'TEMS',
    description: 'Technician KYC & compliance governance',
  },
  'group-infra': {
    name: 'Edge & Hosting',
    description: 'Cloudflare, Vercel, Nginx & PM2',
  },
  'app-yantra-erp': {
    name: 'Yantra ERP',
    description: 'Shopkeeper inventory, sales & billing',
  },
  'api-core': {
    name: 'Yantra Care API',
    description: 'Central orchestration, booking & sync',
  },
  'worker-core': {
    name: 'Yantra Worker',
    description: 'Scheduled backups, expiry & reminders',
  },
  'db-mysql-primary': {
    name: 'Primary MySQL',
    description: 'Transactional database storage',
  },
  'infra-redis': {
    name: 'Redis Cache',
    description: 'Sessions, locks & realtime pub/sub',
  },
  'group-external': {
    name: 'External Services',
    description: 'Razorpay, Firebase, OAuth, AI & SMS',
  },
};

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
    ringClass = 'border-[var(--yc-blue)] ring-2 ring-[var(--yc-blue)]/20 shadow-[var(--shadow-md)]';
  } else if (highlightState === 'upstream') {
    ringClass = 'border-[var(--yc-teal)] ring-1 ring-[var(--yc-teal)]/25';
  } else if (highlightState === 'downstream') {
    ringClass = 'border-[var(--yc-orange)] ring-1 ring-[var(--yc-orange)]/25';
  } else if (highlightState === 'failed') {
    ringClass = 'border-[var(--yc-danger)] ring-2 ring-[var(--yc-danger)]/25';
  } else if (highlightState === 'degraded') {
    ringClass = 'border-[var(--yc-warning)] ring-2 ring-[var(--yc-warning)]/25';
  } else if (highlightState === 'dimmed') {
    opacityClass = 'opacity-35';
  }

  const isTechOnlyStore = archNode.id === 'mod-tech-store';
  const isDatabase = archNode.category === 'database' || archNode.category === 'cache';
  const isCoreHub = archNode.id === 'api-core';
  const isDashed = Boolean(archNode.isGroup || archNode.category === 'external_service');
  const canExpandOrDrill = Boolean(hasChildren || archNode.isGroup);

  const width = isCoreHub ? 260 : 248;
  const ovDisplay = overviewMode ? OVERVIEW_DISPLAY_MAP[archNode.id] : undefined;
  const displayTitle = ovDisplay ? ovDisplay.name : archNode.name;
  const displayDesc = ovDisplay ? ovDisplay.description : archNode.shortDescription;

  return (
    <div
      className={`group relative ${isDatabase ? 'rounded-2xl' : 'rounded-lg'} ${
        isCoreHub ? 'border-2 border-[var(--yc-brand)]/40' : 'border'
      } ${
        isDashed ? 'border-dashed' : 'border-solid'
      } bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors duration-150 ${ringClass} ${opacityClass}`}
      style={{ width }}
      data-testid={`arch-node-${archNode.id}`}
    >
      <Handle
        type="target"
        position={targetPos}
        className="!w-2 !h-2 !bg-[var(--border-strong)] !border-[var(--bg-surface)]"
      />

      <div
        className={`h-[3px] w-full ${isDatabase ? 'rounded-t-2xl' : 'rounded-t-lg'}`}
        style={{ backgroundColor: layer.accent }}
      />

      <div className="px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0 mt-0.5 ${layer.tint}`}
              aria-hidden="true"
            >
              <CategoryIcon category={archNode.category} />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
                {displayTitle}
              </div>
              {isTechOnlyStore && (
                <div className="text-[10.5px] font-semibold text-[var(--yc-orange)] mt-0.5">
                  Technician-only access
                </div>
              )}
              {!overviewMode && (
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{layer.label}</div>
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
                  ? `Open ${archNode.name} internals`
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
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-secondary)] shrink-0"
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

        <p className="mt-1.5 text-[11.5px] leading-snug text-[var(--text-secondary)] line-clamp-3">
          {displayDesc}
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
