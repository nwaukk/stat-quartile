import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useUiStore } from '../../state/uiStore';
import { RightPanelContent } from './RightPanel';

export function MobileBottomSheet() {
  const { mobileSheetOpen, setMobileSheetOpen, activeRightTab, setActiveRightTab } = useUiStore();

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t no-print"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <div className="flex items-center justify-between px-3 py-1.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['data', 'results', 'customise', 'explain'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveRightTab(tab);
                setMobileSheetOpen(true);
              }}
              className="px-3 py-1.5 rounded text-xs font-semibold capitalize min-h-[44px] cursor-pointer"
              style={{
                backgroundColor: mobileSheetOpen && activeRightTab === tab ? 'var(--status-info-bg)' : 'transparent',
                color: mobileSheetOpen && activeRightTab === tab ? 'var(--accent-primary)' : 'var(--text-secondary)',
              }}
            >
              {tab}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={mobileSheetOpen ? 'Collapse bottom sheet' : 'Expand bottom sheet'}
          onClick={() => setMobileSheetOpen(!mobileSheetOpen)}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
        >
          {mobileSheetOpen ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
        </button>
      </div>

      {mobileSheetOpen && (
        <div className="h-[52dvh] overflow-hidden relative">
          <button
            type="button"
            aria-label="Close bottom sheet"
            onClick={() => setMobileSheetOpen(false)}
            className="sr-only"
          >
            <X className="w-4 h-4" />
          </button>
          <RightPanelContent />
        </div>
      )}
    </div>
  );
}
