import { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { groupedPercentile, valueAtX } from '../../engine/cumulative';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { buildGraphModel } from '../../engine/graphModels';
import { groupedSummary } from '../../engine/groupedStats';
import type { GraphGuide, GraphShadedRegion } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { FormulaSteps } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useDatasetStore } from '../../state/datasetStore';
import { useSettingsStore } from '../../state/settingsStore';

const READING_STEPS: StepItem[] = [
  { title: '1. Total frequency N', description: 'Read the top cumulative frequency N at the final upper boundary.' },
  { title: '2. Compute Q₁ position = N / 4', description: 'Find 25% of N on the vertical cumulative frequency axis.' },
  { title: '3. Drop down to Q₁ on horizontal axis', description: 'Move across to the ogive and straight down to read Q₁ (estimated).' },
  { title: '4. Compute Median position = N / 2', description: 'Find 50% of N on the vertical axis.' },
  { title: '5. Drop down to Median (Q₂)', description: 'Read the horizontal coordinate where CF = N / 2 (estimated).' },
  { title: '6. Compute Q₃ position = 3N / 4', description: 'Find 75% of N on the vertical axis.' },
  { title: '7. Drop down to Q₃', description: 'Read Q₃ from the horizontal axis (estimated).' },
  { title: '8. Calculate IQR = Q₃ − Q₁', description: 'The shaded middle 50% band represents Q₃ − Q₁.' },
];

