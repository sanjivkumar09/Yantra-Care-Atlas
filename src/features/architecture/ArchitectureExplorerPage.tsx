import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import {
  BookmarkPlus,
  Crosshair,
  Eye,
  Filter,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Search,
  Tag,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import { AtlasNodeCard, type AtlasFlowNodeData } from '../../graph/nodes/AtlasNodeCard';
import { computeElkLayout } from '../../lib/elkLayout';
import {
  computeUpstreamDownstream,
  filterArchitectureGraph,
  resolveEffectiveZoomTier,
} from '../../lib/graphUtils';
import { useAtlasStore } from '../../stores/useAtlasStore';
import type { ArchitectureLayer } from '../../types/architecture';

const nodeTypes = { atlasNode: AtlasNodeCard };
const edgeTypes = { atlasEdge: AtlasEdge };

const LAYER_LABELS: { id: ArchitectureLayer; label: string; color: string }[] = [
  { id: 'customer', label: 'Customer', color: '#0EA5E9' },
  { id: 'technician', label: 'Technician', color: '#F97316' },
  { id: 'admin', label: 'Admin/TEMS', color: '#6366F1' },
  { id: 'erp', label: 'ERP/Store', color: '#14B8A6' },
  { id: 'backend', label: 'Backend', color: '#1D6FA5' },
  { id: 'data', label: 'Data/Cache', color: '#10B981' },
  { id: 'infra', label: 'Infra', color: '#64748B' },
  { id: 'external', label: 'External', color: '#A855F7' },
];

function ArchitectureCanvasInner() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { fitView, zoomIn, zoomOut, setCenter, getNodes } = useReactFlow();

  const {
    theme,
    selectedNodeId,
    selectedNodeIds,
    selectNode,
    selectEdge,
    setSelectedNodeIds,
    activeLayers,
    activeCategories,
    activeConfidences,
    activeStatuses,
    toggleLayer,
    toggleConfidence,
    toggleStatus,
    resetFilters,
    semanticZoomMode,
    setSemanticZoomMode,
    currentViewportZoom,
    setCurrentViewportZoom,
    focusMode,
    setFocusMode,
    showMinimap,
    setShowMinimap,
    showEdgeLabels,
    setShowEdgeLabels,
    layoutDirection,
    setLayoutDirection,
    collapsedGroupIds,
    toggleGroupCollapsed,
    savedLayouts,
    saveCurrentLayout,
    deleteSavedLayout,
  } = useAtlasStore();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [nodeQuery, setNodeQuery] = useState('');
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [layoutNameInput, setLayoutNameInput] = useState('');

  const effectiveZoomTier = resolveEffectiveZoomTier(semanticZoomMode, currentViewportZoom);

  const parentHasChildren = useMemo(() => {
    const parents = new Set<string>();
    for (const n of atlasSnapshot.nodes) {
      if (n.parentId) parents.add(n.parentId);
    }
    return parents;
  }, []);

  const filtered = useMemo(
    () =>
      filterArchitectureGraph({
        nodes: atlasSnapshot.nodes,
        edges: atlasSnapshot.edges,
        activeLayers,
        activeCategories,
        activeConfidences,
        activeStatuses,
        effectiveZoomTier,
        collapsedGroupIds,
        focusNodeId: selectedNodeId,
        focusMode,
      }),
    [
      activeLayers,
      activeCategories,
      activeConfidences,
      activeStatuses,
      effectiveZoomTier,
      collapsedGroupIds,
      selectedNodeId,
      focusMode,
    ]
  );

  const trace = useMemo(
    () => computeUpstreamDownstream(selectedNodeId, filtered.edges),
    [selectedNodeId, filtered.edges]
  );

  // Build React Flow nodes & edges and run ELK layout whenever filtered graph or layout direction changes
  useEffect(() => {
    let cancelled = false;

    const rawNodes: Node[] = filtered.nodes.map((archNode) => {
      let highlightState: AtlasFlowNodeData['highlightState'] = 'none';
      if (selectedNodeId) {
        if (archNode.id === selectedNodeId) highlightState = 'selected';
        else if (trace.upstream.has(archNode.id)) highlightState = 'upstream';
        else if (trace.downstream.has(archNode.id)) highlightState = 'downstream';
        else highlightState = 'dimmed';
      }

      return {
        id: archNode.id,
        type: 'atlasNode',
        position: { x: 0, y: 0 },
        selected: selectedNodeIds.includes(archNode.id),
        data: {
          archNode,
          zoomLevel: archNode.zoomLevel,
          hasChildren: parentHasChildren.has(archNode.id),
          isCollapsed: collapsedGroupIds.includes(archNode.id),
          isSelected: selectedNodeId === archNode.id,
          highlightState,
          onToggleCollapse: toggleGroupCollapsed,
        } satisfies AtlasFlowNodeData,
      };
    });

    const rawEdges: Edge[] = filtered.edges.map((archEdge) => {
      const isHighlighted = trace.connectedEdges.has(archEdge.id);
      const isDimmed = Boolean(selectedNodeId && !isHighlighted);
      return {
        id: archEdge.id,
        source: archEdge.source,
        target: archEdge.target,
        type: 'atlasEdge',
        animated: Boolean(archEdge.animated || isHighlighted),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: isHighlighted ? '#38BDF8' : '#64748B',
        },
        data: {
          archEdge,
          showLabel: showEdgeLabels,
          isHighlighted,
          isDimmed,
        } satisfies AtlasFlowEdgeData,
      };
    });

    computeElkLayout(rawNodes, rawEdges, layoutDirection).then((posMap) => {
      if (cancelled) return;
      setNodes(
        rawNodes.map((n) => ({
          ...n,
          position: posMap.get(n.id) || { x: 0, y: 0 },
        }))
      );
      setEdges(rawEdges);
      requestAnimationFrame(() => {
        fitView({ padding: 0.1, duration: 200 });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    filtered.nodes.map((n) => n.id).join(','),
    filtered.edges.map((e) => e.id).join(','),
    layoutDirection,
    layoutVersion,
  ]);

  // Update visual highlight states & edge labels without re-running ELK layout
  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => {
        const d = n.data as AtlasFlowNodeData;
        let highlightState: AtlasFlowNodeData['highlightState'] = 'none';
        if (selectedNodeId) {
          if (n.id === selectedNodeId) highlightState = 'selected';
          else if (trace.upstream.has(n.id)) highlightState = 'upstream';
          else if (trace.downstream.has(n.id)) highlightState = 'downstream';
          else highlightState = 'dimmed';
        }
        return {
          ...n,
          selected: selectedNodeIds.includes(n.id),
          data: {
            ...d,
            isCollapsed: collapsedGroupIds.includes(n.id),
            isSelected: selectedNodeId === n.id,
            highlightState,
          },
        };
      })
    );

    setEdges((prev) =>
      prev.map((e) => {
        const d = e.data as AtlasFlowEdgeData;
        const isHighlighted = trace.connectedEdges.has(e.id);
        const isDimmed = Boolean(selectedNodeId && !isHighlighted);
        return {
          ...e,
          animated: Boolean(d.archEdge?.animated || isHighlighted),
          data: {
            ...d,
            showLabel: showEdgeLabels,
            isHighlighted,
            isDimmed,
          },
        };
      })
    );
  }, [selectedNodeId, selectedNodeIds, trace, showEdgeLabels, collapsedGroupIds, setNodes, setEdges]);

  const handleSelectionChange = useCallback(
    ({ nodes: selNodes }: OnSelectionChangeParams) => {
      if (selNodes.length > 0) {
        setSelectedNodeIds(selNodes.map((n) => n.id));
      }
    },
    [setSelectedNodeIds]
  );

  const handleSearchFocus = (id: string) => {
    selectNode(id);
    const target = getNodes().find((n) => n.id === id);
    if (target) {
      setCenter(target.position.x + 130, target.position.y + 50, { zoom: 1.05, duration: 400 });
    }
  };

  const quickSearchMatches = useMemo(() => {
    const q = nodeQuery.trim().toLowerCase();
    if (!q) return [];
    return filtered.nodes.filter(
      (n) => n.name.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [nodeQuery, filtered.nodes]);

  const handleSaveLayout = () => {
    const name = layoutNameInput.trim() || `Custom ${Object.keys(savedLayouts).length + 1}`;
    const positions: Record<string, { x: number; y: number }> = {};
    for (const n of getNodes()) {
      positions[n.id] = { x: n.position.x, y: n.position.y };
    }
    saveCurrentLayout(name, positions);
    setLayoutNameInput('');
  };

  const handleLoadLayout = (name: string) => {
    const pos = savedLayouts[name];
    if (!pos) return;
    setNodes((prev) =>
      prev.map((n) => (pos[n.id] ? { ...n, position: pos[n.id] } : n))
    );
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  return (
    <div ref={containerRef} className="flex-1 flex flex-col min-h-0 relative bg-[var(--bg-app)]">
      {/* Top Graph Control Strip */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex flex-wrap items-center gap-1.5">
          {LAYER_LABELS.map((l) => {
            const active = activeLayers.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => toggleLayer(l.id)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  active
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] border-[var(--border-strong)]'
                    : 'bg-transparent text-[var(--text-muted)] border-transparent opacity-55 hover:opacity-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: l.color }} />
                {l.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {/* Semantic Zoom Selector */}
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-[11px]">
            {(['auto', 1, 2, 3] as const).map((mode) => (
              <button
                key={String(mode)}
                type="button"
                onClick={() => setSemanticZoomMode(mode)}
                title={
                  mode === 'auto'
                    ? 'Automatic semantic zoom'
                    : mode === 1
                      ? 'L1: Applications & Subsystems'
                      : mode === 2
                        ? 'L2: Modules & Services'
                        : 'L3: Workers, Jobs & Details'
                }
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  semanticZoomMode === mode
                    ? 'bg-[var(--bg-surface)] text-[#0EA5E9] font-semibold shadow-2xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mode === 'auto' ? `Auto (L${effectiveZoomTier})` : `L${mode}`}
              </button>
            ))}
          </div>

          {/* Inline Node Search */}
          <div className="relative">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <input
                value={nodeQuery}
                onChange={(e) => setNodeQuery(e.target.value)}
                placeholder="Focus node..."
                className="w-28 sm:w-36 bg-transparent text-xs outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                data-testid="graph-node-search"
              />
            </div>
            {quickSearchMatches.length > 0 && (
              <div className="absolute right-0 mt-1 w-64 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl z-40 p-1">
                {quickSearchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      handleSearchFocus(m.id);
                      setNodeQuery('');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[var(--bg-hover)] text-xs"
                  >
                    <div className="font-medium text-[var(--text-primary)]">{m.name}</div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)]">{m.layer} · L{m.zoomLevel}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFocusMode(!focusMode)}
            title="Isolate upstream & downstream dependencies of selected node"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium ${
              focusMode
                ? 'bg-[#0EA5E9]/15 border-[#0EA5E9] text-[#0EA5E9]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Focus</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium ${
              filterDrawerOpen
                ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>
      </div>

      {/* Expandable Filter & Saved Layouts Bar */}
      {filterDrawerOpen && (
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs z-20">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Confidence:</span>
              {(['high', 'medium', 'low'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleConfidence(c)}
                  className={`px-2 py-0.5 rounded border text-[11px] ${
                    activeConfidences.includes(c)
                      ? 'bg-[var(--bg-surface)] border-[#0EA5E9]/50 text-[var(--text-primary)]'
                      : 'opacity-50 border-[var(--border-subtle)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Status:</span>
              {(['verified_implemented', 'partially_implemented', 'inferred'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleStatus(st)}
                  className={`px-2 py-0.5 rounded border text-[11px] ${
                    activeStatuses.includes(st)
                      ? 'bg-[var(--bg-surface)] border-emerald-500/50 text-[var(--text-primary)]'
                      : 'opacity-50 border-[var(--border-subtle)]'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] text-[#0EA5E9] hover:underline"
            >
              Reset all filters
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              value={layoutNameInput}
              onChange={(e) => setLayoutNameInput(e.target.value)}
              placeholder="Layout name..."
              className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] w-28 outline-none"
            />
            <button
              type="button"
              onClick={handleSaveLayout}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[#0EA5E9] text-[11px]"
            >
              <Save className="w-3 h-3" /> Save Layout
            </button>
            {Object.keys(savedLayouts).map((name) => (
              <div key={name} className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <button
                  type="button"
                  onClick={() => handleLoadLayout(name)}
                  className="px-2 py-0.5 text-[11px] hover:text-[#0EA5E9] inline-flex items-center gap-1"
                >
                  <BookmarkPlus className="w-3 h-3" /> {name}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedLayout(name)}
                  aria-label={`Delete layout ${name}`}
                  className="px-1 py-0.5 text-[var(--text-muted)] hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main React Flow Canvas */}
      <div className="flex-1 min-h-0 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_e, node) => selectNode(node.id)}
          onEdgeClick={(_e, edge) => selectEdge(edge.id)}
          onPaneClick={() => {
            if (!focusMode) selectNode(null);
          }}
          onSelectionChange={handleSelectionChange}
          onMoveEnd={(_e, viewport) => setCurrentViewportZoom(viewport.zoom)}
          fitView
          fitViewOptions={{ padding: 0.16 }}
          minZoom={0.22}
          maxZoom={2.2}
          selectionOnDrag
          panOnDrag={[1, 2]}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--grid-dot)" />
          {showMinimap && (
            <MiniMap
              pannable
              zoomable
              bgColor={theme === 'dark' ? '#11161d' : '#ffffff'}
              maskColor={theme === 'dark' ? 'rgba(11, 15, 20, 0.75)' : 'rgba(241, 245, 249, 0.72)'}
              nodeColor={(n) => {
                const layer = (n.data as AtlasFlowNodeData)?.archNode?.layer;
                return LAYER_LABELS.find((l) => l.id === layer)?.color || '#64748B';
              }}
            />
          )}
        </ReactFlow>

        {/* Legend Overlay */}
        <div className="hidden sm:flex items-center gap-3 absolute top-3 left-3 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-xs text-[10.5px] text-[var(--text-secondary)] pointer-events-none">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" /> Selected
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Upstream
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Downstream
          </span>
          <span className="font-mono text-[var(--text-muted)]">
            {filtered.nodes.length} nodes · {filtered.edges.length} edges
          </span>
        </div>
      </div>

      {/* Bottom Toolbar */}
      <div
        className="shrink-0 h-10 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 flex items-center justify-between gap-2 text-xs z-20 no-print"
        data-testid="graph-bottom-toolbar"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => zoomOut({ duration: 200 })}
            aria-label="Zoom out"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] w-11 text-center text-[var(--text-primary)]">
            {Math.round(currentViewportZoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomIn({ duration: 200 })}
            aria-label="Zoom in"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.16, duration: 300 })}
            className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[11px]"
          >
            Fit View
          </button>
          <button
            type="button"
            onClick={() => {
              setLayoutVersion((v) => v + 1);
              setTimeout(() => fitView({ padding: 0.16, duration: 300 }), 120);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)] text-[11px]"
          >
            <RotateCcw className="w-3 h-3" /> Reset Layout
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLayoutDirection(layoutDirection === 'RIGHT' ? 'DOWN' : 'RIGHT')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px]"
          >
            <Layers className="w-3 h-3" /> {layoutDirection === 'RIGHT' ? 'LR Flow' : 'TB Flow'}
          </button>
          <button
            type="button"
            onClick={() => setShowEdgeLabels(!showEdgeLabels)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] ${
              showEdgeLabels
                ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
            }`}
          >
            <Tag className="w-3 h-3" /> Labels
          </button>
          <button
            type="button"
            onClick={() => setShowMinimap(!showMinimap)}
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] ${
              showMinimap
                ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
            }`}
          >
            <Eye className="w-3 h-3" /> Minimap
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen canvas"
            className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <span className="hidden md:inline-block pl-2 border-l border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-muted)]">
            {selectedNodeIds.length} selected
          </span>
        </div>
      </div>
    </div>
  );
}

export function ArchitectureExplorerPage() {
  return (
    <ReactFlowProvider>
      <ArchitectureCanvasInner />
    </ReactFlowProvider>
  );
}
