import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { QUARTILE_METHOD_INFO } from '../../engine/quantiles';
import type { QuartileMethod, SpreadMode } from '../../engine/types';
import { Button } from '../../components/ui/Primitives';
import {
  DEFAULT_PERSISTED_SETTINGS,
  useSettingsStore,
  type CustomThemeColours,
  type DisplaySize,
  type LayoutPreset,
  type PersistedSettings,
  type ThemeId,
} from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';

const THEMES: { id: ThemeId; label: string; desc: string }[] = [
  { id: 'light', label: 'Light Daylight', desc: 'Crisp slate-white paper surface for daytime classrooms.' },
  { id: 'dark', label: 'Dark Slate', desc: 'Low-glare charcoal canvas for dim rooms.' },
  { id: 'midnight', label: 'Midnight Contrast', desc: 'Deep navy palette tailored for evening study.' },
  { id: 'high-contrast', label: 'High Contrast (Accessibility)', desc: 'Stark black/white contrast with vivid primary accents.' },
  { id: 'custom', label: 'Custom Palette', desc: 'Configure your own classroom colours below.' },
];

const DISPLAY_SIZES: { id: DisplaySize; label: string }[] = [
  { id: 'compact', label: 'Compact (14px)' },
  { id: 'comfortable', label: 'Comfortable (16px)' },
  { id: 'large', label: 'Large (18px)' },
  { id: 'projection', label: 'Classroom Projection (20px)' },
];

const LAYOUT_PRESETS: { id: LayoutPreset; label: string; desc: string }[] = [
  { id: 'standard', label: 'Standard 3-Panel', desc: 'Navigation + Workspace + Inspector' },
  { id: 'graph-focused', label: 'Graph Focused', desc: 'Hides side panels for maximum plotting space' },
  { id: 'split-screen', label: 'Workspace & Inspector', desc: 'Hides navigation, keeps Data/Results open' },
  { id: 'data-analysis', label: 'Data Analysis', desc: 'Navigation + Workspace + Results tab' },
  { id: 'presentation', label: 'Large Text Presentation', desc: 'Projection sizing + reduced clutter' },
  { id: 'compact-mobile', label: 'Compact View', desc: 'Compact text and collapsed drawers' },
];

