import { create } from 'zustand';
import type { AxisConfig, GraphTypeId } from '../engine/types';
import { loadVersioned, saveVersioned } from '../storage/localStorage';

export interface GraphCustomisation {
  titleOverride: string;
  xAxis: Partial<AxisConfig>;
  yAxis: Partial<AxisConfig>;
  fontSize: number;
  lineThickness: number;
  pointSize: number;
  barWidthRatio: number;
  showMajorGrid: boolean;
  showMinorGrid: boolean;
  showLegend: boolean;
  showDataLabels: boolean;
  histogramUseDensity: boolean;
  smoothOgive: boolean;
  showOutliers: boolean;
  seriesColourOverride?: string;
  bgColourOverride?: string;
}

export const DEFAULT_GRAPH_CUSTOMISATION: GraphCustomisation = {
  titleOverride: '',
  xAxis: { auto: true, minorDivisions: 5 },
  yAxis: { auto: true, minorDivisions: 5 },
  fontSize: 12,
  lineThickness: 2.5,
  pointSize: 5,
  barWidthRatio: 0.65,
  showMajorGrid: true,
  showMinorGrid: true,
  showLegend: true,
  showDataLabels: false,
  histogramUseDensity: false,
  smoothOgive: false,
  showOutliers: false,
};

export interface ViewTransform {
  zoom: number;
  panX: number;
  panY: number;
}

interface GraphState {
  activeGraphType: GraphTypeId;
  customByType: Partial<Record<GraphTypeId, GraphCustomisation>>;
  view: ViewTransform;
  selectedId: string | null;
  showDataTable: boolean;
  setActiveGraphType: (type: GraphTypeId) => void;
  getCustom: (type: GraphTypeId) => GraphCustomisation;
  updateCustom: (type: GraphTypeId, patch: Partial<GraphCustomisation>) => void;
  resetCustom: (type: GraphTypeId) => void;
  setView: (patch: Partial<ViewTransform>) => void;
  resetView: () => void;
  setSelectedId: (id: string | null) => void;
  setShowDataTable: (show: boolean) => void;
}

const CUSTOM_KEY = 'svl_graph_custom';

export const useGraphStore = create<GraphState>((set, get) => ({
  activeGraphType: 'histogram',
  customByType: loadVersioned<Partial<Record<GraphTypeId, GraphCustomisation>>>(CUSTOM_KEY, {}),
  view: { zoom: 1, panX: 0, panY: 0 },
  selectedId: null,
  showDataTable: false,

  setActiveGraphType: (activeGraphType) => set({ activeGraphType, selectedId: null }),

  getCustom: (type) => ({
    ...DEFAULT_GRAPH_CUSTOMISATION,
    ...(get().customByType[type] ?? {}),
  }),

  updateCustom: (type, patch) => {
    const current = get().getCustom(type);
    const next = { ...current, ...patch };
    const updatedMap = { ...get().customByType, [type]: next };
    set({ customByType: updatedMap });
    saveVersioned(CUSTOM_KEY, updatedMap);
  },

  resetCustom: (type) => {
    const updatedMap = { ...get().customByType, [type]: { ...DEFAULT_GRAPH_CUSTOMISATION } };
    set({ customByType: updatedMap });
    saveVersioned(CUSTOM_KEY, updatedMap);
  },

  setView: (patch) => set((s) => ({ view: { ...s.view, ...patch } })),
  resetView: () => set({ view: { zoom: 1, panX: 0, panY: 0 } }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setShowDataTable: (showDataTable) => set({ showDataTable }),
}));
