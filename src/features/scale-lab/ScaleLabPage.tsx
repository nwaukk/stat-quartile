import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { assessScale, recommendScale } from '../../engine/scaleAssess';
import { Button } from '../../components/ui/Primitives';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useDatasetStore } from '../../state/datasetStore';

const EXAM_SCORE_DEMO = [
  { label: '0–10', upper: 10, cf: 4 },
  { label: '10–20', upper: 20, cf: 10 },
  { label: '20–30', upper: 30, cf: 18 },
  { label: '30–40', upper: 40, cf: 30 },
  { label: '40–50', upper: 50, cf: 40 },
];

const DEMO_STEPS: StepItem[] = [
  { title: '1. Count big squares on graph paper', description: 'Count horizontal big squares (default 10) and vertical big squares (default 10) from the origin.' },
  { title: '2. Read data minimum and maximum', description: 'Horizontal score spans 0 to 50; vertical cumulative frequency spans 0 to 40.' },
  { title: '3. Divide data span by squares', description: '50 ÷ 10 = 5 per square; 40 ÷ 10 = 4 per square (round 4 up to clean step 5).' },
  { title: '4. Check 1, 2, 5 × 10^k rule & ≥ 70% coverage', description: 'With x-step = 5 (0–50 uses 100%) and y-step = 5 (0–50 uses 80%), both fit cleanly with ≥ 70% coverage.' },
  { title: '5. Compute minor division value', description: 'With 10 minor divisions per big square, each small square equals step ÷ 10 (0.5 units).' },
  { title: '6. Label major grid marks evenly', description: 'Mark 0, 5, 10, 15, … along x and 0, 5, 10, … along y without skipping numbers.' },
  { title: '7. Compare poor vs suitable scales', description: 'Use the quick buttons below to compare Does not fit, Too cramped, Wasteful and Suitable.' },
  { title: '8. Plot ogive points on snapped minor ticks', description: 'Every coordinate lands crisply on intersections of major or minor gridlines.' },
];

const SCALE_CHALLENGES = [
  { id: 'sc-1', title: 'Exam Scores (0 to 50)', xMin: 0, xMax: 50, yMin: 0, yMax: 40, cols: 10, rows: 10 },
  { id: 'sc-2', title: 'Heights (140 cm to 185 cm)', xMin: 140, xMax: 185, yMin: 0, yMax: 30, cols: 10, rows: 8 },
  { id: 'sc-3', title: 'Monthly Rainfall (0 to 200 mm)', xMin: 1, xMax: 12, yMin: 0, yMax: 200, cols: 12, rows: 10 },
];

