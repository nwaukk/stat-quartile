import { useMemo, useState } from 'react';
import { formatNumber } from '../../engine/format';
import { buildGraphModel } from '../../engine/graphModels';
import { QUARTILE_METHOD_INFO } from '../../engine/quantiles';
import { rawSummary } from '../../engine/rawStats';
import type { QuartileMethod } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useDatasetStore } from '../../state/datasetStore';
import { useSettingsStore } from '../../state/settingsStore';

const BOX_STEPS: StepItem[] = [
  { title: '1. Draw horizontal number axis', description: 'Span from minimum to maximum using a clean uniform scale.' },
  { title: '2. Mark Minimum & Maximum', description: 'These form the outer ends of the lower and upper whiskers.' },
  { title: '3. Mark Q₁ and Q₃ to form the Box', description: 'The central box contains the middle 50% of observations (width = IQR).' },
  { title: '4. Draw Median line inside the Box', description: 'Shows where the middle observation sits and reveals skewness.' },
  { title: '5. Connect whiskers (and outliers if enabled)', description: 'Raw quartiles are exact; grouped quartiles and whisker endpoints are estimated.' },
];

export function BoxPlotExplorerPage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { decimalPlaces, quartileMethod, setQuartileMethod, spreadMode, showAnswers } = useSettingsStore();

  const [stepIdx, setStepIdx] = useState(4);
  const [showOutliers, setShowOutliers] = useState(true);
  const [methodNotice, setMethodNotice] = useState<string | null>(null);

  const canBoxPlot = active && (active.kind === 'raw' || active.kind === 'discrete' || active.kind === 'grouped');

  const rawExpanded = useMemo(() => {
    if (!active) return [];
    if (active.kind === 'raw') return active.values ?? [];
    if (active.kind === 'discrete') {
      return (active.valueFrequencies ?? []).flatMap((r) =>
        Array(Math.max(0, Math.round(r.frequency))).fill(r.value),
      );
    }
    return [];
  }, [active]);

  const model = useMemo(() => {
    if (!canBoxPlot || !active) return null;
    return buildGraphModel('box-plot', active, {
      quartileMethod,
      showOutliers,
    });
  }, [canBoxPlot, active, quartileMethod, showOutliers]);

  const boxItem = model?.boxPlots?.[0];

  const handleMethodChange = (nextMethod: QuartileMethod) => {
    if (active?.kind === 'raw' || active?.kind === 'discrete') {
      const oldS = rawSummary(rawExpanded, quartileMethod, spreadMode);
      const newS = rawSummary(rawExpanded, nextMethod, spreadMode);
      if (oldS && newS) {
        const changes: string[] = [];
        if (Math.abs(oldS.q1.value - newS.q1.value) > 1e-9) {
          changes.push(`Q₁: ${formatNumber(oldS.q1.value, decimalPlaces)} → ${formatNumber(newS.q1.value, decimalPlaces)}`);
        }
        if (Math.abs(oldS.q3.value - newS.q3.value) > 1e-9) {
          changes.push(`Q₃: ${formatNumber(oldS.q3.value, decimalPlaces)} → ${formatNumber(newS.q3.value, decimalPlaces)}`);
        }
        if (Math.abs(oldS.iqr.value - newS.iqr.value) > 1e-9) {
          changes.push(`IQR: ${formatNumber(oldS.iqr.value, decimalPlaces)} → ${formatNumber(newS.iqr.value, decimalPlaces)}`);
        }
        setMethodNotice(changes.length ? changes.join(' · ') : 'Quartiles unchanged for this dataset.');
      }
    }
    setQuartileMethod(nextMethod);
  };

  if (!canBoxPlot || !model) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
          <h1 className="font-display font-bold text-lg">Box-and-Whisker Explorer</h1>
          <p className="text-xs mt-1">
            Box plots require a raw, discrete or grouped numerical dataset. Select one in the Data panel.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Box-and-Whisker Explorer</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Inspect the five-number summary, check how quartile conventions affect Q₁/Q₃, and toggle 1.5 × IQR outliers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {(active.kind === 'raw' || active.kind === 'discrete') && (
            <>
              <select
                value={quartileMethod}
                onChange={(e) => handleMethodChange(e.target.value as QuartileMethod)}
                className="rounded border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                {Object.entries(QUARTILE_METHOD_INFO).map(([k, info]) => (
                  <option key={k} value={k}>
                    {info.label}
                  </option>
                ))}
              </select>
              {active.kind === 'raw' && (
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showOutliers}
                    onChange={(e) => setShowOutliers(e.target.checked)}
                  />
                  <span>Show 1.5 × IQR outliers</span>
                </label>
              )}
            </>
          )}
        </div>
      </div>

      {methodNotice && (
        <div className="rounded-lg border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}>
          {methodNotice}
        </div>
      )}

      <StepPlayer steps={BOX_STEPS} stepIndex={stepIdx} onStepChange={setStepIdx} compact />

      <div className="min-h-[360px]">
        <GraphCanvas model={model} layerKey={`box-${active.id}`} revealStage={stepIdx + 1} />
      </div>

      {boxItem && (
        <div
          className="rounded-xl border p-4 space-y-2 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm">
              Five-Number Summary ({boxItem.exactness === 'exact' ? 'Exact' : 'Estimated / Approximate'})
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {boxItem.exactness === 'estimated'
                ? 'Grouped min/max use outer class boundaries.'
                : `Computed using ${QUARTILE_METHOD_INFO[quartileMethod].label}.`}
            </span>
          </div>
          {showAnswers ? (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 font-mono-data">
              {[
                ['Min', boxItem.min],
                ['Q₁', boxItem.q1],
                ['Median', boxItem.median],
                ['Q₃', boxItem.q3],
                ['Max', boxItem.max],
                ['IQR', boxItem.q3 - boxItem.q1],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>{k}</div>
                  <div className="font-bold mt-0.5">{formatNumber(Number(v), decimalPlaces)}</div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--status-warning)' }}>Summary numbers masked by Teacher&apos;s Show/Hide Answers toggle.</p>
          )}
        </div>
      )}
    </div>
  );
}
