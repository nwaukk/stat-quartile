import { create } from 'zustand';
import { loadVersioned, saveVersioned } from '../storage/localStorage';

export type RightPanelTab = 'data' | 'results' | 'customise' | 'explain';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm?: () => void;
}

export interface UiState {
  navVisible: boolean;
  rightPanelVisible: boolean;
  bottomDrawerOpen: boolean;
  activeRightTab: RightPanelTab;
  mobileNavOpen: boolean;
  mobileSheetOpen: boolean;
  expandedWorkspace: boolean;
  shortcutsModalOpen: boolean;
  layoutResetCounter: number;
  toasts: ToastItem[];
  confirm: ConfirmState;
  storageWarning: string | null;
  setNavVisible: (v: boolean) => void;
  setRightPanelVisible: (v: boolean) => void;
  setBottomDrawerOpen: (v: boolean) => void;
  setActiveRightTab: (t: RightPanelTab) => void;
  setMobileNavOpen: (v: boolean) => void;
  setMobileSheetOpen: (v: boolean) => void;
  setExpandedWorkspace: (v: boolean) => void;
  setShortcutsModalOpen: (v: boolean) => void;
  restoreDefaultLayout: () => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  openConfirm: (title: string, message: string, onConfirm: () => void, confirmLabel?: string) => void;
  closeConfirm: () => void;
  setStorageWarning: (msg: string | null) => void;
}

interface PersistedLayoutFlags {
  navVisible: boolean;
  rightPanelVisible: boolean;
  bottomDrawerOpen: boolean;
}

const LAYOUT_KEY = 'svl_layout_flags';
const savedFlags = loadVersioned<PersistedLayoutFlags>(LAYOUT_KEY, {
  navVisible: true,
  rightPanelVisible: true,
  bottomDrawerOpen: false,
});

function saveFlags(s: UiState): void {
  saveVersioned<PersistedLayoutFlags>(LAYOUT_KEY, {
    navVisible: s.navVisible,
    rightPanelVisible: s.rightPanelVisible,
    bottomDrawerOpen: s.bottomDrawerOpen,
  });
}

export const useUiStore = create<UiState>((set, get) => ({
  ...savedFlags,
  activeRightTab: 'data',
  mobileNavOpen: false,
  mobileSheetOpen: false,
  expandedWorkspace: false,
  shortcutsModalOpen: false,
  layoutResetCounter: 0,
  toasts: [],
  confirm: { open: false, title: '', message: '' },
  storageWarning: null,

  setNavVisible: (navVisible) => {
    set({ navVisible });
    saveFlags(get());
  },
  setRightPanelVisible: (rightPanelVisible) => {
    set({ rightPanelVisible });
    saveFlags(get());
  },
  setBottomDrawerOpen: (bottomDrawerOpen) => {
    set({ bottomDrawerOpen });
    saveFlags(get());
  },
  setActiveRightTab: (activeRightTab) => set({ activeRightTab }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setMobileSheetOpen: (mobileSheetOpen) => set({ mobileSheetOpen }),
  setExpandedWorkspace: (expandedWorkspace) => set({ expandedWorkspace }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),

  restoreDefaultLayout: () => {
    try {
      window.localStorage.removeItem('svl_panel_group_main');
      window.localStorage.removeItem('svl_panel_group_vertical');
    } catch {
      // Ignore
    }
    set((s) => ({
      navVisible: true,
      rightPanelVisible: true,
      bottomDrawerOpen: false,
      expandedWorkspace: false,
      layoutResetCounter: s.layoutResetCounter + 1,
    }));
    saveFlags(get());
  },

  pushToast: (message, tone = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { id, message, tone }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  openConfirm: (title, message, onConfirm, confirmLabel = 'Confirm') =>
    set({ confirm: { open: true, title, message, onConfirm, confirmLabel } }),

  closeConfirm: () => set({ confirm: { open: false, title: '', message: '' } }),

  setStorageWarning: (storageWarning) => set({ storageWarning }),
}));
