import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ArchitectureLayer,
  ComponentCategory,
  EvidenceConfidence,
  ImplementationStatus,
} from '../types/architecture';

export type InspectorTab =
  | 'overview'
  | 'responsibilities'
  | 'connections'
  | 'data'
  | 'api'
  | 'source'
  | 'failure'
  | 'workflows';

export type LayoutDirection = 'RIGHT' | 'DOWN';
export type SemanticZoomLevel = 'auto' | 1 | 2 | 3;

interface SavedNodePosition {
  x: number;
  y: number;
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

  semanticZoomMode: SemanticZoomLevel;
  currentViewportZoom: number;
  focusMode: boolean;
  showMinimap: boolean;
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
  setInspectorTab: (tab: InspectorTab) => void;

  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;

  toggleLayer: (layer: ArchitectureLayer) => void;
  toggleCategory: (cat: ComponentCategory) => void;
  toggleConfidence: (conf: EvidenceConfidence) => void;
  toggleStatus: (status: ImplementationStatus) => void;
  resetFilters: () => void;

  setSemanticZoomMode: (mode: SemanticZoomLevel) => void;
  setCurrentViewportZoom: (z: number) => void;
  setFocusMode: (v: boolean) => void;
  setShowMinimap: (v: boolean) => void;
  setShowEdgeLabels: (v: boolean) => void;
  setLayoutDirection: (dir: LayoutDirection) => void;
  toggleGroupCollapsed: (groupId: string) => void;
  saveCurrentLayout: (name: string, positions: Record<string, SavedNodePosition>) => void;
  deleteSavedLayout: (name: string) => void;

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
    (set) => ({
      theme: 'dark',
      sidebarCollapsed: false,
      mobileNavOpen: false,
      inspectorOpen: true,
      inspectorWidth: 380,
      inspectorTab: 'overview',

      selectedNodeId: 'api-core',
      selectedEdgeId: null,
      selectedNodeIds: ['api-core'],

      activeLayers: ALL_LAYERS,
      activeCategories: ALL_CATEGORIES,
      activeConfidences: ALL_CONFIDENCES,
      activeStatuses: ALL_STATUSES,

      semanticZoomMode: 'auto',
      currentViewportZoom: 0.9,
      focusMode: false,
      showMinimap: true,
      showEdgeLabels: true,
      layoutDirection: 'RIGHT',
      collapsedGroupIds: [],
      savedLayouts: {},
      activeLayoutName: 'ELK Default',

      commandPaletteOpen: false,
      recentSearches: [],
      reducedMotion: false,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
      setInspectorWidth: (w) => set({ inspectorWidth: Math.min(560, Math.max(280, w)) }),
      setInspectorTab: (inspectorTab) => set({ inspectorTab }),

      selectNode: (id) =>
        set({
          selectedNodeId: id,
          selectedEdgeId: null,
          selectedNodeIds: id ? [id] : [],
          inspectorOpen: id ? true : false,
        }),
      selectEdge: (id) =>
        set({
          selectedEdgeId: id,
          selectedNodeId: null,
          inspectorOpen: id ? true : false,
          inspectorTab: id ? 'connections' : 'overview',
        }),
      setSelectedNodeIds: (ids) =>
        set({
          selectedNodeIds: ids,
          selectedNodeId: ids.length === 1 ? ids[0] : ids[0] ?? null,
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
        }),

      setSemanticZoomMode: (semanticZoomMode) => set({ semanticZoomMode }),
      setCurrentViewportZoom: (currentViewportZoom) => set({ currentViewportZoom }),
      setFocusMode: (focusMode) => set({ focusMode }),
      setShowMinimap: (showMinimap) => set({ showMinimap }),
      setShowEdgeLabels: (showEdgeLabels) => set({ showEdgeLabels }),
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
          return { savedLayouts: copy, activeLayoutName: 'ELK Default' };
        }),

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
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        inspectorWidth: state.inspectorWidth,
        showMinimap: state.showMinimap,
        showEdgeLabels: state.showEdgeLabels,
        layoutDirection: state.layoutDirection,
        savedLayouts: state.savedLayouts,
        recentSearches: state.recentSearches,
        reducedMotion: state.reducedMotion,
      }),
    }
  )
);
