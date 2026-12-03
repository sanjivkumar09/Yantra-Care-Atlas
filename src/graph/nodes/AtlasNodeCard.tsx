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
  zoomLevel: 1 | 2 | 3;
  hasChildren: boolean;
  isCollapsed: boolean;
  isSelected: boolean;
  highlightState: 'none' | 'selected' | 'upstream' | 'downstream' | 'dimmed' | 'failed' | 'degraded' | 'unaffected';
  onToggleCollapse?: (id: string) => void;
}

const LAYER_COLORS: Record<ArchitectureLayer, { bar: string; badge: string; text: string }> = {
  customer: { bar: '#0EA5E9', badge: 'bg-sky-500/12 text-sky-400 border-sky-500/25', text: 'Customer' },
  technician: { bar: '#F97316', badge: 'bg-orange-500/12 text-orange-400 border-orange-500/25', text: 'Technician' },
  admin: { bar: '#6366F1', badge: 'bg-indigo-500/12 text-indigo-400 border-indigo-500/25', text: 'Admin/TEMS' },
  erp: { bar: '#14B8A6', badge: 'bg-teal-500/12 text-teal-400 border-teal-500/25', text: 'ERP/Store' },
  backend: { bar: '#1D6FA5', badge: 'bg-blue-500/12 text-blue-400 border-blue-500/25', text: 'Backend' },
  data: { bar: '#10B981', badge: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25', text: 'Data/Cache' },
  infra: { bar: '#64748B', badge: 'bg-slate-500/12 text-slate-400 border-slate-500/25', text: 'Infra' },
  external: { bar: '#A855F7', badge: 'bg-purple-500/12 text-purple-400 border-purple-500/25', text: 'External' },
};

function CategoryIcon({ category }: { category: ArchitectureNode['category'] }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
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

function AtlasNodeCardComponent({ data }: NodeProps) {
  const d = data as AtlasFlowNodeData;
  const { archNode, hasChildren, isCollapsed, highlightState, onToggleCollapse } = d;
  const layerStyle = LAYER_COLORS[archNode.layer];

  let ringClass = 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]';
  let opacityClass = 'opacity-100';
  if (highlightState === 'selected') {
    ringClass = 'border-[#0EA5E9] ring-2 ring-[#0EA5E9]/35';
  } else if (highlightState === 'upstream') {
    ringClass = 'border-emerald-500/80 ring-1 ring-emerald-500/30';
  } else if (highlightState === 'downstream') {
    ringClass = 'border-amber-500/80 ring-1 ring-amber-500/30';
  } else if (highlightState === 'failed') {
    ringClass = 'border-rose-500 ring-2 ring-rose-500/35';
  } else if (highlightState === 'degraded') {
    ringClass = 'border-amber-500 ring-2 ring-amber-500/30';
  } else if (highlightState === 'dimmed') {
    opacityClass = 'opacity-30';
  }

  return (
    <div
      className={`group relative rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all duration-150 ${ringClass} ${opacityClass}`}
      style={{ width: archNode.zoomLevel === 1 ? 264 : 236 }}
      data-testid={`arch-node-${archNode.id}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !bg-[var(--border-strong)] !border-[var(--bg-surface)]"
      />
      <div
        className="h-1 w-full rounded-t-lg"
        style={{ backgroundColor: layerStyle.bar }}
      />
      <div className="p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="inline-flex items-center justify-center w-6 h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] shrink-0"
              aria-hidden="true"
            >
              <CategoryIcon category={archNode.category} />
            </span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold leading-tight truncate font-display">
                {archNode.name}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`text-[10px] px-1.5 py-0 rounded border font-medium ${layerStyle.badge}`}>
                  {layerStyle.text}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] font-mono">
                  L{archNode.zoomLevel}
                </span>
              </div>
            </div>
          </div>
          {hasChildren && onToggleCollapse && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(archNode.id);
              }}
              title={isCollapsed ? 'Expand subsystem children' : 'Collapse subsystem children'}
              aria-label={isCollapsed ? `Expand ${archNode.name}` : `Collapse ${archNode.name}`}
              className="p-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] shrink-0"
            >
              {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-secondary)] line-clamp-2">
          {archNode.shortDescription}
        </p>
        <div className="mt-2 pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                archNode.status === 'verified_implemented'
                  ? 'bg-emerald-500'
                  : archNode.status === 'partially_implemented'
                    ? 'bg-amber-500'
                    : 'bg-sky-500'
              }`}
            />
            {archNode.status === 'verified_implemented' ? 'Verified' : archNode.status.replace('_', ' ')}
          </span>
          <span className="font-mono">{archNode.sourceRepo}</span>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !bg-[var(--border-strong)] !border-[var(--bg-surface)]"
      />
    </div>
  );
}

export const AtlasNodeCard = memo(AtlasNodeCardComponent);
