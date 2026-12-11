import { useMemo, useState } from 'react';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { groupedSummary } from '../../engine/groupedStats';
import { QUARTILE_METHOD_INFO } from '../../engine/quantiles';
import { rawSummary } from '../../engine/rawStats';
import type { QuartileMethod, SpreadMode } from '../../engine/types';
import { validateDataset } from '../../engine/validate';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore, type RightPanelTab } from '../../state/uiStore';
import { FormulaSteps } from '../ui/FormulaSteps';
import { Button } from '../ui/Primitives';
import { DataEditorPanel } from './DataEditorPanel';

export function RightPanelContent() {
  const { activeRightTab, setActiveRightTab } = useUiStore();
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const {
    decimalPlaces,
    quartileMethod,
    setQuartileMethod,
    spreadMode,
    setSpreadMode,
    showAnswers,
  } = useSettingsStore();

  const { activeGraphType, getCustom, updateCustom, resetCustom } = useGraphStore();
  const custom = getCustom(activeGraphType);

  const [methodNotice, setMethodNotice] = useState<string | null>(null);

  const validation = useMemo(() => (active ? validateDataset(active) : { valid: false, errors: [] }), [active]);

  const rawValues = useMemo(() => {
    if (!active) return [];
    if (active.kind === 'raw') return active.values ?? [];
    if (active.kind === 'discrete') {
      return (active.valueFrequencies ?? []).flatMap((r) =>
        Array(Math.max(0, Math.round(r.frequency))).fill(r.value),
      );
    }
    return [];
  }, [active]);

  const rawRes = useMemo(() => {
    if (!active || !validation.valid || (active.kind !== 'raw' && active.kind !== 'discrete')) return null;
    return rawSummary(rawValues, quartileMethod, spreadMode);
  }, [active, validation.valid, rawValues, quartileMethod, spreadMode]);

  const groupedTable = useMemo(() => {
    if (!active || !validation.valid || active.kind !== 'grouped') return null;
    return buildFrequencyTable(active.classes ?? []);
  }, [active, validation.valid]);

  const groupedRes = useMemo(() => {
    if (!active || !validation.valid || active.kind !== 'grouped') return null;
    return groupedSummary(active.classes ?? [], spreadMode);
  }, [active, validation.valid, spreadMode]);

  const handleMethodChange = (nextMethod: QuartileMethod) => {
    if (rawRes) {
      const nextSum = rawSummary(rawValues, nextMethod, spreadMode);
      if (nextSum) {
        const changes: string[] = [];
        if (Math.abs(nextSum.q1.value - rawRes.q1.value) > 1e-9) {
          changes.push(`Q₁ changed from ${formatNumber(rawRes.q1.value, decimalPlaces)} to ${formatNumber(nextSum.q1.value, decimalPlaces)}`);
        }
        if (Math.abs(nextSum.q3.value - rawRes.q3.value) > 1e-9) {
          changes.push(`Q₃ changed from ${formatNumber(rawRes.q3.value, decimalPlaces)} to ${formatNumber(nextSum.q3.value, decimalPlaces)}`);
        }
        if (Math.abs(nextSum.iqr.value - rawRes.iqr.value) > 1e-9) {
          changes.push(`IQR changed from ${formatNumber(rawRes.iqr.value, decimalPlaces)} to ${formatNumber(nextSum.iqr.value, decimalPlaces)}`);
        }
        setMethodNotice(changes.length > 0 ? changes.join('; ') + '.' : 'Quartiles unchanged for this dataset.');
      }
    }
    setQuartileMethod(nextMethod);
  };

  const tabs: { id: RightPanelTab; label: string }[] = [
    { id: 'data', label: 'Data' },
    { id: 'results', label: 'Results' },
    { id: 'customise', label: 'Customise' },
    { id: 'explain', label: 'Explain' },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)' }}>
      <div
        role="tablist"
        aria-label="Inspector tabs"
        className="flex border-b shrink-0 overflow-x-auto"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface-muted)' }}
      >
        {tabs.map((tab) => {
          const selected = activeRightTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveRightTab(tab.id)}
              className="flex-1 px-2.5 py-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors min-h-[40px] cursor-pointer"
              style={{
                borderColor: selected ? 'var(--accent-primary)' : 'transparent',
                color: selected ? 'var(--accent-primary)' : 'var(--text-secondary)',
                backgroundColor: selected ? 'var(--bg-surface)' : 'transparent',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {activeRightTab === 'data' && <DataEditorPanel />}

        {activeRightTab === 'results' && (
          <div className="space-y-3 text-xs">
            <div className="space-y-2 rounded-md border p-2.5" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
              <div>
                <label className="block font-semibold mb-1">Quartile Method (Raw / Discrete)</label>
                <select
                  value={quartileMethod}
                  onChange={(e) => handleMethodChange(e.target.value as QuartileMethod)}
                  className="w-full rounded border px-2 py-1 text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  {Object.entries(QUARTILE_METHOD_INFO).map(([k, info]) => (
                    <option key={k} value={k}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Variance &amp; SD</label>
                <select
                  value={spreadMode}
                  onChange={(e) => setSpreadMode(e.target.value as SpreadMode)}
                  className="w-full rounded border px-2 py-1 text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="population">Population (÷ N)</option>
                  <option value="sample">Sample (÷ (N − 1))</option>
                </select>
              </div>
              {methodNotice && (
                <div className="rounded border px-2 py-1.5" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}>
                  {methodNotice}
                </div>
              )}
            </div>

            {!showAnswers ? (
              <div className="rounded border p-3" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
                Results masked by Teacher&apos;s Show/Hide Answers control.
              </div>
            ) : !validation.valid ? (
              <div className="rounded border p-3" style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--status-error)', color: 'var(--status-error)' }}>
                {validation.errors[0]?.message}
              </div>
            ) : rawRes ? (
              <div className="space-y-2">
                <div className="font-semibold">Summary Statistics (Exact)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ['Count (n)', rawRes.count],
                    ['Sum', formatNumber(rawRes.sum.value, decimalPlaces)],
                    ['Mean', formatNumber(rawRes.mean.value, decimalPlaces)],
                    ['Median (Q₂)', formatNumber(rawRes.median.value, decimalPlaces)],
                    ['Mode', rawRes.modes.value === 'no mode' ? 'no mode' : rawRes.modes.value.map((m) => formatNumber(m, decimalPlaces)).join(', ')],
                    ['Range', formatNumber(rawRes.range.value, decimalPlaces)],
                    ['Min / Max', `${formatNumber(rawRes.min, decimalPlaces)} / ${formatNumber(rawRes.max, decimalPlaces)}`],
                    ['Q₁ / Q₃', `${formatNumber(rawRes.q1.value, decimalPlaces)} / ${formatNumber(rawRes.q3.value, decimalPlaces)}`],
                    ['IQR', formatNumber(rawRes.iqr.value, decimalPlaces)],
                    ['Variance', rawRes.variance.value === null ? 'Needs ≥ 2' : formatNumber(rawRes.variance.value, decimalPlaces)],
                    ['Std Dev', rawRes.sd.value === null ? 'Needs ≥ 2' : formatNumber(rawRes.sd.value, decimalPlaces)],
                    ['Bowley Skew', rawRes.bowleySkewness.value === null ? 'not defined' : formatNumber(rawRes.bowleySkewness.value, 4)],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>{k}</div>
                      <div className="font-mono-data font-semibold mt-0.5">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : groupedTable && groupedRes ? (
              <div className="space-y-3">
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Grouped quartiles use straight-line interpolation (estimated).
                </div>
                <div className="overflow-x-auto border rounded-md" style={{ borderColor: 'var(--border-hairline)' }}>
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                        <th className="p-1.5 text-left">Class</th>
                        <th className="p-1.5 text-left">Bounds</th>
                        <th className="p-1.5 text-right">f</th>
                        <th className="p-1.5 text-right">Mid</th>
                        <th className="p-1.5 text-right">Rel</th>
                        <th className="p-1.5 text-right">%</th>
                        <th className="p-1.5 text-right">Dens</th>
                        <th className="p-1.5 text-right">&lt;CF</th>
                        <th className="p-1.5 text-right">&gt;CF</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupedTable.value.rows.map((r) => (
                        <tr key={r.id} className="border-t font-mono-data" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="p-1.5">{r.label}</td>
                          <td className="p-1.5">{formatNumber(r.lowerBoundary, 1)}–{formatNumber(r.upperBoundary, 1)}</td>
                          <td className="p-1.5 text-right">{r.frequency}</td>
                          <td className="p-1.5 text-right">{formatNumber(r.midpoint, 2)}</td>
                          <td className="p-1.5 text-right">{formatNumber(r.relativeFrequency, 2)}</td>
                          <td className="p-1.5 text-right">{formatNumber(r.percentage, 1)}</td>
                          <td className="p-1.5 text-right">{formatNumber(r.frequencyDensity, 2)}</td>
                          <td className="p-1.5 text-right">{r.lessThanCF}</td>
                          <td className="p-1.5 text-right">{r.moreThanCF}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ['Total N', groupedRes.totalFrequency],
                    ['Est. Mean', formatNumber(groupedRes.mean.value, decimalPlaces)],
                    ['Est. Median', formatNumber(groupedRes.median.value, decimalPlaces)],
                    ['Est. Q₁ / Q₃', `${formatNumber(groupedRes.q1.value, decimalPlaces)} / ${formatNumber(groupedRes.q3.value, decimalPlaces)}`],
                    ['Est. IQR', formatNumber(groupedRes.iqr.value, decimalPlaces)],
                    ['Modal Class', groupedRes.modalClassLabel],
                    ['Est. Mode', groupedRes.mode.value === 'not defined' ? 'not defined' : formatNumber(groupedRes.mode.value, decimalPlaces)],
                    ['Approx Range', formatNumber(groupedRes.approxRange.value, decimalPlaces)],
                    ['Variance', groupedRes.variance.value === null ? 'Needs ≥ 2' : formatNumber(groupedRes.variance.value, decimalPlaces)],
                    ['Std Dev', groupedRes.sd.value === null ? 'Needs ≥ 2' : formatNumber(groupedRes.sd.value, decimalPlaces)],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>{k}</div>
                      <div className="font-mono-data font-semibold mt-0.5">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)' }}>
                Switch to a raw, discrete or grouped dataset to view summary statistics.
              </p>
            )}
          </div>
        )}

        {activeRightTab === 'customise' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Graph Appearance ({activeGraphType})</span>
              <Button size="sm" onClick={() => resetCustom(activeGraphType)}>
                Reset
              </Button>
            </div>

            <div>
              <label className="block mb-1">Title override</label>
              <input
                type="text"
                value={custom.titleOverride}
                placeholder={active?.name ?? 'Graph title'}
                onChange={(e) => updateCustom(activeGraphType, { titleOverride: e.target.value })}
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1">X label</label>
                <input
                  type="text"
                  value={custom.xAxis.label ?? ''}
                  placeholder="Auto"
                  onChange={(e) =>
                    updateCustom(activeGraphType, { xAxis: { ...custom.xAxis, label: e.target.value } })
                  }
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
              <div>
                <label className="block mb-1">Y label</label>
                <input
                  type="text"
                  value={custom.yAxis.label ?? ''}
                  placeholder="Auto"
                  onChange={(e) =>
                    updateCustom(activeGraphType, { yAxis: { ...custom.yAxis, label: e.target.value } })
                  }
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>

            <div className="rounded border p-2 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={custom.xAxis.auto !== false && custom.yAxis.auto !== false}
                  onChange={(e) =>
                    updateCustom(activeGraphType, {
                      xAxis: { ...custom.xAxis, auto: e.target.checked },
                      yAxis: { ...custom.yAxis, auto: e.target.checked },
                    })
                  }
                />
                <span>Automatic axis ranges</span>
              </label>

              {(custom.xAxis.auto === false || custom.yAxis.auto === false) && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label>X min</label>
                    <input
                      type="number"
                      value={custom.xAxis.min ?? 0}
                      onChange={(e) =>
                        updateCustom(activeGraphType, { xAxis: { ...custom.xAxis, auto: false, min: Number(e.target.value) } })
                      }
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label>X max</label>
                    <input
                      type="number"
                      value={custom.xAxis.max ?? 50}
                      onChange={(e) =>
                        updateCustom(activeGraphType, { xAxis: { ...custom.xAxis, auto: false, max: Number(e.target.value) } })
                      }
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label>Y min</label>
                    <input
                      type="number"
                      value={custom.yAxis.min ?? 0}
                      onChange={(e) =>
                        updateCustom(activeGraphType, { yAxis: { ...custom.yAxis, auto: false, min: Number(e.target.value) } })
                      }
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label>Y max</label>
                    <input
                      type="number"
                      value={custom.yAxis.max ?? 40}
                      onChange={(e) =>
                        updateCustom(activeGraphType, { yAxis: { ...custom.yAxis, auto: false, max: Number(e.target.value) } })
                      }
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label>X major step</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    value={custom.xAxis.majorStep ?? ''}
                    placeholder="Auto"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateCustom(activeGraphType, {
                        xAxis: { ...custom.xAxis, majorStep: val > 0 ? val : undefined },
                      });
                    }}
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label>Y major step</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    value={custom.yAxis.majorStep ?? ''}
                    placeholder="Auto"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateCustom(activeGraphType, {
                        yAxis: { ...custom.yAxis, majorStep: val > 0 ? val : undefined },
                      });
                    }}
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label>X minor divs</label>
                  <select
                    value={custom.xAxis.minorDivisions ?? 5}
                    onChange={(e) =>
                      updateCustom(activeGraphType, {
                        xAxis: { ...custom.xAxis, minorDivisions: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value={2}>2</option>
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                  </select>
                </div>
                <div>
                  <label>Y minor divs</label>
                  <select
                    value={custom.yAxis.minorDivisions ?? 5}
                    onChange={(e) =>
                      updateCustom(activeGraphType, {
                        yAxis: { ...custom.yAxis, minorDivisions: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value={2}>2</option>
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between">
                <span>Font size ({custom.fontSize}px)</span>
                <input
                  type="range"
                  min={10}
                  max={20}
                  value={custom.fontSize}
                  onChange={(e) => updateCustom(activeGraphType, { fontSize: Number(e.target.value) })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Line thickness ({custom.lineThickness}px)</span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={custom.lineThickness}
                  onChange={(e) => updateCustom(activeGraphType, { lineThickness: Number(e.target.value) })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Point size ({custom.pointSize}px)</span>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={custom.pointSize}
                  onChange={(e) => updateCustom(activeGraphType, { pointSize: Number(e.target.value) })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Bar width ({Math.round(custom.barWidthRatio * 100)}%)</span>
                <input
                  type="range"
                  min={0.35}
                  max={0.95}
                  step={0.05}
                  value={custom.barWidthRatio}
                  onChange={(e) => updateCustom(activeGraphType, { barWidthRatio: Number(e.target.value) })}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between gap-1 rounded border px-2 py-1" style={{ borderColor: 'var(--border-subtle)' }}>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span>Series tint</span>
                  <input
                    type="color"
                    value={custom.seriesColourOverride || '#0072B2'}
                    onChange={(e) => updateCustom(activeGraphType, { seriesColourOverride: e.target.value })}
                    className="h-5 w-6 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                {custom.seriesColourOverride && (
                  <button
                    type="button"
                    onClick={() => updateCustom(activeGraphType, { seriesColourOverride: undefined })}
                    className="text-[10px] underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 rounded border px-2 py-1" style={{ borderColor: 'var(--border-subtle)' }}>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span>Graph paper</span>
                  <input
                    type="color"
                    value={custom.bgColourOverride || '#FFFFFF'}
                    onChange={(e) => updateCustom(activeGraphType, { bgColourOverride: e.target.value })}
                    className="h-5 w-6 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                {custom.bgColourOverride && (
                  <button
                    type="button"
                    onClick={() => updateCustom(activeGraphType, { bgColourOverride: undefined })}
                    className="text-[10px] underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                ['showMajorGrid', 'Major gridlines'],
                ['showMinorGrid', 'Minor gridlines'],
                ['showLegend', 'Legend'],
                ['showDataLabels', 'Data labels'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={Boolean(custom[key as keyof typeof custom])}
                    onChange={(e) => updateCustom(activeGraphType, { [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {activeRightTab === 'explain' && (
          <div className="space-y-4">
            {rawRes ? (
              <>
                <FormulaSteps title="Mean" traced={rawRes.mean} />
                <FormulaSteps title="Median" traced={rawRes.median} />
                <FormulaSteps title="Lower Quartile (Q₁)" traced={rawRes.q1} />
              </>
            ) : groupedRes ? (
              <>
                <FormulaSteps title="Grouped Mean" traced={groupedRes.mean} />
                <FormulaSteps title="Grouped Median" traced={groupedRes.median} />
                <FormulaSteps title="Grouped Mode" traced={groupedRes.mode} />
              </>
            ) : (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Select a raw, discrete or grouped dataset to inspect step-by-step calculation traces.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
