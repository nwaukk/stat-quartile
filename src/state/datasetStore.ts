import { create } from 'zustand';
import { CORE_FIXTURES, FIXTURE_G1 } from '../engine/fixtures';
import type { Dataset } from '../engine/types';
import { dbDeleteDataset, dbGetAllDatasets, dbSaveDataset } from '../storage/indexedDb';
import { loadVersioned, saveVersioned } from '../storage/localStorage';

interface HistoryEntry {
  datasets: Dataset[];
  activeId: string;
}

export interface DatasetState {
  datasets: Dataset[];
  activeId: string;
  loaded: boolean;
  past: HistoryEntry[];
  future: HistoryEntry[];
  initDatasets: () => Promise<void>;
  setActiveDataset: (id: string) => void;
  upsertDataset: (dataset: Dataset, recordHistory?: boolean) => void;
  updateActiveDataset: (updater: (current: Dataset) => Dataset, recordHistory?: boolean) => void;
  createDataset: (dataset: Dataset) => void;
  renameDataset: (id: string, name: string) => void;
  duplicateDataset: (id: string) => Dataset | null;
  deleteDataset: (id: string) => void;
  loadFixtureIntoStore: (fixture: Dataset) => void;
  replaceAllDatasets: (datasets: Dataset[]) => void;
  undo: () => void;
  redo: () => void;
}

const ACTIVE_KEY = 'svl_active_dataset_id';
const MAX_HISTORY = 100;

export const useDatasetStore = create<DatasetState>((set, get) => ({
  datasets: CORE_FIXTURES,
  activeId: loadVersioned<string>(ACTIVE_KEY, FIXTURE_G1.id),
  loaded: false,
  past: [],
  future: [],

  initDatasets: async () => {
    const stored = await dbGetAllDatasets();
    if (stored.length > 0) {
      // Ensure core fixtures remain available if not deleted, or keep stored + any missing core fixtures
      const byId = new Map<string, Dataset>();
      for (const f of CORE_FIXTURES) byId.set(f.id, f);
      for (const d of stored) byId.set(d.id, d);
      const merged = Array.from(byId.values());
      const savedActive = loadVersioned<string>(ACTIVE_KEY, FIXTURE_G1.id);
      const activeId = merged.some((d) => d.id === savedActive) ? savedActive : merged[0].id;
      set({ datasets: merged, activeId, loaded: true });
    } else {
      for (const f of CORE_FIXTURES) {
        await dbSaveDataset(f);
      }
      set({ datasets: CORE_FIXTURES, loaded: true });
    }
  },

  setActiveDataset: (id) => {
    saveVersioned(ACTIVE_KEY, id);
    set({ activeId: id });
  },

  upsertDataset: (dataset, recordHistory = true) => {
    const state = get();
    const past = recordHistory
      ? [...state.past.slice(-(MAX_HISTORY - 1)), { datasets: state.datasets, activeId: state.activeId }]
      : state.past;
    const exists = state.datasets.some((d) => d.id === dataset.id);
    const next = exists
      ? state.datasets.map((d) => (d.id === dataset.id ? dataset : d))
      : [...state.datasets, dataset];
    set({
      datasets: next,
      activeId: dataset.id,
      past,
      future: recordHistory ? [] : state.future,
    });
    saveVersioned(ACTIVE_KEY, dataset.id);
    void dbSaveDataset(dataset);
  },

  updateActiveDataset: (updater, recordHistory = true) => {
    const state = get();
    const current = state.datasets.find((d) => d.id === state.activeId);
    if (!current) return;
    const updated = { ...updater(current), updatedAt: new Date().toISOString() };
    state.upsertDataset(updated, recordHistory);
  },

  createDataset: (dataset) => {
    get().upsertDataset(dataset, true);
  },

  renameDataset: (id, name) => {
    const state = get();
    const target = state.datasets.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, name: name.trim() || target.name, updatedAt: new Date().toISOString() };
    const past = [...state.past.slice(-(MAX_HISTORY - 1)), { datasets: state.datasets, activeId: state.activeId }];
    set({
      datasets: state.datasets.map((d) => (d.id === id ? updated : d)),
      past,
      future: [],
    });
    void dbSaveDataset(updated);
  },

  duplicateDataset: (id) => {
    const state = get();
    const src = state.datasets.find((d) => d.id === id);
    if (!src) return null;
    const now = new Date().toISOString();
    const copy: Dataset = {
      ...structuredClone(src),
      id: `ds-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${src.name} (Copy)`,
      origin: 'user',
      createdAt: now,
      updatedAt: now,
    };
    state.upsertDataset(copy, true);
    return copy;
  },

  deleteDataset: (id) => {
    const state = get();
    if (state.datasets.length <= 1) return;
    const past = [...state.past.slice(-(MAX_HISTORY - 1)), { datasets: state.datasets, activeId: state.activeId }];
    const next = state.datasets.filter((d) => d.id !== id);
    const activeId = state.activeId === id ? next[0].id : state.activeId;
    set({ datasets: next, activeId, past, future: [] });
    saveVersioned(ACTIVE_KEY, activeId);
    void dbDeleteDataset(id);
  },

  loadFixtureIntoStore: (fixture) => {
    const state = get();
    const exists = state.datasets.some((d) => d.id === fixture.id);
    if (exists) {
      state.upsertDataset(structuredClone(fixture), true);
    } else {
      state.createDataset(structuredClone(fixture));
    }
  },

  replaceAllDatasets: (datasets) => {
    const list = datasets.length > 0 ? datasets : CORE_FIXTURES;
    const activeId = list[0].id;
    set({ datasets: list, activeId, past: [], future: [] });
    saveVersioned(ACTIVE_KEY, activeId);
    for (const d of list) void dbSaveDataset(d);
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const prev = state.past[state.past.length - 1];
    const newPast = state.past.slice(0, -1);
    const newFuture = [{ datasets: state.datasets, activeId: state.activeId }, ...state.future].slice(0, MAX_HISTORY);
    set({
      datasets: prev.datasets,
      activeId: prev.activeId,
      past: newPast,
      future: newFuture,
    });
    for (const d of prev.datasets) void dbSaveDataset(d);
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[0];
    const newFuture = state.future.slice(1);
    const newPast = [...state.past, { datasets: state.datasets, activeId: state.activeId }].slice(-MAX_HISTORY);
    set({
      datasets: next.datasets,
      activeId: next.activeId,
      past: newPast,
      future: newFuture,
    });
    for (const d of next.datasets) void dbSaveDataset(d);
  },
}));
