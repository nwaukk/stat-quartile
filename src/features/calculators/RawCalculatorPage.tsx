import { useMemo, useState } from 'react';
import { Download, Info } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { QUARTILE_METHOD_INFO } from '../../engine/quantiles';
import { rawSummary } from '../../engine/rawStats';
import type { QuartileMethod, SpreadMode, Traced } from '../../engine/types';
import { parseRawValuesText } from '../../engine/validate';
import { FormulaSteps } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';

export function RawCalculatorPage() {
  const { datasets, activeId, updateActiveDataset } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { decimalPlaces, quartileMethod, setQuartileMethod, spreadMode, setSpreadMode, showAnswers } = useSettingsStore();
  const { pushToast } = useUiStore();

  const [rawInput, setRawInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [explainedKey, setExplainedKey] = useState<string>('mean');
  const [methodNotice, setMethodNotice] = useState<string | null>(null);

  const values = useMemo(() => {
    if (!active) return [];
    if (active.kind === 'raw') return active.values ?? [];
    if (active.kind === 'discrete') {
      return (active.valueFrequencies ?? []).flatMap((r) =>
        Array(Math.max(0, Math.round(r.frequency))).fill(r.value),
      );
    }
    return [];
  }, [active]);

  const summary = useMemo(
    () => (values.length > 0 ? rawSummary(values, quartileMethod, spreadMode) : null),
    [values, quartileMethod, spreadMode],
  );

  const handleApplyRawText = () => {
    const parsed = parseRawValuesText(rawInput);
    if (parsed.error) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    if (active?.kind === 'raw') {
      updateActiveDataset((ds) => ({ ...ds, values: parsed.values }));
      pushToast(`Updated ${active.name} (${parsed.values.length} values).`, 'success');
    } else {
      pushToast('Switch to a raw dataset in Library or Data panel to replace values directly.', 'info');
    }
  };

  const handleMethodSwitch = (nextMethod: QuartileMethod) => {
    if (summary) {
      const next = rawSummary(values, nextMethod, spreadMode);
      if (next) {
        const diffMsg: string[] = [];
        if (Math.abs(next.q1.value - summary.q1.value) > 1e-9) {
          diffMsg.push(`Q₁ changed ${formatNumber(summary.q1.value, decimalPlaces)} → ${formatNumber(next.q1.value, decimalPlaces)}`);
        }
        if (Math.abs(next.q3.value - summary.q3.value) > 1e-9) {
          diffMsg.push(`Q₃ changed ${formatNumber(summary.q3.value, decimalPlaces)} → ${formatNumber(next.q3.value, decimalPlaces)}`);
        }
        if (Math.abs(next.iqr.value - summary.iqr.value) > 1e-9) {
          diffMsg.push(`IQR changed ${formatNumber(summary.iqr.value, decimalPlaces)} → ${formatNumber(next.iqr.value, decimalPlaces)}`);
        }
        setMethodNotice(diffMsg.length > 0 ? diffMsg.join('; ') : 'Quartiles unchanged for this dataset.');
      }
    }
    setQuartileMethod(nextMethod);
  };

  const handleExportCsv = () => {
    if (!summary) return;
    const rows = [
      ['Metric', 'Value', 'Exactness', 'Notes'],
      ['Count', summary.count, 'exact', ''],
      ['Sum', summary.sum.value, 'exact', ''],
      ['Mean', summary.mean.value, 'exact', ''],
      ['Median (Q2)', summary.median.value, 'exact', ''],
      ['Mode', summary.modes.value === 'no mode' ? 'no mode' : summary.modes.value.join(' | '), 'exact', ''],
      ['Min', summary.min, 'exact', ''],
      ['Max', summary.max, 'exact', ''],
      ['Range', summary.range.value, 'exact', ''],
      ['Q1', summary.q1.value, 'exact', quartileMethod],
      ['Q3', summary.q3.value, 'exact', quartileMethod],
      ['IQR', summary.iqr.value, 'exact', quartileMethod],
      ['Variance', summary.variance.value ?? 'Needs >= 2', 'exact', spreadMode],
      ['Standard Deviation', summary.sd.value ?? 'Needs >= 2', 'exact', spreadMode],
      ['Bowley Skewness', summary.bowleySkewness.value ?? 'not defined', 'exact', summary.skewInterpretation],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(active?.name ?? 'raw-summary').replace(/\W+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const traceMap: Record<string, { title: string; traced: Traced<unknown> } | undefined> = summary
    ? {
        sum: { title: 'Sum', traced: summary.sum },
        mean: { title: 'Mean', traced: summary.mean },
        median: { title: 'Median (Q₂)', traced: summary.median },
        mode: { title: 'Mode', traced: summary.modes },
        range: { title: 'Range', traced: summary.range },
        q1: { title: 'Lower Quartile (Q₁)', traced: summary.q1 },
        q3: { title: 'Upper Quartile (Q₃)', traced: summary.q3 },
        iqr: { title: 'Interquartile Range (IQR)', traced: summary.iqr },
        variance: { title: `Variance (${spreadMode})`, traced: summary.variance },
        sd: { title: `Standard Deviation (${spreadMode})`, traced: summary.sd },
        bowley: { title: 'Bowley Skewness', traced: summary.bowleySkewness },
      }
    : {};

  const activeTrace = traceMap[explainedKey];

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Raw Data Calculator (Exact)</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Inspect exact ungrouped statistics with step-by-step KaTeX derivations and switchable quartile methods.
          </p>
        </div>
        {summary && (
          <Button size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
        )}
      </div>

      {/* Method & Spread Bar */}
      <div
        className="rounded-xl border p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <label className="font-semibold block mb-1">Quartile Method</label>
          <select
            value={quartileMethod}
            onChange={(e) => handleMethodSwitch(e.target.value as QuartileMethod)}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          >
            {Object.entries(QUARTILE_METHOD_INFO).map(([k, info]) => (
              <option key={k} value={k}>
                {info.label}
              </option>
            ))}
          </select>
          <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
            {QUARTILE_METHOD_INFO[quartileMethod].description}
          </p>
        </div>
        <div>
          <label className="font-semibold block mb-1">Variance &amp; Standard Deviation</label>
          <select
            value={spreadMode}
            onChange={(e) => setSpreadMode(e.target.value as SpreadMode)}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          >
            <option value="population">Population (divide by N)</option>
            <option value="sample">Sample (divide by N − 1)</option>
          </select>
          {methodNotice && (
            <div className="mt-1.5 flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent-primary)' }}>
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>{methodNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Paste / Quick Update Box */}
      <div
        className="rounded-xl border p-3.5 space-y-2 text-xs"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">Quick Paste / Replace Values ({active?.kind === 'raw' ? active.name : 'Select a raw dataset first'})</span>
          <span style={{ color: 'var(--text-muted)' }}>Comma, space, tab or newline separated</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={values.slice(0, 12).join(', ') || 'e.g. 12, 15, 18, 20, 22, 25'}
            className="flex-1 rounded border px-2.5 py-1.5 font-mono-data"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          />
          <Button size="sm" variant="primary" onClick={handleApplyRawText}>
            Apply Values
          </Button>
        </div>
        {inputError && <p style={{ color: 'var(--status-error)' }}>{inputError}</p>}
      </div>

      {!summary ? (
        <div className="rounded-xl border p-5 text-sm" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
          Active dataset ({active?.name}) is <strong>{active?.kind}</strong>. Switch to a raw or discrete dataset in the Data panel to compute exact raw statistics.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-3">
            {/* Sorted array */}
            <div className="rounded-xl border p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
              <div className="font-bold mb-1">Sorted Array (n = {summary.count})</div>
              <div className="font-mono-data break-words" style={{ color: 'var(--text-secondary)' }}>
                {summary.sortedValues.map((v) => formatNumber(v, decimalPlaces)).join(', ')}
              </div>
            </div>

            {/* Cards */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { key: 'sum', label: 'Sum (Σx)', val: formatNumber(summary.sum.value, decimalPlaces) },
                { key: 'mean', label: 'Mean (Exact)', val: formatNumber(summary.mean.value, decimalPlaces) },
                { key: 'median', label: 'Median (Q₂)', val: formatNumber(summary.median.value, decimalPlaces) },
                {
                  key: 'mode',
                  label: 'Mode',
                  val:
                    summary.modes.value === 'no mode'
                      ? 'no mode'
                      : summary.modes.value.map((m) => formatNumber(m, decimalPlaces)).join(', '),
                },
                { key: 'range', label: 'Range', val: formatNumber(summary.range.value, decimalPlaces) },
                { key: 'q1', label: 'Lower Quartile (Q₁)', val: formatNumber(summary.q1.value, decimalPlaces) },
                { key: 'q3', label: 'Upper Quartile (Q₃)', val: formatNumber(summary.q3.value, decimalPlaces) },
                { key: 'iqr', label: 'IQR (Q₃ − Q₁)', val: formatNumber(summary.iqr.value, decimalPlaces) },
                {
                  key: 'variance',
                  label: `Variance (${spreadMode})`,
                  val: summary.variance.value === null ? 'Needs at least 2 values.' : formatNumber(summary.variance.value, decimalPlaces),
                },
                {
                  key: 'sd',
                  label: `Std Dev (${spreadMode})`,
                  val: summary.sd.value === null ? 'Needs at least 2 values.' : formatNumber(summary.sd.value, decimalPlaces),
                },
                {
                  key: 'bowley',
                  label: 'Bowley Skewness',
                  val:
                    summary.bowleySkewness.value === null
                      ? 'not defined'
                      : `${formatNumber(summary.bowleySkewness.value, 4)} (${summary.skewInterpretation})`,
                },
              ].map((card) => (
                <div
                  key={card.key}
                  className="rounded-lg border p-2.5 flex flex-col justify-between gap-2"
                  style={{
                    backgroundColor: explainedKey === card.key ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                    borderColor: explainedKey === card.key ? 'var(--accent-primary)' : 'var(--border-hairline)',
                  }}
                >
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>{card.label}</div>
                    <div className="font-mono-data font-bold text-sm mt-0.5">
                      {showAnswers ? card.val : 'Hidden by Teacher'}
                    </div>
                  </div>
                  <Button size="sm" variant={explainedKey === card.key ? 'primary' : 'secondary'} onClick={() => setExplainedKey(card.key)}>
                    Explain
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            {activeTrace && <FormulaSteps title={activeTrace.title} traced={activeTrace.traced} />}
          </div>
        </div>
      )}
    </div>
  );
}
