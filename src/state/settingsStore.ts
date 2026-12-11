import { create } from 'zustand';
import type { QuartileMethod, SpreadMode } from '../engine/types';
import { loadVersioned, saveVersioned } from '../storage/localStorage';

export type ThemeId = 'light' | 'dark' | 'midnight' | 'high-contrast' | 'custom';
export type DisplaySize = 'compact' | 'comfortable' | 'large' | 'projection';
export type LayoutPreset =
  | 'standard'
  | 'graph-focused'
  | 'split-screen'
  | 'data-analysis'
  | 'presentation'
  | 'compact-mobile';

export interface CustomThemeColours {
  primary: string;
  accent: string;
  background: string;
  text: string;
  graphBg: string;
  gridline: string;
  highlight: string;
}

export interface SettingsState {
  theme: ThemeId;
  customColours: CustomThemeColours;
  displaySize: DisplaySize;
  uiTextScale: number;
  graphTextScale: number;
  layoutPreset: LayoutPreset;
  decimalPlaces: number;
  quartileMethod: QuartileMethod;
  spreadMode: SpreadMode;
  reduceMotion: boolean;
  showAnswers: boolean;
  curtainClosed: boolean;
  setTheme: (theme: ThemeId) => void;
  setCustomColour: (key: keyof CustomThemeColours, value: string) => void;
  setDisplaySize: (size: DisplaySize) => void;
  setUiTextScale: (scale: number) => void;
  setGraphTextScale: (scale: number) => void;
  setLayoutPreset: (preset: LayoutPreset) => void;
  setDecimalPlaces: (dp: number) => void;
  setQuartileMethod: (method: QuartileMethod) => void;
  setSpreadMode: (mode: SpreadMode) => void;
  setReduceMotion: (reduce: boolean) => void;
  setShowAnswers: (show: boolean) => void;
  setCurtainClosed: (closed: boolean) => void;
  restoreDefaults: () => void;
  replaceSettings: (partial: Partial<PersistedSettings>) => void;
}

export interface PersistedSettings {
  theme: ThemeId;
  customColours: CustomThemeColours;
  displaySize: DisplaySize;
  uiTextScale: number;
  graphTextScale: number;
  layoutPreset: LayoutPreset;
  decimalPlaces: number;
  quartileMethod: QuartileMethod;
  spreadMode: SpreadMode;
  reduceMotion: boolean;
  showAnswers: boolean;
}

const STORAGE_KEY = 'svl_settings';

export const DEFAULT_CUSTOM_COLOURS: CustomThemeColours = {
  primary: '#0072b2',
  accent: '#009e73',
  background: '#f8fafc',
  text: '#0f172a',
  graphBg: '#ffffff',
  gridline: '#cbd5e1',
  highlight: '#e69f00',
};

export const DEFAULT_PERSISTED_SETTINGS: PersistedSettings = {
  theme: 'light',
  customColours: DEFAULT_CUSTOM_COLOURS,
  displaySize: 'comfortable',
  uiTextScale: 1,
  graphTextScale: 1,
  layoutPreset: 'standard',
  decimalPlaces: 2,
  quartileMethod: 'halves-exclusive',
  spreadMode: 'population',
  reduceMotion: false,
  showAnswers: true,
};

function persist(state: SettingsState): void {
  const payload: PersistedSettings = {
    theme: state.theme,
    customColours: state.customColours,
    displaySize: state.displaySize,
    uiTextScale: state.uiTextScale,
    graphTextScale: state.graphTextScale,
    layoutPreset: state.layoutPreset,
    decimalPlaces: state.decimalPlaces,
    quartileMethod: state.quartileMethod,
    spreadMode: state.spreadMode,
    reduceMotion: state.reduceMotion,
    showAnswers: state.showAnswers,
  };
  saveVersioned(STORAGE_KEY, payload);
}

const initial = loadVersioned<PersistedSettings>(STORAGE_KEY, DEFAULT_PERSISTED_SETTINGS);

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_PERSISTED_SETTINGS,
  ...initial,
  customColours: { ...DEFAULT_CUSTOM_COLOURS, ...(initial.customColours ?? {}) },
  curtainClosed: false,

  setTheme: (theme) => {
    set({ theme });
    persist(get());
  },
  setCustomColour: (key, value) => {
    set((s) => ({ customColours: { ...s.customColours, [key]: value }, theme: 'custom' }));
    persist(get());
  },
  setDisplaySize: (displaySize) => {
    set({ displaySize });
    persist(get());
  },
  setUiTextScale: (uiTextScale) => {
    set({ uiTextScale: Math.max(0.8, Math.min(1.5, uiTextScale)) });
    persist(get());
  },
  setGraphTextScale: (graphTextScale) => {
    set({ graphTextScale: Math.max(0.8, Math.min(1.8, graphTextScale)) });
    persist(get());
  },
  setLayoutPreset: (layoutPreset) => {
    set({ layoutPreset });
    persist(get());
  },
  setDecimalPlaces: (decimalPlaces) => {
    set({ decimalPlaces: Math.max(0, Math.min(6, Math.round(decimalPlaces))) });
    persist(get());
  },
  setQuartileMethod: (quartileMethod) => {
    set({ quartileMethod });
    persist(get());
  },
  setSpreadMode: (spreadMode) => {
    set({ spreadMode });
    persist(get());
  },
  setReduceMotion: (reduceMotion) => {
    set({ reduceMotion });
    persist(get());
  },
  setShowAnswers: (showAnswers) => {
    set({ showAnswers });
    persist(get());
  },
  setCurtainClosed: (curtainClosed) => {
    set({ curtainClosed });
  },
  restoreDefaults: () => {
    set({ ...DEFAULT_PERSISTED_SETTINGS, curtainClosed: false });
    persist(get());
  },
  replaceSettings: (partial) => {
    set((s) => ({ ...s, ...partial }));
    persist(get());
  },
}));
