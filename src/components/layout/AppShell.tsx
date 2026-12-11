import { useEffect, type ReactNode } from 'react';
import { PanelLeftOpen, PanelBottomOpen, PanelBottomClose, X } from 'lucide-react';
import { Group, Panel, Separator, type Layout } from 'react-resizable-panels';
import { useLocation } from 'react-router-dom';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';
import { RegionErrorBoundary } from '../ui/ErrorBoundary';
import { Button } from '../ui/Primitives';
import { ToastAndDialogs } from '../ui/ToastAndDialogs';
import { MobileBottomSheet } from './BottomSheet';
import { NavTree } from './NavTree';
import { RightPanelContent } from './RightPanel';
import { TopBar } from './TopBar';
import { useViewport } from './useViewport';

const PANEL_STORAGE_KEY = 'svl_panel_group_main';

export function AppShell({ children }: { children: ReactNode }) {
  const viewport = useViewport();
  const location = useLocation();
  const isPresentation = location.pathname === '/teach/presentation-mode';

  const {
    theme,
    customColours,
    displaySize,
    uiTextScale,
    graphTextScale,
    reduceMotion,
  } = useSettingsStore();

  const {
    navVisible,
    setNavVisible,
    rightPanelVisible,
    setRightPanelVisible,
    bottomDrawerOpen,
    setBottomDrawerOpen,
    mobileNavOpen,
    setMobileNavOpen,
    expandedWorkspace,
    layoutResetCounter,
    storageWarning,
    setShortcutsModalOpen,
  } = useUiStore();

  // Sync theme & design tokens on document root
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-display-size', displaySize);
    root.setAttribute('data-reduce-motion', String(reduceMotion));
    root.style.setProperty('--ui-text-scale', String(uiTextScale));
    root.style.setProperty('--graph-text-scale', String(graphTextScale));

    if (theme === 'custom') {
      root.style.setProperty('--accent-primary', customColours.primary);
      root.style.setProperty('--accent-secondary', customColours.accent);
      root.style.setProperty('--bg-canvas', customColours.background);
      root.style.setProperty('--bg-surface', customColours.background);
      root.style.setProperty('--text-primary', customColours.text);
      root.style.setProperty('--graph-bg', customColours.graphBg);
      root.style.setProperty('--graph-grid-major', customColours.gridline);
      root.style.setProperty('--accent-highlight', customColours.highlight);
    } else {
      const customKeys = [
        '--accent-primary',
        '--accent-secondary',
        '--bg-canvas',
        '--bg-surface',
        '--text-primary',
        '--graph-bg',
        '--graph-grid-major',
        '--accent-highlight',
      ];
      for (const k of customKeys) root.style.removeProperty(k);
    }
  }, [theme, customColours, displaySize, uiTextScale, graphTextScale, reduceMotion]);

  // Global keyboard shortcuts (disabled while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '[') {
        e.preventDefault();
        setNavVisible(!navVisible);
      } else if (e.key === ']') {
        e.preventDefault();
        setRightPanelVisible(!rightPanelVisible);
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsModalOpen(true);
      } else if (e.key === 'Escape') {
        if (mobileNavOpen) setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navVisible, rightPanelVisible, mobileNavOpen, setNavVisible, setRightPanelVisible, setMobileNavOpen, setShortcutsModalOpen]);

  if (isPresentation) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden">
        <RegionErrorBoundary regionName="Presentation Mode">{children}</RegionErrorBoundary>
        <ToastAndDialogs />
      </div>
    );
  }

  const isPhone = viewport.breakpoint === 'phone';
  const isSlimNav = viewport.breakpoint === 'laptop' && !navVisible ? false : false;

  let savedLayout: Layout | undefined;
  try {
    const raw = window.localStorage.getItem(PANEL_STORAGE_KEY);
    if (raw) savedLayout = JSON.parse(raw) as Layout;
  } catch {
    savedLayout = undefined;
  }

  const onLayoutChange = (layout: Layout) => {
    try {
      window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Ignore storage write errors
    }
  };

  return (
    <div
      className="flex flex-col h-[100dvh] w-full overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {storageWarning && (
        <div
          role="alert"
          className="px-3 py-1.5 text-xs font-medium flex items-center justify-between no-print"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            color: 'var(--status-warning)',
            borderBottom: '1px solid var(--status-warning)',
          }}
        >
          <span>{storageWarning}</span>
        </div>
      )}

      <TopBar breakpoint={viewport.breakpoint} />

      <div className="relative flex-1 min-h-0 flex flex-col">
        {isPhone ? (
          <>
            <main className="flex-1 min-h-0 overflow-y-auto pb-16">
              <RegionErrorBoundary regionName="Workspace">{children}</RegionErrorBoundary>
            </main>
            <MobileBottomSheet />

            {mobileNavOpen && (
              <div className="fixed inset-0 z-40 flex no-print">
                <div
                  className="w-72 max-w-[85vw] h-full border-r flex flex-col"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center justify-between p-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="font-display font-bold text-sm">Modules</span>
                    <button
                      type="button"
                      aria-label="Close navigation drawer"
                      onClick={() => setMobileNavOpen(false)}
                      className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0">
                    <RegionErrorBoundary regionName="Navigation">
                      <NavTree />
                    </RegionErrorBoundary>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation backdrop"
                  className="flex-1 bg-black/40"
                  onClick={() => setMobileNavOpen(false)}
                />
              </div>
            )}
          </>
        ) : (
          <Group
            key={`main-${layoutResetCounter}-${navVisible}-${rightPanelVisible}-${expandedWorkspace}`}
            orientation="horizontal"
            defaultLayout={savedLayout}
            onLayoutChanged={onLayoutChange}
            className="flex-1 min-h-0"
          >
            {navVisible && !expandedWorkspace && (
              <>
                <Panel
                  id="nav-panel"
                  defaultSize={viewport.breakpoint === 'ultrawide' ? '15%' : '20%'}
                  minSize="14%"
                  maxSize="30%"
                  collapsible
                  className="min-w-0 border-r no-print"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <RegionErrorBoundary regionName="Navigation">
                    <NavTree slim={isSlimNav} />
                  </RegionErrorBoundary>
                </Panel>
                <Separator
                  className="w-1.5 transition-colors hover:bg-sky-500/40 cursor-col-resize no-print"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                />
              </>
            )}

            <Panel
              id="workspace-panel"
              minSize={viewport.breakpoint === 'ultrawide' ? '55%' : '35%'}
              className="min-w-0 flex flex-col"
            >
              <div className="flex-1 min-h-0 overflow-y-auto">
                <RegionErrorBoundary regionName="Workspace">{children}</RegionErrorBoundary>
              </div>

              {/* Bottom Drawer */}
              <div
                className="border-t shrink-0 no-print"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between px-3 py-1">
                  <button
                    type="button"
                    onClick={() => setBottomDrawerOpen(!bottomDrawerOpen)}
                    className="flex items-center gap-1.5 text-xs font-medium py-1 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {bottomDrawerOpen ? <PanelBottomClose className="w-3.5 h-3.5" /> : <PanelBottomOpen className="w-3.5 h-3.5" />}
                    <span>Quick Reference &amp; Scratchpad</span>
                  </button>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {viewport.breakpoint} · {viewport.width}×{viewport.height}
                  </span>
                </div>
                {bottomDrawerOpen && (
                  <div className="p-3 border-t max-h-40 overflow-y-auto text-xs grid grid-cols-1 md:grid-cols-3 gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <RegionErrorBoundary regionName="Bottom Drawer">
                      <div>
                        <div className="font-semibold">Class Boundaries Rule</div>
                        <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          Contiguous classes (0–10, 10–20) use limits directly. Integer gaps (0–9, 10–19) widen by ±g/2 = ±0.5.
                        </p>
                      </div>
                      <div>
                        <div className="font-semibold">Ogive Coordinates</div>
                        <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          Less-than plots (upper boundary, CF) from (L₁, 0). More-than plots (lower boundary, ≥CF) down to (Uₖ, 0).
                        </p>
                      </div>
                      <div>
                        <div className="font-semibold">Privacy &amp; Offline</div>
                        <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          All calculations, datasets, annotations and PDFs stay locally on this device.
                        </p>
                      </div>
                    </RegionErrorBoundary>
                  </div>
                )}
              </div>
            </Panel>

            {rightPanelVisible && !expandedWorkspace && (
              <>
                <Separator
                  className="w-1.5 transition-colors hover:bg-sky-500/40 cursor-col-resize no-print"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                />
                <Panel
                  id="right-panel"
                  defaultSize={viewport.breakpoint === 'ultrawide' ? '24%' : '28%'}
                  minSize="18%"
                  maxSize="42%"
                  collapsible
                  className="min-w-0 border-l no-print"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <RegionErrorBoundary regionName="Right Panel">
                    <RightPanelContent />
                  </RegionErrorBoundary>
                </Panel>
              </>
            )}
          </Group>
        )}

        {/* Floating restore button when navigation vanishes completely */}
        {!isPhone && !navVisible && !expandedWorkspace && (
          <div className="fixed left-3 bottom-12 z-20 no-print">
            <Button
              size="sm"
              variant="primary"
              aria-label="Show navigation sidebar"
              onClick={() => setNavVisible(true)}
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
              <span>Modules</span>
            </Button>
          </div>
        )}
      </div>

      <ToastAndDialogs />
    </div>
  );
}