export function ReadingOgivesPage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { decimalPlaces, showAnswers, spreadMode } = useSettingsStore();

  const [showQ1, setShowQ1] = useState(true);
  const [showMed, setShowMed] = useState(true);
  const [showQ3, setShowQ3] = useState(true);
  const [showIqrShade, setShowIqrShade] = useState(true);
  const [showPctGuide, setShowPctGuide] = useState(true);
  const [combinedMode, setCombinedMode] = useState(false);

  const [percentile, setPercentile] = useState(60);
  const [xQuery, setXQuery] = useState<number | null>(null);
  const [stepIdx, setStepIdx] = useState(7);
  const [quizInput, setQuizInput] = useState('');
  const [quizResult, setQuizResult] = useState<string | null>(null);

  const isGrouped = active?.kind === 'grouped' && (active.classes?.length ?? 0) > 0;
  const table = useMemo(
    () => (isGrouped ? buildFrequencyTable(active!.classes!).value : null),
    [isGrouped, active],
  );
  const summary = useMemo(
    () => (isGrouped ? groupedSummary(active!.classes!, spreadMode) : null),
    [isGrouped, active, spreadMode],
  );
  const pctTrace = useMemo(
    () => (isGrouped ? groupedPercentile(active!.classes!, percentile) : null),
    [isGrouped, active, percentile],
  );

  const effectiveX = useMemo(() => {
    if (!table || table.rows.length === 0) return 0;
    const minX = table.rows[0].lowerBoundary;
    const maxX = table.rows[table.rows.length - 1].upperBoundary;
    if (xQuery !== null && xQuery >= minX && xQuery <= maxX) return xQuery;
    return summary?.median.value ?? (minX + maxX) / 2;
  }, [table, xQuery, summary]);

  const xReading = useMemo(
    () => (isGrouped ? valueAtX(active!.classes!, effectiveX) : null),
    [isGrouped, active, effectiveX],
  );

  const steepestClass = useMemo(() => {
    if (!table || table.rows.length === 0) return null;
    return table.rows.reduce((best, r) => (r.frequencyDensity > best.frequencyDensity ? r : best), table.rows[0]);
  }, [table]);

  const model = useMemo(() => {
    if (!isGrouped || !active || !table || !summary) return null;
    const base = buildGraphModel(combinedMode ? 'combined-ogive' : 'less-than-ogive', active);
    const minX = table.rows[0].lowerBoundary;
    const N = table.totalFrequency;
    const guides: GraphGuide[] = [...(base.guides ?? [])];
    const shadedRegions: GraphShadedRegion[] = [];

    if (showQ1 && stepIdx >= 2) {
      const yQ1 = N * 0.25;
      guides.push(
        { id: 'q1-h', x1: minX, y1: yQ1, x2: summary.q1.value, y2: yQ1, colourIndex: 2, dashed: true, label: `N/4 = ${formatNumber(yQ1, 1)}` },
        { id: 'q1-v', x1: summary.q1.value, y1: 0, x2: summary.q1.value, y2: yQ1, colourIndex: 2, dashed: true, label: `Q₁ ≈ ${formatNumber(summary.q1.value, decimalPlaces)}` },
      );
    }
    if (showMed && stepIdx >= 4) {
      const yMed = N * 0.5;
      guides.push(
        { id: 'med-h', x1: minX, y1: yMed, x2: summary.median.value, y2: yMed, colourIndex: 3, dashed: true, label: `N/2 = ${formatNumber(yMed, 1)}` },
        { id: 'med-v', x1: summary.median.value, y1: 0, x2: summary.median.value, y2: yMed, colourIndex: 3, dashed: true, label: `Med ≈ ${formatNumber(summary.median.value, decimalPlaces)}` },
      );
    }
    if (showQ3 && stepIdx >= 6) {
      const yQ3 = N * 0.75;
      guides.push(
        { id: 'q3-h', x1: minX, y1: yQ3, x2: summary.q3.value, y2: yQ3, colourIndex: 4, dashed: true, label: `3N/4 = ${formatNumber(yQ3, 1)}` },
        { id: 'q3-v', x1: summary.q3.value, y1: 0, x2: summary.q3.value, y2: yQ3, colourIndex: 4, dashed: true, label: `Q₃ ≈ ${formatNumber(summary.q3.value, decimalPlaces)}` },
      );
    }
    if (showIqrShade && stepIdx >= 7) {
      shadedRegions.push({
        id: 'iqr-band',
        x1: summary.q1.value,
        x2: summary.q3.value,
        y1: 0,
        y2: N,
        label: `IQR ≈ ${formatNumber(summary.iqr.value, decimalPlaces)}`,
        colourIndex: 2,
      });
    }
    if (showPctGuide && pctTrace) {
      const yP = (percentile * N) / 100;
      guides.push(
        { id: 'pct-h', x1: minX, y1: yP, x2: pctTrace.value, y2: yP, colourIndex: 5, dashed: false, label: `P${percentile} y=${formatNumber(yP, 1)}` },
        { id: 'pct-v', x1: pctTrace.value, y1: 0, x2: pctTrace.value, y2: yP, colourIndex: 5, dashed: false, label: `P${percentile} ≈ ${formatNumber(pctTrace.value, decimalPlaces)}` },
      );
    }

    return { ...base, guides, shadedRegions };
  }, [isGrouped, active, table, summary, combinedMode, showQ1, showMed, showQ3, showIqrShade, showPctGuide, pctTrace, percentile, stepIdx, decimalPlaces]);

  if (!isGrouped || !table || !summary || !model) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
          <h1 className="font-display font-bold text-lg">Reading Ogives &amp; Percentiles requires a grouped dataset</h1>
          <p className="text-xs mt-1">
            Switch the active dataset in the top bar or Data panel to a grouped dataset (such as Fixture G1 or SS2 Mathematics Scores).
          </p>
        </div>
      </div>
    );
  }

  const allShown = showQ1 && showMed && showQ3 && showIqrShade;
  const minX = table.rows[0].lowerBoundary;
  const maxX = table.rows[table.rows.length - 1].upperBoundary;
  const minorTol = Math.max(0.1, (table.rows[0]?.width ?? 10) / 10);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Reading Ogives, Quartiles &amp; Percentiles</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            All grouped readings use straight-line interpolation and are labelled <strong>estimated</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={combinedMode ? 'primary' : 'secondary'} onClick={() => setCombinedMode((v) => !v)}>
            {combinedMode ? 'Less-Than Only' : 'Show Combined Ogives'}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const target = !allShown;
              setShowQ1(target);
              setShowMed(target);
              setShowQ3(target);
              setShowIqrShade(target);
            }}
          >
            {allShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{allShown ? 'Hide All Overlays' : 'Show All Overlays'}</span>
          </Button>
        </div>
      </div>

      {/* Overlay toggles */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          ['Q₁ (25%)', showQ1, setShowQ1],
          ['Median (50%)', showMed, setShowMed],
          ['Q₃ (75%)', showQ3, setShowQ3],
          ['IQR Shading', showIqrShade, setShowIqrShade],
          ['Selected Percentile', showPctGuide, setShowPctGuide],
        ].map(([label, val, setter]) => (
          <label
            key={String(label)}
            className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => (setter as (b: boolean) => void)(e.target.checked)}
            />
            <span>{String(label)}</span>
          </label>
        ))}
      </div>

      <StepPlayer steps={READING_STEPS} stepIndex={stepIdx} onStepChange={setStepIdx} compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 min-h-[420px]">
          <GraphCanvas model={model} layerKey={`read-ogive-${active!.id}`} />
        </div>

        <div className="lg:col-span-5 space-y-3 text-xs">
          {/* Percentile Reader */}
          <div className="rounded-xl border p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Percentile Reader (Estimated)</span>
              <span className="font-mono-data font-bold" style={{ color: 'var(--accent-primary)' }}>
                P{percentile} ≈ {showAnswers && pctTrace ? formatNumber(pctTrace.value, decimalPlaces) : 'Hidden'} {active?.unit ?? ''}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={percentile}
              onChange={(e) => setPercentile(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex flex-wrap gap-1">
              {[10, 25, 50, 75, 90].map((p) => (
                <Button key={p} size="sm" variant={percentile === p ? 'primary' : 'secondary'} onClick={() => setPercentile(p)}>
                  P{p}
                </Button>
              ))}
            </div>
            {pctTrace && <FormulaSteps title={`P${percentile} Trace`} traced={pctTrace} />}
          </div>

          {/* Value Reader */}
          <div className="rounded-xl border p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-bold text-sm">Value Reader at x (Estimated)</div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={minX}
                max={maxX}
                step={0.5}
                value={effectiveX}
                onChange={(e) => setXQuery(Number(e.target.value))}
                className="flex-1"
              />
              <input
                type="number"
                value={formatNumber(effectiveX, 2)}
                onChange={(e) => setXQuery(Number(e.target.value))}
                className="w-20 rounded border px-2 py-1 font-mono-data"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </div>
            {xReading && showAnswers && (
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono-data">
                <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Est. CF below x</div>
                  <div className="font-bold">{formatNumber(xReading.cf, decimalPlaces)}</div>
                </div>
                <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>% below x</div>
                  <div className="font-bold">{formatNumber(xReading.percentageBelow, 1)}%</div>
                </div>
                <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Est. count &lt; x</div>
                  <div className="font-bold">{formatNumber(xReading.countBelow, decimalPlaces)}</div>
                </div>
                <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Est. count ≥ x</div>
                  <div className="font-bold">{formatNumber(xReading.countAbove, decimalPlaces)}</div>
                </div>
              </div>
            )}
          </div>

          {/* Steepness & Bowley Skewness Interpretation */}
          <div className="rounded-xl border p-3.5 space-y-1.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-bold text-sm">Shape, Steepness &amp; Bowley Skewness</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              Steepest ogive section: <strong>{steepestClass?.label}</strong> (density {formatNumber(steepestClass?.frequencyDensity, 2)} per unit — highest concentration of data).
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              Bowley skewness ={' '}
              <strong className="font-mono-data">
                {summary.bowleySkewness.value === null ? 'not defined' : formatNumber(summary.bowleySkewness.value, 4)}
              </strong>{' '}
              ({summary.skewInterpretation}).
            </p>
          </div>

          {/* Interactive Reading Check */}
          <div className="rounded-xl border p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-bold text-sm">Quick Graph-Reading Check (±{formatNumber(minorTol, 2)} minor div tolerance)</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              Read the estimated median from the ogive for <strong>{active!.name}</strong>:
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                value={quizInput}
                onChange={(e) => setQuizInput(e.target.value)}
                placeholder="Enter median…"
                className="flex-1 rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const val = Number(quizInput);
                  if (!Number.isFinite(val)) {
                    setQuizResult('Enter a valid number.');
                    return;
                  }
                  const ok = Math.abs(val - summary.median.value) <= minorTol;
                  setQuizResult(
                    ok
                      ? `Accepted! Exact interpolated median is ${formatNumber(summary.median.value, decimalPlaces)}.`
                      : `Outside tolerance (±${formatNumber(minorTol, 2)}). Check y = N/2 = ${table.totalFrequency / 2} on the vertical axis.`,
                  );
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Check</span>
              </Button>
            </div>
            {quizResult && <p className="font-medium" style={{ color: 'var(--accent-primary)' }}>{quizResult}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
