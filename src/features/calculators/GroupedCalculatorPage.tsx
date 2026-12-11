import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { groupedSummary } from '../../engine/groupedStats';
import type { CalcStep, SpreadMode, Traced } from '../../engine/types';
import { validateDataset } from '../../engine/validate';
import { FormulaSteps } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useSettingsStore } from '../../state/settingsStore';

export function GroupedCalculatorPage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { decimalPlaces, spreadMode, setSpreadMode, showAnswers } = useSettingsStore();

  const [explainedKey, setExplainedKey] = useState<string>('mean');
  const [activeStep, setActiveStep] = useState<CalcStep | null>(null);

  const isGrouped = active?.kind === 'grouped';
  const validation = useMemo(() => (active ? validateDataset(active) : { valid: false, errors: [] }), [active]);
  const table = useMemo(
    () => (isGrouped && validation.valid ? buildFrequencyTable(active!.classes!).value : null),
    [isGrouped, validation.valid, active],
  );
  const summary = useMemo(
    () => (isGrouped && validation.valid ? groupedSummary(active!.classes!, spreadMode) : null),
    [isGrouped, validation.valid, active, spreadMode],
  );

  const handleExportCsv = () => {
    if (!table || !summary) return;
    const lines = [
      ['Class', 'Lower Boundary', 'Upper Boundary', 'Width', 'Midpoint (x)', 'f', 'fx', 'f(x-mean)^2', 'Rel Freq', '%', 'Density', '<CF', '>CF'].join(','),
      ...table.rows.map((r) => {
        const sqDev = r.frequency * Math.pow(r.midpoint - summary.mean.value, 2);
        return [
          r.label,
          r.lowerBoundary,
          r.upperBoundary,
          r.width,
          r.midpoint,
          r.frequency,
          r.fx,
          sqDev.toFixed(4),
          r.relativeFrequency,
          r.percentage,
          r.frequencyDensity,
          r.lessThanCF,
          r.moreThanCF,
        ].join(',');
      }),
      '',
      `Total N,${summary.totalFrequency}`,
      `Estimated Mean,${summary.mean.value}`,
      `Estimated Median,${summary.median.value}`,
      `Estimated Q1,${summary.q1.value}`,
      `Estimated Q3,${summary.q3.value}`,
      `Estimated IQR,${summary.iqr.value}`,
      `Modal Class,${summary.modalClassLabel}`,
      `Estimated Mode,${summary.mode.value}`,
      `Variance (${spreadMode}),${summary.variance.value ?? 'Needs >= 2'}`,
      `Std Dev (${spreadMode}),${summary.sd.value ?? 'Needs >= 2'}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(active?.name ?? 'grouped-summary').replace(/\W+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isGrouped || !validation.valid || !table || !summary) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
          <h1 className="font-display font-bold text-lg">Grouped Data Calculator</h1>
          <p className="text-xs mt-1">
            {!isGrouped
              ? `Active dataset (${active?.name}) is ${active?.kind}. Switch to a grouped dataset in the Data panel.`
              : validation.errors[0]?.message ?? 'Fix dataset errors in the Data panel to compute grouped statistics.'}
          </p>
        </div>
      </div>
    );
  }

  const traceMap: Record<string, { title: string; traced: Traced<unknown> }> = {
    mean: { title: 'Grouped Mean (Estimated)', traced: summary.mean },
    median: { title: 'Grouped Median (Estimated)', traced: summary.median },
    q1: { title: 'Lower Quartile Q₁ (Estimated)', traced: summary.q1 },
    q3: { title: 'Upper Quartile Q₃ (Estimated)', traced: summary.q3 },
    iqr: { title: 'Interquartile Range (Estimated)', traced: summary.iqr },
    mode: { title: 'Grouped Mode (Estimated)', traced: summary.mode },
    range: { title: 'Approximate Range (Estimated)', traced: summary.approxRange },
    variance: { title: `Grouped Variance (${spreadMode}, Estimated)`, traced: summary.variance },
    sd: { title: `Grouped Std Dev (${spreadMode}, Estimated)`, traced: summary.sd },
    bowley: { title: 'Bowley Skewness (Estimated)', traced: summary.bowleySkewness },
  };

  const activeTrace = traceMap[explainedKey] ?? traceMap.mean;
  const highlightRow = activeStep?.highlightRowIndex;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Grouped Data Calculator (Estimated)</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            All grouped statistics are labelled <strong>estimated</strong> because exact raw positions inside intervals are unknown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={spreadMode}
            onChange={(e) => setSpreadMode(e.target.value as SpreadMode)}
            className="rounded border px-2.5 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <option value="population">Population Variance / SD (÷ N)</option>
            <option value="sample">Sample Variance / SD (÷ (N − 1))</option>
          </select>
          <Button size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            <span>Export Table &amp; Summary CSV</span>
          </Button>
        </div>
      </div>

      {/* Full Calculation Table */}
      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
        <table className="w-full text-xs">
          <thead>
            <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
              <th className="p-2 text-left">Class</th>
              <th className="p-2 text-right">Boundaries</th>
              <th className="p-2 text-right">Width</th>
              <th className="p-2 text-right">Midpoint (x)</th>
              <th className="p-2 text-right">f</th>
              <th className="p-2 text-right">fx</th>
              <th className="p-2 text-right">f(x − x̄)²</th>
              <th className="p-2 text-right">Density</th>
              <th className="p-2 text-right">&lt;CF</th>
              <th className="p-2 text-right">&gt;CF</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, idx) => {
              const isHighlighted = highlightRow === idx;
              const sqDev = r.frequency * Math.pow(r.midpoint - summary.mean.value, 2);
              return (
                <tr
                  key={r.id}
                  className="border-t font-mono-data transition-colors"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: isHighlighted ? 'var(--status-info-bg)' : undefined,
                  }}
                >
                  <td className="p-2 font-semibold">{r.label}</td>
                  <td className="p-2 text-right">{formatNumber(r.lowerBoundary, 2)}–{formatNumber(r.upperBoundary, 2)}</td>
                  <td className="p-2 text-right">{formatNumber(r.width, 2)}</td>
                  <td className="p-2 text-right">{formatNumber(r.midpoint, 2)}</td>
                  <td className="p-2 text-right">{r.frequency}</td>
                  <td className="p-2 text-right">{formatNumber(r.fx, 2)}</td>
                  <td className="p-2 text-right">{formatNumber(sqDev, 2)}</td>
                  <td className="p-2 text-right">{formatNumber(r.frequencyDensity, 3)}</td>
                  <td className="p-2 text-right font-semibold">{r.lessThanCF}</td>
                  <td className="p-2 text-right">{r.moreThanCF}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t font-mono-data font-bold" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}>
              <td className="p-2">Total</td>
              <td className="p-2" />
              <td className="p-2" />
              <td className="p-2" />
              <td className="p-2 text-right">{table.totalFrequency}</td>
              <td className="p-2 text-right">{formatNumber(table.sumFx, 2)}</td>
              <td className="p-2 text-right">
                {formatNumber(
                  table.rows.reduce((s, r) => s + r.frequency * Math.pow(r.midpoint - summary.mean.value, 2), 0),
                  2,
                )}
              </td>
              <td className="p-2" colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 grid grid-cols-2 gap-2 text-xs">
          {[
            { key: 'mean', label: 'Estimated Mean', val: formatNumber(summary.mean.value, decimalPlaces) },
            { key: 'median', label: 'Estimated Median', val: formatNumber(summary.median.value, decimalPlaces) },
            { key: 'q1', label: 'Estimated Q₁', val: formatNumber(summary.q1.value, decimalPlaces) },
            { key: 'q3', label: 'Estimated Q₃', val: formatNumber(summary.q3.value, decimalPlaces) },
            { key: 'iqr', label: 'Estimated IQR', val: formatNumber(summary.iqr.value, decimalPlaces) },
            {
              key: 'mode',
              label: `Estimated Mode (${summary.modalClassLabel})`,
              val: summary.mode.value === 'not defined' ? 'not defined' : formatNumber(summary.mode.value, decimalPlaces),
            },
            { key: 'range', label: 'Approx. Range', val: formatNumber(summary.approxRange.value, decimalPlaces) },
            {
              key: 'variance',
              label: `Est. Variance (${spreadMode})`,
              val: summary.variance.value === null ? 'Needs ≥ 2' : formatNumber(summary.variance.value, decimalPlaces),
            },
            {
              key: 'sd',
              label: `Est. Std Dev (${spreadMode})`,
              val: summary.sd.value === null ? 'Needs ≥ 2' : formatNumber(summary.sd.value, decimalPlaces),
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

        <div className="lg:col-span-6">
          <FormulaSteps
            title={activeTrace.title}
            traced={activeTrace.traced}
            onActiveStepChange={setActiveStep}
          />
        </div>
      </div>
    </div>
  );
}
