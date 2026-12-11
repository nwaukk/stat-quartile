import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useUiStore } from '../../state/uiStore';
import { Button } from './Primitives';

export function ToastAndDialogs() {
  const { toasts, dismissToast, confirm, closeConfirm, shortcutsModalOpen, setShortcutsModalOpen } =
    useUiStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirm.open) closeConfirm();
        if (shortcutsModalOpen) setShortcutsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirm.open, closeConfirm, shortcutsModalOpen, setShortcutsModalOpen]);

  return (
    <>
      {/* Toasts */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none no-print"
      >
        {toasts.map((t) => {
          const colours =
            t.tone === 'error'
              ? { bg: 'var(--status-error-bg)', fg: 'var(--status-error)', border: 'var(--status-error)' }
              : t.tone === 'warning'
                ? { bg: 'var(--status-warning-bg)', fg: 'var(--status-warning)', border: 'var(--status-warning)' }
                : t.tone === 'success'
                  ? { bg: 'var(--status-success-bg)', fg: 'var(--status-success)', border: 'var(--status-success)' }
                  : { bg: 'var(--bg-surface)', fg: 'var(--text-primary)', border: 'var(--border-hairline)' };

          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: colours.bg,
                color: colours.fg,
                borderColor: colours.border,
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <span>{t.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded hover:opacity-75 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm Dialog */}
      {confirm.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 no-print"
        >
          <div
            className="w-full max-w-md rounded-lg border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <h2 id="confirm-dialog-title" className="text-base font-semibold">
              {confirm.title}
            </h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {confirm.message}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={closeConfirm}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const fn = confirm.onConfirm;
                  closeConfirm();
                  fn?.();
                }}
              >
                {confirm.confirmLabel ?? 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Dialog */}
      {shortcutsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 no-print"
        >
          <div
            className="w-full max-w-md rounded-lg border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 id="shortcuts-title" className="text-base font-semibold">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                aria-label="Close shortcuts"
                onClick={() => setShortcutsModalOpen(false)}
                className="p-1.5 rounded hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Shortcuts pause automatically while typing in text fields.
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              {[
                ['[', 'Toggle navigation sidebar'],
                [']', 'Toggle right panel'],
                ['F', 'Toggle full-screen graph'],
                ['+ / -', 'Zoom graph in / out'],
                ['0', 'Reset graph view'],
                ['Space', 'Play / pause animation (Presentation)'],
                ['Left / Right', 'Previous / next step (Presentation)'],
                ['Esc', 'Exit full screen, presentation or drawers'],
                ['?', 'Open this shortcut reference'],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <dt className="font-mono-data text-xs px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}>
                    {key}
                  </dt>
                  <dd style={{ color: 'var(--text-secondary)' }}>{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
