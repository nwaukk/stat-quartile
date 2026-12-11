import { create } from 'zustand';
import {
  type AnnotationObject,
  dbGetAllAnnotations,
  dbSaveAnnotationLayer,
  type StoredAnnotationLayer,
} from '../storage/indexedDb';

export type AnnotationTool =
  | 'pointer'
  | 'select'
  | 'pencil'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'ellipse'
  | 'text'
  | 'eraser'
  | 'laser';

interface LayerMemory {
  objects: AnnotationObject[];
  visible: boolean;
  past: AnnotationObject[][];
  future: AnnotationObject[][];
}

export interface AnnotationState {
  activeTool: AnnotationTool;
  penColour: string;
  highlightColour: string;
  thickness: number;
  opacity: number;
  fontSize: number;
  arrowStyle: 'single' | 'double';
  toolbarOpen: boolean;
  layers: Record<string, LayerMemory>;
  initAnnotations: () => Promise<void>;
  setTool: (tool: AnnotationTool) => void;
  setOption: (patch: Partial<Pick<AnnotationState, 'penColour' | 'highlightColour' | 'thickness' | 'opacity' | 'fontSize' | 'arrowStyle'>>) => void;
  setToolbarOpen: (open: boolean) => void;
  getLayer: (key: string) => LayerMemory;
  addObject: (key: string, obj: AnnotationObject) => void;
  updateObject: (key: string, id: string, patch: Partial<AnnotationObject>) => void;
  removeObject: (key: string, id: string) => void;
  clearLayer: (key: string) => void;
  toggleLayerVisibility: (key: string) => void;
  undoLayer: (key: string) => void;
  redoLayer: (key: string) => void;
  replaceAllLayers: (layers: StoredAnnotationLayer[]) => void;
}

const EMPTY_LAYER: LayerMemory = { objects: [], visible: true, past: [], future: [] };

function persistLayer(layerKey: string, layer: LayerMemory): void {
  void dbSaveAnnotationLayer({
    layerKey,
    objects: layer.objects,
    visible: layer.visible,
    updatedAt: new Date().toISOString(),
  });
}

export const useAnnotationStore = create<AnnotationState>((set, get) => ({
  activeTool: 'pointer',
  penColour: '#d55e00',
  highlightColour: '#e69f00',
  thickness: 2.5,
  opacity: 0.9,
  fontSize: 14,
  arrowStyle: 'single',
  toolbarOpen: false,
  layers: {},

  initAnnotations: async () => {
    const stored = await dbGetAllAnnotations();
    const layers: Record<string, LayerMemory> = {};
    for (const item of stored) {
      layers[item.layerKey] = {
        objects: item.objects ?? [],
        visible: item.visible ?? true,
        past: [],
        future: [],
      };
    }
    set({ layers });
  },

  setTool: (activeTool) => set({ activeTool }),
  setOption: (patch) => set(patch),
  setToolbarOpen: (toolbarOpen) => set({ toolbarOpen }),

  getLayer: (key) => get().layers[key] ?? EMPTY_LAYER,

  addObject: (key, obj) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    const next: LayerMemory = {
      ...cur,
      past: [...cur.past.slice(-49), cur.objects],
      future: [],
      objects: [...cur.objects, obj],
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  updateObject: (key, id, patch) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    const next: LayerMemory = {
      ...cur,
      past: [...cur.past.slice(-49), cur.objects],
      future: [],
      objects: cur.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  removeObject: (key, id) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    const next: LayerMemory = {
      ...cur,
      past: [...cur.past.slice(-49), cur.objects],
      future: [],
      objects: cur.objects.filter((o) => o.id !== id),
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  clearLayer: (key) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    if (cur.objects.length === 0) return;
    const next: LayerMemory = {
      ...cur,
      past: [...cur.past.slice(-49), cur.objects],
      future: [],
      objects: [],
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  toggleLayerVisibility: (key) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    const next: LayerMemory = { ...cur, visible: !cur.visible };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  undoLayer: (key) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    if (cur.past.length === 0) return;
    const prev = cur.past[cur.past.length - 1];
    const next: LayerMemory = {
      ...cur,
      objects: prev,
      past: cur.past.slice(0, -1),
      future: [cur.objects, ...cur.future].slice(0, 50),
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  redoLayer: (key) => {
    const cur = get().layers[key] ?? EMPTY_LAYER;
    if (cur.future.length === 0) return;
    const nextObjs = cur.future[0];
    const next: LayerMemory = {
      ...cur,
      objects: nextObjs,
      past: [...cur.past, cur.objects].slice(-50),
      future: cur.future.slice(1),
    };
    set((s) => ({ layers: { ...s.layers, [key]: next } }));
    persistLayer(key, next);
  },

  replaceAllLayers: (stored) => {
    const layers: Record<string, LayerMemory> = {};
    for (const item of stored) {
      layers[item.layerKey] = {
        objects: item.objects,
        visible: item.visible,
        past: [],
        future: [],
      };
      void dbSaveAnnotationLayer(item);
    }
    set({ layers });
  },
}));
