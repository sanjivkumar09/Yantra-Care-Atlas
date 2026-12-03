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
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Crosshair,
  Eye,
  Filter,
  Home,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { AtlasEdge, type AtlasFlowEdgeData } from '../../graph/edges/AtlasEdge';
import {
  AtlasNodeCard,
  C4ZoneBandNode,
  type AtlasFlowNodeData,
  type C4ZoneBandData,
} from '../../graph/nodes/AtlasNodeCard';
import {
  computeElkLayout,
  computeOverviewZoneLayout,
  OVERVIEW_C4_ZONES_RIGHT,
} from '../../lib/elkLayout';
import {
  computeUpstreamDownstream,
  filterArchitectureGraph,
  OVERVIEW_GROUP_MEMBERS,
  resolveEffectiveZoomTier,
  resolveNodeNavigationTarget,
} from '../../lib/graphUtils';
import {
  useAtlasStore,
  type DetailLevel,
  type ViewportSnapshot,
} from '../../stores/useAtlasStore';
import type { ArchitectureLayer } from '../../types/architecture';

const nodeTypes = { atlasNode: AtlasNodeCard, c4Zone: C4ZoneBandNode };
const edgeTypes = { atlasEdge: AtlasEdge };

const LAYER_LABELS: { id: ArchitectureLayer; label: string; color: string }[] = [
  { id: 'customer', label: 'Customer', color: '#0EA5E9' },
  { id: 'technician', label: 'Technician', color: '#F97316' },
  { id: 'admin', label: 'Admin/TEMS', color: '#6366F1' },
  { id: 'erp', label: 'ERP/Store', color: '#14B8A6' },
  { id: 'backend', label: 'Backend', color: '#2563EB' },
  { id: 'data', label: 'Data/Cache', color: '#10B981' },
  { id: 'infra', label: 'Infra', color: '#64748B' },
  { id: 'external', label: 'External', color: '#A855F7' },
];

const DETAIL_OPTIONS: { id: DetailLevel; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'modules', label: 'Modules' },
  { id: 'technical', label: 'Technical Detail' },
];

function getNodeReadableLabel(id: string): string {
  if (id === 'group-infra') return 'Edge & Hosting';
  if (id === 'group-external') return 'External Services';
  return atlasSnapshot.nodes.find((n) => n.id === id)?.name || id;
}

