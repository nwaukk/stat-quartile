import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Menu,
  MonitorPlay,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
} from 'lucide-react';
import { getModuleByRoute } from '../../app/modules';
import { useDatasetStore } from '../../state/datasetStore';
import { useUiStore } from '../../state/uiStore';
import { Button } from '../ui/Primitives';
import type { Breakpoint } from './useViewport';

interface TopBarProps {
  breakpoint: Breakpoint;
}

export function TopBar({ breakpoint }: TopBarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const activeMod = getModuleByRoute(location.pathname);
  const {
    navVisible,
    setNavVisible,
    rightPanelVisible,
    setRightPanelVisible,
    setMobileNavOpen,
    restoreDefaultLayout,
    setShortcutsModalOpen,
  } = useUiStore();

  const { datasets, activeId } = useDatasetStore();
  const activeDataset = datasets.find((d) => d.id === activeId);
  const isPhone = breakpoint === 'phone';

  return (
    <header
      className="flex items-center justify-between gap-3 px-3 py-2 border-b shrink-0 no-print"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Left zone: Nav toggle + Brand + History + Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        {isPhone ? (
          <Button
            size="sm"
            variant="ghost"
            aria-label="Open navigation menu"
            onClick={() => setMobileNavOpen(true)}
            className="min-h-[44px] min-w-[44px]"
          >
            <Menu className="w-5 h-5" />
          </Button>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            aria-label={navVisible ? 'Hide navigation sidebar' : 'Show navigation sidebar'}
            title="Toggle navigation ([)"
            onClick={() => setNavVisible(!navVisible)}
          >
            {navVisible ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </Button>
        )}

        <button
          type="button"
          onClick={() => navigate('/')}
          className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          Statistics Visual Lab
        </button>

        {!isPhone && (
          <>
            <div className="flex items-center gap-0.5 ml-1">
              <Button size="sm" variant="ghost" aria-label="Back" onClick={() => navigate(-1)}>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" variant="ghost" aria-label="Forward" onClick={() => navigate(1)}>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
            {activeMod && (
              <div className="hidden md:flex items-center gap-1.5 text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                <span>/</span>
                <span>{activeMod.group}</span>
                <span>/</span>
                <span className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {activeMod.title}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Right zone: Active dataset summary + layout controls + Presentation CTA */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!isPhone && activeDataset && (
          <button
            type="button"
            onClick={() => {
              useUiStore.getState().setRightPanelVisible(true);
              useUiStore.getState().setActiveRightTab('data');
            }}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs max-w-[220px] truncate cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title={`Active dataset: ${activeDataset.name}`}
          >
            <span className="truncate">{activeDataset.name}</span>
          </button>
        )}

        {!isPhone && (
          <>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Restore default layout"
              title="Restore default layout"
              onClick={restoreDefaultLayout}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              onClick={() => setShortcutsModalOpen(true)}
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={rightPanelVisible ? 'Hide right panel' : 'Show right panel'}
              title="Toggle right panel (])"
              onClick={() => setRightPanelVisible(!rightPanelVisible)}
            >
              {rightPanelVisible ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
            </Button>
          </>
        )}

        <Button
          size="sm"
          variant="primary"
          onClick={() => navigate('/teach/presentation-mode')}
          className={isPhone ? 'min-h-[44px]' : ''}
        >
          <MonitorPlay className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Present</span>
        </Button>
      </div>
    </header>
  );
}