export function SettingsPage() {
  const settings = useSettingsStore();
  const { setNavVisible, setRightPanelVisible, setActiveRightTab, restoreDefaultLayout, pushToast, openConfirm } =
    useUiStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const applyPreset = (preset: LayoutPreset) => {
    settings.setLayoutPreset(preset);
    if (preset === 'standard') {
      restoreDefaultLayout();
      settings.setDisplaySize('comfortable');
    } else if (preset === 'graph-focused') {
      setNavVisible(false);
      setRightPanelVisible(false);
    } else if (preset === 'split-screen') {
      setNavVisible(false);
      setRightPanelVisible(true);
    } else if (preset === 'data-analysis') {
      setNavVisible(true);
      setRightPanelVisible(true);
      setActiveRightTab('results');
    } else if (preset === 'presentation') {
      setNavVisible(false);
      setRightPanelVisible(false);
      settings.setDisplaySize('projection');
    } else if (preset === 'compact-mobile') {
      settings.setDisplaySize('compact');
      setNavVisible(false);
    }
    pushToast(`Applied layout preset: ${preset}`, 'success');
  };

  const handleExportSettings = () => {
    const payload: PersistedSettings = {
      theme: settings.theme,
      customColours: settings.customColours,
      displaySize: settings.displaySize,
      uiTextScale: settings.uiTextScale,
      graphTextScale: settings.graphTextScale,
      layoutPreset: settings.layoutPreset,
      decimalPlaces: settings.decimalPlaces,
      quartileMethod: settings.quartileMethod,
      spreadMode: settings.spreadMode,
      reduceMotion: settings.reduceMotion,
      showAnswers: settings.showAnswers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'statistics-visual-lab-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Settings exported as JSON.', 'success');
  };

  const handleImportSettings = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PersistedSettings>;
      if (typeof parsed !== 'object' || parsed === null) throw new Error('Invalid JSON object');
      const validKeys = Object.keys(DEFAULT_PERSISTED_SETTINGS);
      const filtered: Partial<PersistedSettings> = {};
      for (const k of validKeys) {
        if (k in parsed) {
          (filtered as Record<string, unknown>)[k] = (parsed as Record<string, unknown>)[k];
        }
      }
      settings.replaceSettings(filtered);
      pushToast('Settings imported successfully.', 'success');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to parse settings JSON.');
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Settings, Themes &amp; Conventions</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            All visual preferences and mathematical conventions save automatically on this device.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={handleExportSettings}>
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </Button>
          <Button size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportSettings(f);
              e.target.value = '';
            }}
          />
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              openConfirm(
                'Restore default settings?',
                'Resets theme, display sizes, rounding, quartile method and layout panels back to defaults.',
                () => {
                  settings.restoreDefaults();
                  restoreDefaultLayout();
                  pushToast('Settings restored to defaults.', 'info');
                },
                'Restore Defaults',
              )
            }
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </Button>
        </div>
      </div>

      {importError && (
        <div
          className="rounded-lg border p-3 text-xs"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error)',
            color: 'var(--status-error)',
          }}
        >
          {importError}
        </div>
      )}

      {/* Themes */}
      <section
        className="rounded-xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-base font-bold">Colour Theme</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {THEMES.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => settings.setTheme(t.id)}
                className="text-left rounded-lg border p-3 cursor-pointer transition-colors"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                }}
              >
                <div className="text-xs font-bold">{t.label}</div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {t.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs font-semibold">Custom Palette Colours (auto-activates Custom theme)</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                ['primary', 'Primary Accent'],
                ['accent', 'Secondary Accent'],
                ['background', 'App Background'],
                ['text', 'Primary Text'],
                ['graphBg', 'Graph Canvas'],
                ['gridline', 'Major Gridline'],
                ['highlight', 'Highlight Marker'],
              ] as [keyof CustomThemeColours, string][]
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2 rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>{label}</span>
                <input
                  type="color"
                  value={settings.customColours[key]}
                  onChange={(e) => settings.setCustomColour(key, e.target.value)}
                  className="w-8 h-6 rounded cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Display Size & Independent Text Scales */}
      <section
        className="rounded-xl border p-4 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-base font-bold">Display Size &amp; Typography</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {DISPLAY_SIZES.map((d) => {
            const active = settings.displaySize === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => settings.setDisplaySize(d.id)}
                className="rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                }}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span>Interface Text Scale</span>
              <span className="font-mono-data">{Math.round(settings.uiTextScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.4}
              step={0.05}
              value={settings.uiTextScale}
              onChange={(e) => settings.setUiTextScale(Number(e.target.value))}
              className="w-full"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <span>Graph Text Size Scale</span>
              <span className="font-mono-data">{Math.round(settings.graphTextScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.6}
              step={0.05}
              value={settings.graphTextScale}
              onChange={(e) => settings.setGraphTextScale(Number(e.target.value))}
              className="w-full"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={settings.reduceMotion}
            onChange={(e) => settings.setReduceMotion(e.target.checked)}
          />
          <span>Reduce motion (step animations complete immediately without transitions)</span>
        </label>
      </section>

      {/* Layout Mode Presets */}
      <section
        className="rounded-xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-base font-bold">Layout Mode Presets</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {LAYOUT_PRESETS.map((p) => {
            const active = settings.layoutPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="text-left rounded-lg border p-3 cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                }}
              >
                <div className="text-xs font-bold">{p.label}</div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {p.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mathematical Conventions */}
      <section
        className="rounded-xl border p-4 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-base font-bold">Mathematical Conventions &amp; Precision</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold block">Decimal Places (display only)</span>
            <select
              value={settings.decimalPlaces}
              onChange={(e) => settings.setDecimalPlaces(Number(e.target.value))}
              className="w-full rounded border px-2.5 py-2"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            >
              {[0, 1, 2, 3, 4].map((dp) => (
                <option key={dp} value={dp}>{dp} decimal places</option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold block">Raw Quartile Method</span>
            <select
              value={settings.quartileMethod}
              onChange={(e) => settings.setQuartileMethod(e.target.value as QuartileMethod)}
              className="w-full rounded border px-2.5 py-2"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            >
              {Object.entries(QUARTILE_METHOD_INFO).map(([id, info]) => (
                <option key={id} value={id}>{info.label}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold block">Variance &amp; Standard Deviation</span>
            <select
              value={settings.spreadMode}
              onChange={(e) => settings.setSpreadMode(e.target.value as SpreadMode)}
              className="w-full rounded border px-2.5 py-2"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            >
              <option value="population">Population (divide by N)</option>
              <option value="sample">Sample (divide by N − 1)</option>
            </select>
          </label>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {QUARTILE_METHOD_INFO[settings.quartileMethod].description} Internal calculations always keep full double-precision accuracy.
        </p>
      </section>
    </div>
  );
}