function ArchitectureCanvasInner() {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { fitView, zoomIn, zoomOut, setCenter, getNodes, getViewport, setViewport } =
    useReactFlow();

  const {
    theme,
    selectedNodeId,
    selectedEdgeId,
    selectedNodeIds,
    selectNode,
    selectEdge,
    setSelectedNodeIds,
    clearSelection,
    activeLayers,
    activeCategories,
    activeConfidences,
    activeStatuses,
    toggleLayer,
    toggleConfidence,
    toggleStatus,
    resetFilters,
    detailLevel,
    setDetailLevel,
    autoSemanticZoom,
    setAutoSemanticZoom,
    semanticZoomMode,
    currentViewportZoom,
    setCurrentViewportZoom,
    activeSubsystemId,
    navHistory,
    forwardHistory,
    drillIntoSubsystem,
    navigateBack,
    navigateForward,
    navigateToRoot,
    focusMode,
    setFocusMode,
    showMinimap,
    setShowMinimap,
    edgeLabelMode,
    setEdgeLabelMode,
    showEdgeLabels,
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [layoutNameInput, setLayoutNameInput] = useState('');
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const [hasManualDirection, setHasManualDirection] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveDirection = isMobileViewport && !hasManualDirection ? 'DOWN' : layoutDirection;

  // Persist user-dragged node positions across selection, zoom, and inspector toggles
  const manualPositionsRef = useRef<Record<string, { x: number; y: number }>>({});
  const pendingViewportRestoreRef = useRef<ViewportSnapshot | null>(null);
  const pendingFocusNodeIdRef = useRef<string | null>(null);
  const shouldFitAfterLayoutRef = useRef<boolean>(true);
  const lastStructureKeyRef = useRef<string>('');

  const effectiveZoomTier = autoSemanticZoom
    ? resolveEffectiveZoomTier(semanticZoomMode, currentViewportZoom)
    : detailLevel === 'overview'
      ? 1
      : detailLevel === 'modules'
        ? 2
        : 4;

  const isOverviewMode =
    !activeSubsystemId && (detailLevel === 'overview' || (autoSemanticZoom && effectiveZoomTier === 1));

  const childCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of atlasSnapshot.nodes) {
      if (n.parentId) {
        counts.set(n.parentId, (counts.get(n.parentId) || 0) + 1);
      }
    }
    for (const [gid, members] of Object.entries(OVERVIEW_GROUP_MEMBERS)) {
      counts.set(gid, members.length);
    }
    return counts;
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
        overviewContextMode: isOverviewMode,
        activeSubsystemId,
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
      isOverviewMode,
      activeSubsystemId,
    ]
  );

  const trace = useMemo(
    () => computeUpstreamDownstream(selectedNodeId, filtered.edges),
    [selectedNodeId, filtered.edges]
  );

  const handleDrillDown = useCallback(
    (id: string) => {
      const hasChildren = (childCountMap.get(id) || 0) > 0;
      if (!hasChildren) return;
      const vp = getViewport();
      shouldFitAfterLayoutRef.current = true;
      drillIntoSubsystem(id, vp);
    },
    [childCountMap, drillIntoSubsystem, getViewport]
  );

  const handleBack = useCallback(() => {
    const prev = navigateBack();
    if (prev?.viewport) {
      pendingViewportRestoreRef.current = prev.viewport;
      shouldFitAfterLayoutRef.current = false;
    } else {
      shouldFitAfterLayoutRef.current = true;
    }
  }, [navigateBack]);

  // Center viewport using actual rendered dimensions when a search result requests focus
  const centerNodeWithMeasuredSize = useCallback(
    (nodeId: string) => {
      const target = getNodes().find((n) => n.id === nodeId);
      if (!target) return false;
      const w = target.measured?.width ?? 236;
      const h = target.measured?.height ?? 84;
      setCenter(target.position.x + w / 2, target.position.y + h / 2, {
        zoom: Math.max(0.85, Math.min(1.15, getViewport().zoom)),
        duration: 280,
      });
      return true;
    },
    [getNodes, getViewport, setCenter]
  );

  // Build initial structure & run layout ONLY when graph topology / mode / direction / reset changes
  const structureKey = useMemo(() => {
    const nodeIdsKey = filtered.nodes.map((n) => n.id).sort().join(',');
    const edgeIdsKey = filtered.edges.map((e) => e.id).sort().join(',');
    return `${isOverviewMode ? 'ov' : detailLevel}|${activeSubsystemId ?? 'root'}|${effectiveDirection}|${layoutVersion}|${nodeIdsKey}|${edgeIdsKey}`;
  }, [filtered.nodes, filtered.edges, isOverviewMode, detailLevel, activeSubsystemId, effectiveDirection, layoutVersion]);

  useEffect(() => {
    let cancelled = false;
    lastStructureKeyRef.current = structureKey;

    const rawNodes: Node[] = filtered.nodes.map((archNode) => ({
      id: archNode.id,
      type: 'atlasNode',
      position: manualPositionsRef.current[archNode.id] || { x: 0, y: 0 },
      selected: false,
      data: {
        archNode,
        zoomLevel: archNode.zoomLevel,
        hasChildren: (childCountMap.get(archNode.id) || 0) > 0,
        childCount: childCountMap.get(archNode.id) || 0,
        isCollapsed: collapsedGroupIds.includes(archNode.id),
        isSelected: false,
        highlightState: 'none',
        overviewMode: isOverviewMode,
        layoutDirection: effectiveDirection,
        onToggleCollapse: toggleGroupCollapsed,
        onDrillDown: handleDrillDown,
      } satisfies AtlasFlowNodeData,
    }));

    const rawEdges: Edge[] = filtered.edges.map((archEdge) => ({
      id: archEdge.id,
      source: archEdge.source,
      target: archEdge.target,
      type: 'atlasEdge',
      animated: Boolean(archEdge.animated),
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: '#64748B',
      },
      data: {
        archEdge,
        showLabel: edgeLabelMode !== 'hidden',
        labelMode: edgeLabelMode,
        isHighlighted: false,
        isDimmed: false,
      } satisfies AtlasFlowEdgeData,
    }));

    const applyPositions = (posMap: Map<string, { x: number; y: number }>) => {
      if (cancelled) return;
      const zoneNodes: Node[] =
        isOverviewMode && !activeSubsystemId && effectiveDirection === 'RIGHT'
          ? OVERVIEW_C4_ZONES_RIGHT.map((z) => ({
              id: z.id,
              type: 'c4Zone',
              position: { x: z.x, y: z.y },
              draggable: false,
              selectable: false,
              focusable: false,
              zIndex: -10,
              style: { pointerEvents: 'none' },
              data: {
                label: z.label,
                width: z.width,
                height: z.height,
              } satisfies C4ZoneBandData,
            }))
          : [];

      setNodes([
        ...zoneNodes,
        ...rawNodes.map((node) => ({
          ...node,
          position: manualPositionsRef.current[node.id] || posMap.get(node.id) || { x: 0, y: 0 },
        })),
      ]);
      setEdges(rawEdges);

      requestAnimationFrame(() => {
        if (cancelled) return;
        if (pendingFocusNodeIdRef.current) {
          const id = pendingFocusNodeIdRef.current;
          pendingFocusNodeIdRef.current = null;
          setTimeout(() => {
            if (!cancelled) centerNodeWithMeasuredSize(id);
          }, 50);
          return;
        }
        if (pendingViewportRestoreRef.current) {
          const vp = pendingViewportRestoreRef.current;
          pendingViewportRestoreRef.current = null;
          setViewport(vp, { duration: 220 });
          return;
        }
        if (shouldFitAfterLayoutRef.current) {
          shouldFitAfterLayoutRef.current = false;
          fitView({ padding: 0.14, duration: 220, maxZoom: 1.08 });
        }
      });
    };

    if (isOverviewMode && !activeSubsystemId) {
      const overviewMap = computeOverviewZoneLayout(rawNodes, effectiveDirection);
      applyPositions(overviewMap);
    } else {
      computeElkLayout(rawNodes, rawEdges, effectiveDirection).then(applyPositions);
    }

    return () => {
      cancelled = true;
    };
    // Intentionally exclude selection/highlight/edgeLabel/zoom states so selection & zoom never trigger re-layout
  }, [structureKey]);

  // Separate lightweight visual-state sync (preserves existing node positions & viewport!)
  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.type === 'c4Zone') return n;
        const archNode = (n.data as AtlasFlowNodeData).archNode;
        let highlightState: AtlasFlowNodeData['highlightState'] = 'none';
        if (selectedNodeId) {
          if (n.id === selectedNodeId) highlightState = 'selected';
          else if (trace.upstream.has(n.id)) highlightState = 'upstream';
          else if (trace.downstream.has(n.id)) highlightState = 'downstream';
          else highlightState = 'dimmed';
        }
        const isCollapsed = collapsedGroupIds.includes(n.id);
        const isSelected = selectedNodeIds.includes(n.id) || selectedNodeId === n.id;

        return {
          ...n,
          selected: isSelected,
          data: {
            ...(n.data as AtlasFlowNodeData),
            archNode,
            isCollapsed,
            isSelected,
            highlightState,
            overviewMode: isOverviewMode,
            layoutDirection: effectiveDirection,
            onToggleCollapse: toggleGroupCollapsed,
            onDrillDown: handleDrillDown,
          },
        };
      })
    );

    setEdges((prev) =>
      prev.map((e) => {
        const edgeData = e.data as AtlasFlowEdgeData | undefined;
        const archEdge = edgeData?.archEdge;
        if (!archEdge) return e;
        const isHighlighted =
          selectedEdgeId === e.id || (Boolean(selectedNodeId) && trace.connectedEdges.has(e.id));
        const isDimmed =
          (Boolean(selectedNodeId) && !trace.connectedEdges.has(e.id)) ||
          (Boolean(selectedEdgeId) && selectedEdgeId !== e.id);
        const color = isHighlighted ? '#1D6FA5' : '#64748B';

        return {
          ...e,
          selected: selectedEdgeId === e.id,
          animated: Boolean(archEdge.animated || isHighlighted),
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color,
          },
          data: {
            ...edgeData,
            archEdge,
            showLabel: edgeLabelMode !== 'hidden',
            labelMode: edgeLabelMode,
            isHighlighted,
            isDimmed,
          } satisfies AtlasFlowEdgeData,
        };
      })
    );
  }, [
    selectedNodeId,
    selectedEdgeId,
    selectedNodeIds,
    trace,
    edgeLabelMode,
    showEdgeLabels,
    collapsedGroupIds,
    isOverviewMode,
    effectiveDirection,
    toggleGroupCollapsed,
    handleDrillDown,
    setNodes,
    setEdges,
  ]);

  // Escape key clears selection & closes popovers cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearSelection();
        setFilterOpen(false);
        setViewMenuOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearSelection]);

  // Search across ALL nodes in snapshot (including hidden/collapsed internal modules)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const visibleIds = new Set(filtered.nodes.map((n) => n.id));
    return atlasSnapshot.nodes
      .filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.shortDescription.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map((n) => ({
        node: n,
        isVisibleNow: visibleIds.has(n.id),
      }));
  }, [searchQuery, filtered.nodes]);

  const handleSelectSearchNode = (nodeId: string) => {
    setSearchQuery('');
    setSearchFocused(false);
    const isCurrentlyVisible = filtered.nodes.some((n) => n.id === nodeId);
    if (isCurrentlyVisible) {
      selectNode(nodeId);
      centerNodeWithMeasuredSize(nodeId);
      return;
    }

    const navTarget = resolveNodeNavigationTarget(nodeId, atlasSnapshot.nodes);
    pendingFocusNodeIdRef.current = navTarget.focusNodeId;
    if (navTarget.targetSubsystemId) {
      drillIntoSubsystem(navTarget.targetSubsystemId, getViewport());
    } else {
      setDetailLevel(navTarget.targetDetailLevel);
    }
    setTimeout(() => selectNode(nodeId), 40);
  };

  const handleSelectionChange = useCallback(
    ({ nodes: selNodes, edges: selEdges }: OnSelectionChangeParams) => {
      if (selNodes.length === 1) {
        selectNode(selNodes[0].id);
      } else if (selNodes.length > 1) {
        setSelectedNodeIds(selNodes.map((n) => n.id));
      } else if (selEdges.length === 1) {
        selectEdge(selEdges[0].id);
      }
    },
    [selectNode, selectEdge, setSelectedNodeIds]
  );

  const handleResetView = () => {
    manualPositionsRef.current = {};
    resetFilters();
    clearSelection();
    setDetailLevel('overview');
    navigateToRoot();
    shouldFitAfterLayoutRef.current = true;
    setLayoutVersion((v) => v + 1);
  };

  const handleApplySavedLayout = (name: string) => {
    const saved = savedLayouts[name];
    if (!saved) return;
    manualPositionsRef.current = { ...saved };
    setNodes((prev) =>
      prev.map((n) => (saved[n.id] ? { ...n, position: saved[n.id] } : n))
    );
    setViewMenuOpen(false);
  };

  const handleSaveLayout = () => {
    const name = layoutNameInput.trim() || `Layout ${Object.keys(savedLayouts).length + 1}`;
    const positions: Record<string, { x: number; y: number }> = {};
    for (const n of getNodes()) {
      positions[n.id] = { x: Math.round(n.position.x), y: Math.round(n.position.y) };
    }
    saveCurrentLayout(name, positions);
    setLayoutNameInput('');
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const activeFilterCount =
    (LAYER_LABELS.length - activeLayers.length > 0 ? 1 : 0) +
    (activeConfidences.length < 3 ? 1 : 0) +
    (activeStatuses.length < 6 ? 1 : 0) +
    (focusMode ? 1 : 0);

  return (
    <div ref={containerRef} className="relative h-full w-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Clean single top toolbar */}
      <div className="shrink-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 backdrop-blur-xs px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Breadcrumbs OR Detail Level Switcher */}
        <div className="flex items-center gap-2 min-w-0">
          {activeSubsystemId ? (
            <div className="flex items-center gap-1.5 text-[12px]" data-testid="subsystem-breadcrumbs">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium"
                data-testid="breadcrumb-back-btn"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              {forwardHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    shouldFitAfterLayoutRef.current = true;
                    navigateForward();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium"
                  data-testid="breadcrumb-forward-btn"
                >
                  Forward
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  shouldFitAfterLayoutRef.current = true;
                  navigateToRoot();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                data-testid="breadcrumb-root-btn"
              >
                <Home className="w-3.5 h-3.5" />
                System Map
              </button>
              {navHistory
                .filter((h) => h.subsystemId)
                .map((h) => (
                  <React.Fragment key={h.subsystemId}>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span className="text-[var(--text-secondary)] truncate max-w-[140px]">
                      {getNodeReadableLabel(h.subsystemId!)}
                    </span>
                  </React.Fragment>
                ))}
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span className="font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
                {getNodeReadableLabel(activeSubsystemId)}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {forwardHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    shouldFitAfterLayoutRef.current = true;
                    navigateForward();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-[12px] font-medium"
                  data-testid="breadcrumb-forward-btn"
                >
                  Forward
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <div
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                role="group"
                aria-label="Architecture detail level"
              >
                {DETAIL_OPTIONS.map((opt) => {
                  const active = !autoSemanticZoom && detailLevel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        shouldFitAfterLayoutRef.current = true;
                        setAutoSemanticZoom(false);
                        setDetailLevel(opt.id);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors ${
                        active
                          ? 'bg-[var(--yc-brand)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      data-testid={`detail-level-${opt.id}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Single Integrated Search + Filter Popover + View Options */}
        <div className="flex items-center gap-2">
          {/* Integrated Search */}
          <div className="relative">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] focus-within:border-[var(--border-focus)] w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find app, service, module..."
                aria-label="Find node or module"
                data-testid="map-search-input"
                className="w-full bg-transparent text-[12px] outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim() && (
              <div
                className="absolute right-0 top-9 z-40 w-80 max-h-80 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-lg p-1.5"
                data-testid="map-search-results"
              >
                {searchResults.length === 0 ? (
                  <div className="px-3 py-3 text-[11.5px] text-[var(--text-muted)]">
                    No matching component found.
                  </div>
                ) : (
                  searchResults.map(({ node, isVisibleNow }) => (
                    <button
                      key={node.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSearchNode(node.id);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                          {node.name}
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                          {node.shortDescription}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                        {isVisibleNow ? 'Visible' : 'Open'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Filter Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setFilterOpen((v) => !v);
                setViewMenuOpen(false);
              }}
              data-testid="map-filter-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium ${
                activeFilterCount > 0 || filterOpen
                  ? 'border-[var(--yc-blue)] bg-[var(--yc-blue-soft)] text-[var(--yc-blue)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="px-1 rounded bg-[var(--yc-brand)] text-white text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 top-9 z-40 w-80 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-lg p-3 space-y-3 text-[11.5px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Architectural Zones
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetFilters();
                      shouldFitAfterLayoutRef.current = true;
                    }}
                    className="text-[11px] text-[var(--yc-blue)] hover:underline"
                  >
                    Reset all
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {LAYER_LABELS.map((l) => {
                    const active = activeLayers.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => toggleLayer(l.id)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] ${
                          active
                            ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
                            : 'opacity-45 border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: l.color }}
                        />
                        {l.label}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <div className="font-medium text-[var(--text-secondary)] mb-1.5">
                    Evidence Confidence
                  </div>
                  <div className="flex gap-1.5">
                    {(['high', 'medium', 'low'] as const).map((c) => {
                      const active = activeConfidences.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleConfidence(c)}
                          className={`px-2.5 py-1 rounded-md border capitalize ${
                            active
                              ? 'border-[var(--yc-blue)] bg-[var(--yc-blue-soft)] text-[var(--yc-blue)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <div className="font-medium text-[var(--text-secondary)] mb-1.5">
                    Implementation Status
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ['verified_implemented', 'partially_implemented', 'inferred'] as const
                    ).map((st) => {
                      const active = activeStatuses.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => toggleStatus(st)}
                          className={`px-2 py-1 rounded-md border text-[10.5px] ${
                            active
                              ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400'
                              : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Compact View Options Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setViewMenuOpen((v) => !v);
                setFilterOpen(false);
              }}
              data-testid="map-view-options-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium ${
                viewMenuOpen
                  ? 'border-[var(--yc-blue)] bg-[var(--yc-blue-soft)] text-[var(--yc-blue)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View</span>
            </button>

            {viewMenuOpen && (
              <div className="absolute right-0 top-9 z-40 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-lg p-3 space-y-2.5 text-[11.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Layout Orientation</span>
                  <div className="flex rounded-md border border-[var(--border-subtle)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        shouldFitAfterLayoutRef.current = true;
                        setHasManualDirection(true);
                        setLayoutDirection('RIGHT');
                      }}
                      className={`px-2 py-0.5 text-[11px] ${
                        effectiveDirection === 'RIGHT'
                          ? 'bg-[var(--yc-brand)] text-white'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Left → Right
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        shouldFitAfterLayoutRef.current = true;
                        setHasManualDirection(true);
                        setLayoutDirection('DOWN');
                      }}
                      className={`px-2 py-0.5 text-[11px] ${
                        effectiveDirection === 'DOWN'
                          ? 'bg-[var(--yc-brand)] text-white'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Top ↓ Down
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-[var(--text-secondary)]">Connector Labels</span>
                  <div className="flex rounded-md border border-[var(--border-subtle)] overflow-hidden">
                    {(
                      [
                        ['business', 'Business'],
                        ['technical', 'Technical'],
                        ['hidden', 'Hide'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEdgeLabelMode(m)}
                        data-testid={`label-mode-${m}`}
                        className={`px-2 py-0.5 text-[11px] ${
                          edgeLabelMode === m
                            ? 'bg-[var(--yc-brand)] text-white'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between cursor-pointer py-1">
                  <span className="text-[var(--text-secondary)]">Show minimap</span>
                  <input
                    type="checkbox"
                    checked={showMinimap}
                    onChange={(e) => setShowMinimap(e.target.checked)}
                    className="accent-[var(--yc-brand)]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer py-1">
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Eye className="w-3.5 h-3.5" />
                    Isolate selected dependencies
                  </span>
                  <input
                    type="checkbox"
                    checked={focusMode}
                    onChange={(e) => setFocusMode(e.target.checked)}
                    disabled={!selectedNodeId}
                    className="accent-[var(--yc-brand)]"
                  />
                </label>

                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Custom Node Positions
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={layoutNameInput}
                      onChange={(e) => setLayoutNameInput(e.target.value)}
                      placeholder="Snapshot name..."
                      className="flex-1 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveLayout}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--yc-brand)] text-white text-[11px]"
                    >
                      <Save className="w-3 h-3" />
                      Save
                    </button>
                  </div>
                  {Object.keys(savedLayouts).length > 0 && (
                    <div className="space-y-1 max-h-24 overflow-y-auto pt-1">
                      {Object.keys(savedLayouts).map((name) => (
                        <div key={name} className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleApplySavedLayout(name)}
                            className="text-left text-[11px] text-[var(--text-primary)] hover:text-[var(--yc-blue)] truncate flex-1"
                          >
                            {name}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSavedLayout(name)}
                            aria-label={`Delete layout ${name}`}
                            className="p-0.5 text-[var(--text-muted)] hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Graph Canvas */}
      <div className="relative flex-1 min-h-0" data-testid="architecture-canvas-container">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onSelectionChange={handleSelectionChange}
          onNodeClick={(_, node) => selectNode(node.id)}
          onNodeDoubleClick={(_, node) => handleDrillDown(node.id)}
          onNodeDragStop={(_, node) => {
            manualPositionsRef.current[node.id] = {
              x: node.position.x,
              y: node.position.y,
            };
          }}
          onEdgeClick={(_, edge) => selectEdge(edge.id)}
          onPaneClick={() => {
            clearSelection();
            setFilterOpen(false);
            setViewMenuOpen(false);
          }}
          onMoveEnd={(_, vp) => setCurrentViewportZoom(vp.zoom)}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          minZoom={0.25}
          maxZoom={2.2}
          selectionOnDrag={false}
          panOnDrag
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="var(--grid-dot)"
          />

          {showMinimap && (
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              className="!bg-[var(--bg-surface)] !border !border-[var(--border-subtle)] !rounded-lg !bottom-14"
              nodeColor="var(--yc-blue)"
            />
          )}
        </ReactFlow>

        {/* Minimal Essential Bottom Canvas Controls */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs px-2 py-1 shadow-[var(--shadow-sm)] text-[11.5px]">
            <button
              type="button"
              onClick={() => zoomIn({ duration: 150 })}
              className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
              title="Zoom in"
              aria-label="Zoom in"
              data-testid="canvas-zoom-in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[var(--text-secondary)] w-10 text-center" data-testid="canvas-zoom-readout">
              {Math.round(currentViewportZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomOut({ duration: 150 })}
              className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
              title="Zoom out"
              aria-label="Zoom out"
              data-testid="canvas-zoom-out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="h-3.5 w-px bg-[var(--border-subtle)] mx-0.5" />
            <button
              type="button"
              onClick={() => fitView({ padding: 0.14, duration: 220, maxZoom: 1.08 })}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              data-testid="canvas-fit-view"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Fit View</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              data-testid="canvas-reset-view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen canvas'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen canvas'}
              data-testid="canvas-fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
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
