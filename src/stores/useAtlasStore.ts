import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ArchitectureLayer,
  ComponentCategory,
  EvidenceConfidence,
  ImplementationStatus,
} from '../types/architecture';

export type InspectorTab = 'overview' | 'connections' | 'workflows' | 'technical';
export type LegacyInspectorTab =
  | InspectorTab
  | 'responsibilities'
  | 'data'
  | 'api'
  | 'source'
  | 'failure';

export type LayoutDirection = 'RIGHT' | 'DOWN';
export type DetailLevel = 'overview' | 'modules' | 'technical';
export type SemanticZoomLevel = 'auto' | 1 | 2 | 3 | 4;
export type EdgeLabelMode = 'business' | 'technical' | 'hidden';

export interface ViewportSnapshot {
  x: number;
  y: number;
  zoom: number;
}

export interface NavBreadcrumbEntry {
  subsystemId: string | null;
  detailLevel: DetailLevel;
  viewport?: ViewportSnapshot;
}

interface SavedNodePosition {
  x: number;
  y: number;
}

function normalizeInspectorTab(tab: LegacyInspectorTab): InspectorTab {
  if (tab === 'overview' || tab === 'connections' || tab === 'workflows' || tab === 'technical') {
    return tab;
  }
  if (tab === 'responsibilities') return 'connections';
  return 'technical';
}

interface AtlasState {
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  inspectorOpen: boolean;
  inspectorWidth: number;
  inspectorTab: InspectorTab;

  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedNodeIds: string[];

  activeLayers: ArchitectureLayer[];
  activeCategories: ComponentCategory[];
  activeConfidences: EvidenceConfidence[];
  activeStatuses: ImplementationStatus[];

  detailLevel: DetailLevel;
  autoSemanticZoom: boolean;
  semanticZoomMode: SemanticZoomLevel;
  currentViewportZoom: number;
  activeSubsystemId: string | null;
  navHistory: NavBreadcrumbEntry[];
  forwardHistory: NavBreadcrumbEntry[];
  viewportsByKey: Record<string, ViewportSnapshot>;

  focusMode: boolean;
  showMinimap: boolean;
  edgeLabelMode: EdgeLabelMode;
  showEdgeLabels: boolean;
  layoutDirection: LayoutDirection;
  collapsedGroupIds: string[];
  savedLayouts: Record<string, Record<string, SavedNodePosition>>;
  activeLayoutName: string;

  commandPaletteOpen: boolean;
  recentSearches: string[];
  reducedMotion: boolean;

  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  setMobileNavOpen: (v: boolean) => void;
  setInspectorOpen: (v: boolean) => void;
  setInspectorWidth: (w: number) => void;
  setInspectorTab: (tab: LegacyInspectorTab) => void;

  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  clearSelection: () => void;

  toggleLayer: (layer: ArchitectureLayer) => void;
  toggleCategory: (cat: ComponentCategory) => void;
  toggleConfidence: (conf: EvidenceConfidence) => void;
  toggleStatus: (status: ImplementationStatus) => void;
  resetFilters: () => void;

  setDetailLevel: (level: DetailLevel) => void;
  setAutoSemanticZoom: (v: boolean) => void;
  setSemanticZoomMode: (mode: SemanticZoomLevel) => void;
  setCurrentViewportZoom: (z: number) => void;
  drillIntoSubsystem: (subsystemId: string, currentViewport?: ViewportSnapshot) => void;
  navigateBack: () => NavBreadcrumbEntry | null;
  navigateForward: () => NavBreadcrumbEntry | null;
  navigateToRoot: () => void;
  saveViewportForKey: (key: string, viewport: ViewportSnapshot) => void;

  setFocusMode: (v: boolean) => void;
  setShowMinimap: (v: boolean) => void;
  setEdgeLabelMode: (mode: EdgeLabelMode) => void;
  setShowEdgeLabels: (v: boolean) => void;
  setLayoutDirection: (dir: LayoutDirection) => void;
  toggleGroupCollapsed: (groupId: string) => void;
  saveCurrentLayout: (name: string, positions: Record<string, SavedNodePosition>) => void;
  deleteSavedLayout: (name: string) => void;
  setActiveLayoutName: (name: string) => void;