export function ScaleLabPage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];

  const [mode, setMode] = useState<'explore' | 'demo' | 'challenge'>('explore');
  const [cols, setCols] = useState(12);
  const [rows, setRows] = useState(10);
  const [minorDivs, setMinorDivs] = useState<5 | 10>(10);

  const [xStart, setXStart] = useState(0);
  const [xStep, setXStep] = useState(5);
  const [yStart, setYStart] = useState(0);
  const [yStep, setYStep] = useState(5);
  const [paperTitle, setPaperTitle] = useState('Graph Paper Scale Preview');
  const [xLabel, setXLabel] = useState('Score / Horizontal Variable');
  const [yLabel, setYLabel] = useState('Cumulative Frequency / Count');

  const [demoStep, setDemoStep] = useState(7);
  const [challengeIdx, setChallengeIdx] = useState(0);

  const dataBounds = useMemo(() => {
    if (mode === 'demo') {
      return { xMin: 0, xMax: 50, yMin: 0, yMax: 40 };
    }
    if (mode === 'challenge') {
      const c = SCALE_CHALLENGES[challengeIdx];
      return { xMin: c.xMin, xMax: c.xMax, yMin: c.yMin, yMax: c.yMax };
    }
    if (active?.kind === 'grouped' && active.classes?.length) {
      const tbl = buildFrequencyTable(active.classes).value;
      return {
        xMin: tbl.rows[0]?.lowerBoundary ?? 0,
        xMax: tbl.rows[tbl.rows.length - 1]?.upperBoundary ?? 50,
        yMin: 0,
        yMax: tbl.totalFrequency,
      };
    }
    if (active?.kind === 'raw' && active.values?.length) {
      return {
        xMin: Math.min(...active.values),
        xMax: Math.max(...active.values),
        yMin: 0,
        yMax: active.values.length,
      };
    }
    return { xMin: 0, xMax: 50, yMin: 0, yMax: 40 };
  }, [mode, challengeIdx, active]);

  const activeCols = mode === 'challenge' ? SCALE_CHALLENGES[challengeIdx].cols : cols;
  const activeRows = mode === 'challenge' ? SCALE_CHALLENGES[challengeIdx].rows : rows;

  const xAssess = assessScale(dataBounds.xMin, dataBounds.xMax, xStart, xStep, activeCols);
  const yAssess = assessScale(dataBounds.yMin, dataBounds.yMax, yStart, yStep, activeRows);

  const applyRecommended = () => {
    const recX = recommendScale(dataBounds.xMin, dataBounds.xMax, activeCols, dataBounds.xMin >= 0);
    const recY = recommendScale(dataBounds.yMin, dataBounds.yMax, activeRows, true);
    setXStart(recX.start);
    setXStep(recX.step);
    setYStart(recY.start);
    setYStep(recY.step);
  };

  const verdictTone = (v: string) =>
    v === 'Suitable'
      ? { bg: 'var(--status-success-bg)', fg: 'var(--status-success)', bd: 'var(--status-success)' }
      : v === 'Fits but wasteful'
        ? { bg: 'var(--status-warning-bg)', fg: 'var(--status-warning)', bd: 'var(--status-warning)' }
        : { bg: 'var(--status-error-bg)', fg: 'var(--status-error)', bd: 'var(--status-error)' };

  const svgW = 640;
  const svgH = 420;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 44;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xSpan = Math.max(1e-6, xStep * activeCols);
  const ySpan = Math.max(1e-6, yStep * activeRows);
  const toX = (val: number) => padL + ((val - xStart) / xSpan) * plotW;
  const toY = (val: number) => padT + plotH - ((val - yStart) / ySpan) * plotH;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Graph Scale Laboratory</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Choose clean scales using 1, 2, 5 × 10^k units per big square and keep at least 70% paper coverage.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['explore', 'Active Dataset'],
            ['demo', 'Exam Score Demo'],
            ['challenge', 'Scale Challenge'],
          ] as const).map(([m, label]) => (
            <Button key={m} size="sm" variant={mode === m ? 'primary' : 'secondary'} onClick={() => setMode(m)}>
              {label}
            </Button>
          ))}
        </div>
      </div>

      {mode === 'demo' && (
        <div className="space-y-2">
          <StepPlayer steps={DEMO_STEPS} stepIndex={demoStep} onStepChange={setDemoStep} />
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="self-center font-semibold">Compare scale presets:</span>
            <Button size="sm" onClick={() => { setCols(10); setRows(10); setXStart(0); setXStep(2); setYStart(0); setYStep(2); }}>
              Does not fit (too small)
            </Button>
            <Button size="sm" onClick={() => { setCols(10); setRows(10); setXStart(0); setXStep(20); setYStart(0); setYStep(20); }}>
              Too cramped (too large)
            </Button>
            <Button size="sm" onClick={() => { setCols(10); setRows(10); setXStart(0); setXStep(10); setYStart(0); setYStep(5); }}>
              Fits but wasteful (x)
            </Button>
            <Button size="sm" variant="primary" onClick={() => { setCols(10); setRows(10); setXStart(0); setXStep(5); setYStart(0); setYStep(5); }}>
              Suitable (5 &amp; 5)
            </Button>
          </div>
        </div>
      )}

      {mode === 'challenge' && (
        <div
          className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="font-bold">
                Challenge {challengeIdx + 1}: {SCALE_CHALLENGES[challengeIdx].title}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Grid size fixed at {activeCols} × {activeRows} big squares. Adjust x and y scales until both achieve Suitable!
              </div>
            </div>
          </div>
          <div className="flex gap-1.5">
            {SCALE_CHALLENGES.map((c, idx) => (
              <Button
                key={c.id}
                size="sm"
                variant={challengeIdx === idx ? 'primary' : 'secondary'}
                onClick={() => setChallengeIdx(idx)}
              >
                Task {idx + 1}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Controls */}
        <div
          className="lg:col-span-5 rounded-xl border p-4 space-y-4 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm">Paper &amp; Axis Settings</span>
            <Button size="sm" variant="primary" onClick={applyRecommended}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Suggest Best Scale</span>
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span>X squares</span>
              <input
                type="number"
                min={4}
                max={20}
                disabled={mode === 'challenge'}
                value={activeCols}
                onChange={(e) => setCols(Math.max(4, Math.min(20, Number(e.target.value) || 10)))}
                className="w-full rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="space-y-1">
              <span>Y squares</span>
              <input
                type="number"
                min={4}
                max={16}
                disabled={mode === 'challenge'}
                value={activeRows}
                onChange={(e) => setRows(Math.max(4, Math.min(16, Number(e.target.value) || 10)))}
                className="w-full rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="space-y-1">
              <span>Minor divs</span>
              <select
                value={minorDivs}
                onChange={(e) => setMinorDivs(Number(e.target.value) as 5 | 10)}
                className="w-full rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              >
                <option value={5}>5 per square</option>
                <option value={10}>10 per square</option>
              </select>
            </label>
          </div>

          {/* X Scale */}
          <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between font-bold">
              <span>Horizontal Scale (Data {formatNumber(dataBounds.xMin, 2)}–{formatNumber(dataBounds.xMax, 2)})</span>
              <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                1 minor = {formatNumber(xStep / minorDivs, 3)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span>Start value</span>
                <input
                  type="number"
                  value={xStart}
                  onChange={(e) => setXStart(Number(e.target.value) || 0)}
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>Units / big square</span>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={xStep}
                  onChange={(e) => setXStep(Math.max(0.01, Number(e.target.value) || 1))}
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1">
              {[1, 2, 5, 10, 20, 50, 100].map((s) => (
                <button
                  key={`xs-${s}`}
                  type="button"
                  onClick={() => setXStep(s)}
                  className="rounded border px-1.5 py-0.5 text-[11px] font-mono-data cursor-pointer"
                  style={{
                    borderColor: xStep === s ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: xStep === s ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <div
              className="rounded border p-2"
              style={{
                backgroundColor: verdictTone(xAssess.verdict).bg,
                borderColor: verdictTone(xAssess.verdict).bd,
                color: verdictTone(xAssess.verdict).fg,
              }}
            >
              <div className="font-bold">X Verdict: {xAssess.verdict} ({formatNumber(xAssess.coverageRatio * 100, 1)}% used)</div>
              <p className="mt-0.5">{xAssess.explanation}</p>
            </div>
          </div>

          {/* Y Scale */}
          <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between font-bold">
              <span>Vertical Scale (Data {formatNumber(dataBounds.yMin, 2)}–{formatNumber(dataBounds.yMax, 2)})</span>
              <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                1 minor = {formatNumber(yStep / minorDivs, 3)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span>Start value</span>
                <input
                  type="number"
                  value={yStart}
                  onChange={(e) => setYStart(Number(e.target.value) || 0)}
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>Units / big square</span>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={yStep}
                  onChange={(e) => setYStep(Math.max(0.01, Number(e.target.value) || 1))}
                  className="w-full rounded border px-2 py-1"
                  style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1">
              {[1, 2, 5, 10, 20, 50, 100].map((s) => (
                <button
                  key={`ys-${s}`}
                  type="button"
                  onClick={() => setYStep(s)}
                  className="rounded border px-1.5 py-0.5 text-[11px] font-mono-data cursor-pointer"
                  style={{
                    borderColor: yStep === s ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: yStep === s ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <div
              className="rounded border p-2"
              style={{
                backgroundColor: verdictTone(yAssess.verdict).bg,
                borderColor: verdictTone(yAssess.verdict).bd,
                color: verdictTone(yAssess.verdict).fg,
              }}
            >
              <div className="font-bold">Y Verdict: {yAssess.verdict} ({formatNumber(yAssess.coverageRatio * 100, 1)}% used)</div>
              <p className="mt-0.5">{yAssess.explanation}</p>
            </div>
          </div>

          {xAssess.verdict === 'Suitable' && yAssess.verdict === 'Suitable' && (
            <div
              className="rounded-lg border p-2.5 flex items-center gap-2 font-semibold"
              style={{
                backgroundColor: 'var(--status-success-bg)',
                borderColor: 'var(--status-success)',
                color: 'var(--status-success)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Both horizontal and vertical scales are Suitable!</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <input
              type="text"
              value={paperTitle}
              onChange={(e) => setPaperTitle(e.target.value)}
              placeholder="Graph title"
              className="w-full rounded border px-2 py-1"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={xLabel}
                onChange={(e) => setXLabel(e.target.value)}
                placeholder="X axis label"
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
              <input
                type="text"
                value={yLabel}
                onChange={(e) => setYLabel(e.target.value)}
                placeholder="Y axis label"
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </div>
          </div>
        </div>

        {/* Interactive Graph Paper */}
        <div
          className="lg:col-span-7 rounded-xl border p-3 flex flex-col"
          style={{ backgroundColor: 'var(--graph-bg)', borderColor: 'var(--border-hairline)' }}
        >
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto" role="img" aria-label={paperTitle}>
            <text x={padL + plotW / 2} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--graph-text)">
              {paperTitle}
            </text>

            {/* Minor & Major Grid (in demo mode: major step>=4, minor step>=5) */}
            {Array.from({ length: activeCols * minorDivs + 1 }, (_, i) => {
              const px = padL + (i / (activeCols * minorDivs)) * plotW;
              const isMaj = i % minorDivs === 0;
              if (mode === 'demo' && !isMaj && demoStep < 5) return null;
              if (mode === 'demo' && isMaj && demoStep < 4 && i > 0) return null;
              return (
                <line
                  key={`gx-${i}`}
                  x1={px}
                  y1={padT}
                  x2={px}
                  y2={padT + plotH}
                  stroke={isMaj ? 'var(--graph-grid-major)' : 'var(--graph-grid-minor)'}
                  strokeWidth={isMaj ? 1.2 : 0.6}
                />
              );
            })}
            {Array.from({ length: activeRows * minorDivs + 1 }, (_, j) => {
              const py = padT + plotH - (j / (activeRows * minorDivs)) * plotH;
              const isMaj = j % minorDivs === 0;
              if (mode === 'demo' && !isMaj && demoStep < 5) return null;
              if (mode === 'demo' && isMaj && demoStep < 4 && j > 0) return null;
              return (
                <line
                  key={`gy-${j}`}
                  x1={padL}
                  y1={py}
                  x2={padL + plotW}
                  y2={py}
                  stroke={isMaj ? 'var(--graph-grid-major)' : 'var(--graph-grid-minor)'}
                  strokeWidth={isMaj ? 1.2 : 0.6}
                />
              );
            })}

            {/* Data Footprint Box */}
            {(mode !== 'demo' || demoStep >= 1) && (
              <rect
                x={Math.max(padL, Math.min(padL + plotW, toX(dataBounds.xMin)))}
                y={Math.max(padT, Math.min(padT + plotH, toY(dataBounds.yMax)))}
                width={Math.max(
                  2,
                  Math.min(padL + plotW, toX(dataBounds.xMax)) - Math.max(padL, Math.min(padL + plotW, toX(dataBounds.xMin))),
                )}
                height={Math.max(
                  2,
                  Math.min(padT + plotH, toY(dataBounds.yMin)) - Math.max(padT, Math.min(padT + plotH, toY(dataBounds.yMax))),
                )}
                fill="var(--graph-series-1)"
                fillOpacity={0.14}
                stroke="var(--graph-series-1)"
                strokeDasharray="5 3"
                strokeWidth={1.5}
              />
            )}

            {/* Exam Score Demo Curve */}
            {mode === 'demo' && demoStep >= 7 && (
              <>
                <polyline
                  fill="none"
                  stroke="var(--graph-series-2)"
                  strokeWidth={2.5}
                  points={[
                    [0, 0],
                    ...EXAM_SCORE_DEMO.map((d) => [d.upper, d.cf]),
                  ]
                    .map(([x, y]) => `${toX(x)},${toY(y)}`)
                    .join(' ')}
                />
                {EXAM_SCORE_DEMO.map((d) => (
                  <circle
                    key={d.label}
                    cx={toX(d.upper)}
                    cy={toY(d.cf)}
                    r={4}
                    fill="var(--graph-series-2)"
                  />
                ))}
              </>
            )}

            {/* Axes */}
            {(mode !== 'demo' || demoStep >= 1) && (
              <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--graph-axis)" strokeWidth={1.8} />
            )}
            {(mode !== 'demo' || demoStep >= 2) && (
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--graph-axis)" strokeWidth={1.8} />
            )}

            {/* Axis Titles */}
            {(mode !== 'demo' || demoStep >= 3) && (
              <>
                <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--graph-text)">
                  {xLabel}
                </text>
                <text transform={`translate(14, ${padT + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--graph-text)">
                  {yLabel}
                </text>
              </>
            )}

            {/* Labels / Numbering */}
            {(mode !== 'demo' || demoStep >= 6) && (
              <>
                {Array.from({ length: activeCols + 1 }, (_, i) => {
                  const val = xStart + i * xStep;
                  const px = padL + (i / activeCols) * plotW;
                  return (
                    <text key={`xl-${i}`} x={px} y={padT + plotH + 16} textAnchor="middle" fontSize={10} fill="var(--graph-text)">
                      {formatNumber(val, 2)}
                    </text>
                  );
                })}
                {Array.from({ length: activeRows + 1 }, (_, j) => {
                  const val = yStart + j * yStep;
                  const py = padT + plotH - (j / activeRows) * plotH;
                  return (
                    <text key={`yl-${j}`} x={padL - 8} y={py + 4} textAnchor="end" fontSize={10} fill="var(--graph-text)">
                      {formatNumber(val, 2)}
                    </text>
                  );
                })}
              </>
            )}
          </svg>
          <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
            Dashed shaded box shows where the active data sits on your chosen paper grid.
          </p>
        </div>
      </div>
    </div>
  );
}
