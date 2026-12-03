import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { ChevronDown, ChevronRight, Database, Download, KeyRound, Link2, Search } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { computeElkLayout } from '../../lib/elkLayout';
import type { DatabaseEntity } from '../../types/architecture';

interface ErdNodeData extends Record<string, unknown> {
  entity: DatabaseEntity;
  expanded: boolean;
  isSelected: boolean;
  onToggleExpand: (id: string) => void;
}

function ErdTableNode({ data }: NodeProps) {
  const { entity, expanded, isSelected, onToggleExpand } = data as ErdNodeData;
  const displayCols = expanded ? entity.columns : entity.columns.slice(0, 5);

  return (
    <div
      className={`rounded-lg border bg-[var(--bg-surface)] shadow-sm text-xs w-[250px] ${
        isSelected ? 'border-[#10B981] ring-2 ring-[#10B981]/30' : 'border-[var(--border-subtle)]'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-emerald-500" />
      <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] rounded-t-lg flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono font-bold text-[11.5px] text-[var(--text-primary)] truncate">
            {entity.name}
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            {entity.domain} · {entity.columns.length} cols
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(entity.id);
          }}
          className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
          aria-label={`Toggle columns for ${entity.name}`}
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
      </div>
      <div className="p-2 space-y-1 max-h-56 overflow-y-auto">
        {displayCols.map((col) => (
          <div key={col.name} className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
            <span className="flex items-center gap-1 truncate text-[var(--text-primary)]">
              {col.isPrimaryKey && <KeyRound className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
              {col.isForeignKey && <Link2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />}
              <span className="truncate">{col.name}</span>
            </span>
            <span className="text-[var(--text-muted)] shrink-0">{col.type}</span>
          </div>
        ))}
        {!expanded && entity.columns.length > 5 && (
          <div className="text-[10px] text-[var(--text-muted)] text-center pt-0.5">
            +{entity.columns.length - 5} more columns
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-emerald-500" />
    </div>
  );
}

const nodeTypes = { erdTable: ErdTableNode };

export function DatabaseExplorerPage() {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('table') || '');
  const [domainFilter, setDomainFilter] = useState<string>('bookings');
  const [systemFilter, setSystemFilter] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [erdNodes, setErdNodes] = useState<Node[]>([]);
  const [erdEdges, setErdEdges] = useState<Edge[]>([]);

  const domains = useMemo(
    () => ['all', ...new Set(atlasSnapshot.tables.map((t) => t.domain))].sort(),
    []
  );

  const filteredTables = useMemo(() => {
    const q = query.trim().toLowerCase();
    return atlasSnapshot.tables.filter((t) => {
      if (!q && domainFilter !== 'all' && t.domain !== domainFilter) return false;
      if (systemFilter !== 'all' && t.sourceSystem !== systemFilter) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.domain.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, domainFilter, systemFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Keep focused ERD canvas up to 18 tables per domain/query with generous spacing so zero tables overlap
  const erdSlice = useMemo(() => filteredTables.slice(0, 18), [filteredTables]);

  useEffect(() => {
    let cancelled = false;
    const byName = new Map<string, DatabaseEntity>();
    for (const t of erdSlice) {
      byName.set(t.name.toLowerCase(), t);
      byName.set(t.name.replace(/^erp\./, '').toLowerCase(), t);
    }

    const rawNodes: Node[] = erdSlice.map((entity) => {
      const isExpanded = expandedIds.has(entity.id);
      return {
        id: entity.id,
        type: 'erdTable',
        position: { x: 0, y: 0 },
        measured: { width: 266, height: isExpanded ? 290 : 210 },
        data: {
          entity,
          expanded: isExpanded,
          isSelected: selectedTableId === entity.id,
          onToggleExpand: toggleExpand,
        } satisfies ErdNodeData,
      };
    });

    const rawEdges: Edge[] = [];
    for (const entity of erdSlice) {
      for (const rel of entity.relationships) {
        const target = byName.get(rel.targetTable.toLowerCase());
        if (!target || target.id === entity.id) continue;
        const isDeclared = rel.kind === 'declared_fk';
        rawEdges.push({
          id: `${entity.id}->${target.id}:${rel.column}`,
          source: entity.id,
          target: target.id,
          type: 'smoothstep',
          label: `${rel.column} (${isDeclared ? 'Declared FK' : 'Inferred'})`,
          style: {
            stroke: isDeclared ? '#0F766E' : '#B45309',
            strokeWidth: 1.6,
            strokeDasharray: isDeclared ? undefined : '5 4',
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isDeclared ? '#0F766E' : '#B45309',
          },
        });
      }
    }

    computeElkLayout(rawNodes, rawEdges, 'RIGHT').then((posMap) => {
      if (cancelled) return;
      setErdNodes(rawNodes.map((n) => ({ ...n, position: posMap.get(n.id) || { x: 0, y: 0 } })));
      setErdEdges(rawEdges);
    });

    return () => {
      cancelled = true;
    };
  }, [erdSlice, expandedIds, selectedTableId]);

  const selectedEntity =
    filteredTables.find((t) => t.id === selectedTableId) || filteredTables[0] || null;

  const exportSchemaJson = () => {
    const blob = new Blob([JSON.stringify(filteredTables, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yantra-care-database-schema.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" /> Database ERD Explorer
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {filteredTables.length} entities across Yantra Care MySQL &amp; Yantra ERP Prisma. Solid green = declared FK; dashed amber = query-inferred relationship.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search table..."
              className="w-32 bg-transparent outline-none"
              data-testid="db-search-input"
            />
          </div>
          <select
            value={systemFilter}
            onChange={(e) => setSystemFilter(e.target.value)}
            aria-label="Filter by database system"
            className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <option value="all">All Systems</option>
            <option value="yantra_care_mysql">Yantra Care MySQL</option>
            <option value="yantra_erp_prisma">Yantra ERP Prisma</option>
          </select>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by domain"
            className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            {domains.map((d) => (
              <option key={d} value={d}>
                {d === 'all' ? 'All Domains' : d}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportSchemaJson}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-emerald-400"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* ERD Canvas */}
        <div className="flex-1 min-h-[320px] relative bg-[var(--bg-app)]">
          <ReactFlowProvider>
            <ReactFlow
              nodes={erdNodes}
              edges={erdEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_e, n) => setSelectedTableId(n.id)}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--grid-dot)" />
            </ReactFlow>
          </ReactFlowProvider>
        </div>

        {/* Entity Detail Sidebar */}
        <aside className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-y-auto p-3.5 space-y-3 text-xs">
          {selectedEntity ? (
            <>
              <div>
                <div className="font-mono font-bold text-sm text-[var(--text-primary)]">{selectedEntity.name}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {selectedEntity.sourceSystem} · {selectedEntity.domain} · {selectedEntity.status}
                </div>
                <p className="mt-1.5 text-[var(--text-secondary)]">{selectedEntity.description}</p>
              </div>

              <div>
                <div className="font-semibold mb-1.5">Columns ({selectedEntity.columns.length})</div>
                <div className="space-y-1 max-h-60 overflow-y-auto">
                  {selectedEntity.columns.map((c) => (
                    <div key={c.name} className="flex items-center justify-between px-2 py-1 rounded bg-[var(--bg-panel)] font-mono text-[10.5px]">
                      <span className="truncate">{c.name}</span>
                      <span className="text-[var(--text-muted)]">{c.type} {c.nullable ? 'NULL' : 'NN'}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedEntity.relationships.length > 0 && (
                <div>
                  <div className="font-semibold mb-1.5">Relationships ({selectedEntity.relationships.length})</div>
                  <div className="space-y-1">
                    {selectedEntity.relationships.map((r, i) => (
                      <div key={i} className="p-2 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[10.5px]">
                        <div>{r.column} → {r.targetTable}.{r.targetColumn}</div>
                        <div className={r.kind === 'declared_fk' ? 'text-emerald-400' : 'text-amber-400'}>
                          {r.kind === 'declared_fk' ? 'Declared Foreign Key' : 'Inferred via Query'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedEntity.migrationFile && (
                <div className="p-2 rounded bg-[var(--bg-panel)] font-mono text-[10.5px] text-[var(--text-muted)] break-all">
                  Source: {selectedEntity.migrationFile}
                </div>
              )}
            </>
          ) : (
            <div className="text-[var(--text-muted)]">Select a table in the ERD to inspect columns and relationships.</div>
          )}
        </aside>
      </div>
    </div>
  );
}