  setCommandPaletteOpen: (v: boolean) => void;
  addRecentSearch: (q: string) => void;
  setReducedMotion: (v: boolean) => void;
}

const ALL_LAYERS: ArchitectureLayer[] = [
  'customer',
  'technician',
  'admin',
  'erp',
  'backend',
  'data',
  'infra',
  'external',
];

const ALL_CATEGORIES: ComponentCategory[] = [
  'client_app',
  'web_portal',
  'admin_tems',
  'erp_store',
  'api_gateway',
  'backend_service',
  'realtime',
  'worker_job',
  'database',
  'cache',
  'infrastructure',
  'external_service',
];

const ALL_CONFIDENCES: EvidenceConfidence[] = ['high', 'medium', 'low'];
const ALL_STATUSES: ImplementationStatus[] = [
  'verified_implemented',
  'partially_implemented',
  'planned',
  'deprecated',
  'inferred',
  'unknown',
];

export const useAtlasStore = create<AtlasState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      sidebarCollapsed: false,
      mobileNavOpen: false,
      inspectorOpen: false,
      inspectorWidth: 376,
      inspectorTab: 'overview',

      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],

      activeLayers: ALL_LAYERS,
      activeCategories: ALL_CATEGORIES,
      activeConfidences: ALL_CONFIDENCES,
      activeStatuses: ALL_STATUSES,

      detailLevel: 'overview',
      autoSemanticZoom: false,
      semanticZoomMode: 1,
      currentViewportZoom: 1,
      activeSubsystemId: null,
      navHistory: [],
      forwardHistory: [],
      viewportsByKey: {},

      focusMode: false,
      showMinimap: false,
      edgeLabelMode: 'business',
      showEdgeLabels: true,
      layoutDirection: 'RIGHT',
      collapsedGroupIds: [],
      savedLayouts: {},
      activeLayoutName: 'System Context',

      commandPaletteOpen: false,
      recentSearches: [],
      reducedMotion: false,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
      setInspectorWidth: (w) => set({ inspectorWidth: Math.min(540, Math.max(280, w)) }),
      setInspectorTab: (tab) => set({ inspectorTab: normalizeInspectorTab(tab) }),

      selectNode: (id) =>
        set({
          selectedNodeId: id,
          selectedEdgeId: null,
          selectedNodeIds: id ? [id] : [],
          inspectorOpen: Boolean(id),
        }),
      selectEdge: (id) =>
        set({
          selectedEdgeId: id,
          selectedNodeId: null,
          selectedNodeIds: [],
          inspectorOpen: Boolean(id),
          inspectorTab: id ? 'connections' : 'overview',
        }),
      setSelectedNodeIds: (ids) =>
        set({
          selectedNodeIds: ids,
          selectedNodeId: ids.length >= 1 ? ids[0] : null,
          selectedEdgeId: null,
          inspectorOpen: ids.length === 1,
        }),
      clearSelection: () =>
        set({
          selectedNodeId: null,
          selectedEdgeId: null,
          selectedNodeIds: [],
          inspectorOpen: false,
        }),

      toggleLayer: (layer) =>
        set((s) => ({
          activeLayers: s.activeLayers.includes(layer)
            ? s.activeLayers.filter((l) => l !== layer)
            : [...s.activeLayers, layer],
        })),
      toggleCategory: (cat) =>
        set((s) => ({
          activeCategories: s.activeCategories.includes(cat)
            ? s.activeCategories.filter((c) => c !== cat)
            : [...s.activeCategories, cat],
        })),
      toggleConfidence: (conf) =>
        set((s) => ({
          activeConfidences: s.activeConfidences.includes(conf)
            ? s.activeConfidences.filter((c) => c !== conf)
            : [...s.activeConfidences, conf],
        })),
      toggleStatus: (status) =>
        set((s) => ({
          activeStatuses: s.activeStatuses.includes(status)
            ? s.activeStatuses.filter((st) => st !== status)
            : [...s.activeStatuses, status],
        })),
      resetFilters: () =>
        set({
          activeLayers: ALL_LAYERS,
          activeCategories: ALL_CATEGORIES,
          activeConfidences: ALL_CONFIDENCES,
          activeStatuses: ALL_STATUSES,
          focusMode: false,
          collapsedGroupIds: [],
          activeSubsystemId: null,
          navHistory: [],
        }),

      setDetailLevel: (detailLevel) =>
        set({
          detailLevel,
          semanticZoomMode:
            detailLevel === 'overview' ? 1 : detailLevel === 'modules' ? 2 : 4,
          activeSubsystemId: null,
        }),
      setAutoSemanticZoom: (autoSemanticZoom) =>
        set((s) => ({
          autoSemanticZoom,
          semanticZoomMode: autoSemanticZoom
            ? 'auto'
            : s.detailLevel === 'overview'
              ? 1
              : s.detailLevel === 'modules'
                ? 2
                : 4,
        })),
      setSemanticZoomMode: (semanticZoomMode) =>
        set({
          semanticZoomMode,
          autoSemanticZoom: semanticZoomMode === 'auto',
          detailLevel:
            semanticZoomMode === 1
              ? 'overview'
              : semanticZoomMode === 2
                ? 'modules'
                : semanticZoomMode === 'auto'
                  ? 'overview'
                  : 'technical',
        }),
      setCurrentViewportZoom: (currentViewportZoom) => set({ currentViewportZoom }),
      drillIntoSubsystem: (subsystemId, currentViewport) =>
        set((s) => {
          const entry: NavBreadcrumbEntry = {
            subsystemId: s.activeSubsystemId,
            detailLevel: s.detailLevel,
            viewport: currentViewport,
          };
          return {
            navHistory: [...s.navHistory, entry],
            forwardHistory: [],
            activeSubsystemId: subsystemId,
            collapsedGroupIds: s.collapsedGroupIds.filter((id) => id !== subsystemId),
            selectedNodeId: null,
            selectedEdgeId: null,
            selectedNodeIds: [],
            inspectorOpen: false,
          };
        }),
      navigateBack: () => {
        const s = get();
        if (s.navHistory.length === 0) {
          if (s.activeSubsystemId) {
            const curEntry: NavBreadcrumbEntry = {
              subsystemId: s.activeSubsystemId,
              detailLevel: s.detailLevel,
            };
            set({
              forwardHistory: [curEntry, ...s.forwardHistory],
              activeSubsystemId: null,
              selectedNodeId: null,
              selectedEdgeId: null,
              selectedNodeIds: [],
              inspectorOpen: false,
            });
          }
          return null;
        }
        const prev = s.navHistory[s.navHistory.length - 1];
        const curEntry: NavBreadcrumbEntry = {
          subsystemId: s.activeSubsystemId,
          detailLevel: s.detailLevel,
        };
        set({
          navHistory: s.navHistory.slice(0, -1),
          forwardHistory: [curEntry, ...s.forwardHistory],
          activeSubsystemId: prev.subsystemId,
          detailLevel: prev.detailLevel,
          semanticZoomMode:
            prev.detailLevel === 'overview' ? 1 : prev.detailLevel === 'modules' ? 2 : 4,
          selectedNodeId: null,
          selectedEdgeId: null,
          selectedNodeIds: [],
          inspectorOpen: false,
        });
        return prev;
      },
      navigateForward: () => {
        const s = get();
        if (s.forwardHistory.length === 0) return null;
        const next = s.forwardHistory[0];
        const curEntry: NavBreadcrumbEntry = {
          subsystemId: s.activeSubsystemId,
          detailLevel: s.detailLevel,
        };
        set({
          navHistory: [...s.navHistory, curEntry],
          forwardHistory: s.forwardHistory.slice(1),
          activeSubsystemId: next.subsystemId,
          detailLevel: next.detailLevel,
          semanticZoomMode:
            next.detailLevel === 'overview' ? 1 : next.detailLevel === 'modules' ? 2 : 4,
          selectedNodeId: null,
          selectedEdgeId: null,
          selectedNodeIds: [],
          inspectorOpen: false,
        });
        return next;
      },
      navigateToRoot: () =>
        set({
          activeSubsystemId: null,
          navHistory: [],
          forwardHistory: [],
          selectedNodeId: null,
          selectedEdgeId: null,
          selectedNodeIds: [],
          inspectorOpen: false,
        }),
      saveViewportForKey: (key, viewport) =>
        set((s) => ({
          viewportsByKey: { ...s.viewportsByKey, [key]: viewport },
        })),

      setFocusMode: (focusMode) => set({ focusMode }),
      setShowMinimap: (showMinimap) => set({ showMinimap }),
      setEdgeLabelMode: (edgeLabelMode) =>
        set({ edgeLabelMode, showEdgeLabels: edgeLabelMode !== 'hidden' }),
      setShowEdgeLabels: (showEdgeLabels) =>
        set({ showEdgeLabels, edgeLabelMode: showEdgeLabels ? 'business' : 'hidden' }),
      setLayoutDirection: (layoutDirection) => set({ layoutDirection }),
      toggleGroupCollapsed: (groupId) =>
        set((s) => ({
          collapsedGroupIds: s.collapsedGroupIds.includes(groupId)
            ? s.collapsedGroupIds.filter((g) => g !== groupId)
            : [...s.collapsedGroupIds, groupId],
        })),
      saveCurrentLayout: (name, positions) =>
        set((s) => ({
          savedLayouts: { ...s.savedLayouts, [name]: positions },
          activeLayoutName: name,
        })),
      deleteSavedLayout: (name) =>
        set((s) => {
          const copy = { ...s.savedLayouts };
          delete copy[name];
          return { savedLayouts: copy, activeLayoutName: 'System Context' };
        }),
      setActiveLayoutName: (activeLayoutName) => set({ activeLayoutName }),

      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      addRecentSearch: (q) =>
        set((s) => {
          const clean = q.trim();
          if (!clean) return s;
          return {
            recentSearches: [clean, ...s.recentSearches.filter((x) => x !== clean)].slice(0, 8),
          };
        }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
    }),
    {
      name: 'yantra-care-atlas-prefs',
      version: 4,
      migrate: (persistedState: unknown, oldVersion: number) => {
        const s = (persistedState as Record<string, unknown>) || {};
        return {
          theme: (oldVersion < 3 ? 'light' : s.theme === 'dark' ? 'dark' : 'light') as
            | 'dark'
            | 'light',
          sidebarCollapsed: Boolean(s.sidebarCollapsed),
          inspectorWidth: typeof s.inspectorWidth === 'number' ? s.inspectorWidth : 376,
          edgeLabelMode: (oldVersion < 4
            ? 'business'
            : s.edgeLabelMode === 'technical' || s.edgeLabelMode === 'hidden'
              ? s.edgeLabelMode
              : 'business') as EdgeLabelMode,
          showEdgeLabels: oldVersion < 4 ? true : s.showEdgeLabels !== false,
          layoutDirection: (s.layoutDirection === 'DOWN' ? 'DOWN' : 'RIGHT') as LayoutDirection,
          savedLayouts:
            (s.savedLayouts as Record<string, Record<string, SavedNodePosition>>) || {},
          recentSearches: Array.isArray(s.recentSearches) ? (s.recentSearches as string[]) : [],
          reducedMotion: Boolean(s.reducedMotion),
          showMinimap: false,
          autoSemanticZoom: false,
          detailLevel: 'overview' as DetailLevel,
          semanticZoomMode: 1 as SemanticZoomLevel,
          inspectorOpen: false,
          selectedNodeId: null,
          selectedEdgeId: null,
          selectedNodeIds: [],
        };
      },
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        inspectorWidth: state.inspectorWidth,
        edgeLabelMode: state.edgeLabelMode,
        showEdgeLabels: state.showEdgeLabels,
        layoutDirection: state.layoutDirection,
        savedLayouts: state.savedLayouts,
        recentSearches: state.recentSearches,
        reducedMotion: state.reducedMotion,
      }),
    }
  )
);
