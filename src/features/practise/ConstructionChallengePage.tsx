import { useMemo, useState } from 'react';
import { Award, CheckCircle2, PlayCircle, RotateCcw } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { assessScale } from '../../engine/scaleAssess';
import { Button } from '../../components/ui/Primitives';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useProgressStore } from '../../state/progressStore';

type ChallengeKind = 'less-than-ogive' | 'more-than-ogive' | 'histogram' | 'frequency-polygon' | 'box-plot';

interface ChallengeDef {
  id: string;
  kind: ChallengeKind;
  title: string;
  scenario: string;
  bestGraph: string;
  xMin: number;
  xMax: number;
  defaultXStep: number;
  yMin: number;
  yMax: number;
  defaultYStep: number;
  cols: number;
  rows: number;
  expectedXLabel: string;
  expectedYLabel: string;
  targetPoints: { x: number; y: number }[];
  bars?: { x1: number; x2: number; y: number }[];
  interpretQuestion: string;
  interpretOptions: string[];
  interpretCorrect: number;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: 'cc-lt-ogive',
    kind: 'less-than-ogive',
    title: '1. Less-Than Ogive (Abuja Exam Scores)',
    scenario: 'Construct a less-than ogive on 10 × 10 graph paper for scores: 0–10 (4), 10–20 (6), 20–30 (8), 30–40 (12), 40–50 (10).',
    bestGraph: 'Less-than ogive',
    xMin: 0,
    xMax: 50,
    defaultXStep: 5,
    yMin: 0,
    yMax: 40,
    defaultYStep: 5,
    cols: 10,
    rows: 10,
    expectedXLabel: 'Score (upper boundary)',
    expectedYLabel: 'Cumulative frequency',
    targetPoints: [
      { x: 0, y: 0 },
      { x: 10, y: 4 },
      { x: 20, y: 10 },
      { x: 30, y: 18 },
      { x: 40, y: 30 },
      { x: 50, y: 40 },
    ],
    interpretQuestion: 'Read the estimated median (at y = 20) from your plotted ogive.',
    interpretOptions: ['≈ 31.7 marks', '≈ 20.0 marks', '≈ 40.0 marks', '≈ 25.0 marks'],
    interpretCorrect: 0,
  },
  {
    id: 'cc-mt-ogive',
    kind: 'more-than-ogive',
    title: '2. More-Than Ogive (Ibadan Delivery Times)',
    scenario: 'Plot a more-than cumulative curve on 10 × 10 graph paper for delivery minutes: 0–10 (5), 10–20 (15), 20–30 (12), 30–40 (8). (N = 40)',
    bestGraph: 'More-than ogive',
    xMin: 0,
    xMax: 40,
    defaultXStep: 5,
    yMin: 0,
    yMax: 40,
    defaultYStep: 5,
    cols: 10,
    rows: 10,
    expectedXLabel: 'Time (lower boundary, min)',
    expectedYLabel: 'More-than cumulative frequency',
    targetPoints: [
      { x: 0, y: 40 },
      { x: 10, y: 35 },
      { x: 20, y: 20 },
      { x: 30, y: 8 },
      { x: 40, y: 0 },
    ],
    interpretQuestion: 'How many deliveries took at least 20 minutes?',
    interpretOptions: ['20 deliveries', '15 deliveries', '35 deliveries', '8 deliveries'],
    interpretCorrect: 0,
  },
  {
    id: 'cc-histogram',
    kind: 'histogram',
    title: '3. Histogram (Market Tomato Baskets)',
    scenario: 'Plot top centres of equal-width histogram bars on 10 × 10 paper: 10–20 (6), 20–30 (14), 30–40 (12), 40–50 (8).',
    bestGraph: 'Histogram',
    xMin: 0,
    xMax: 50,
    defaultXStep: 5,
    yMin: 0,
    yMax: 16,
    defaultYStep: 2,
    cols: 10,
    rows: 10,
    expectedXLabel: 'Basket mass (kg)',
    expectedYLabel: 'Frequency',
    targetPoints: [
      { x: 15, y: 6 },
      { x: 25, y: 14 },
      { x: 35, y: 12 },
      { x: 45, y: 8 },
    ],
    bars: [
      { x1: 10, x2: 20, y: 6 },
      { x1: 20, x2: 30, y: 14 },
      { x1: 30, x2: 40, y: 12 },
      { x1: 40, x2: 50, y: 8 },
    ],
    interpretQuestion: 'Which class is the modal class of tomato basket weights?',
    interpretOptions: ['20–30 kg (highest bar = 14)', '30–40 kg (bar = 12)', '10–20 kg (bar = 6)', '40–50 kg (bar = 8)'],
    interpretCorrect: 0,
  },
  {
    id: 'cc-polygon',
    kind: 'frequency-polygon',
    title: '4. Frequency Polygon (Shop Sales)',
    scenario: 'Plot midpoints (and closing zero points one width before/after) on 10 × 10 grid: 10–20 (4), 20–30 (10), 30–40 (8), 40–50 (6).',
    bestGraph: 'Frequency polygon',
    xMin: 0,
    xMax: 60,
    defaultXStep: 10,
    yMin: 0,
    yMax: 12,
    defaultYStep: 2,
    cols: 10,
    rows: 10,
    expectedXLabel: 'Midpoint (₦ thousand)',
    expectedYLabel: 'Frequency',
    targetPoints: [
      { x: 5, y: 0 },
      { x: 15, y: 4 },
      { x: 25, y: 10 },
      { x: 35, y: 8 },
      { x: 45, y: 6 },
      { x: 55, y: 0 },
    ],
    interpretQuestion: 'Why must a closed frequency polygon drop to y = 0 at 5 and 55?',
    interpretOptions: [
      'Closing points anchor the area under the polygon so it equals the histogram area.',
      'To force the mean to equal zero.',
      'Because there are always 0 sales every week.',
      'To turn the polygon into an ogive.',
    ],
    interpretCorrect: 0,
  },
  {
    id: 'cc-boxplot',
    kind: 'box-plot',
    title: '5. Box-and-Whisker Plot (Five-Number Summary)',
    scenario: 'Plot the five-number summary at y = 5 on 10 × 10 grid: Min = 12, Q₁ = 18, Median = 23.5, Q₃ = 30, Max = 40.',
    bestGraph: 'Box plot',
    xMin: 0,
    xMax: 50,
    defaultXStep: 5,
    yMin: 0,
    yMax: 10,
    defaultYStep: 1,
    cols: 10,
    rows: 10,
    expectedXLabel: 'Value (marks)',
    expectedYLabel: 'Box baseline',
    targetPoints: [
      { x: 12, y: 5 },
      { x: 18, y: 5 },
      { x: 23.5, y: 5 },
      { x: 30, y: 5 },
      { x: 40, y: 5 },
    ],
    interpretQuestion: 'What is the interquartile range (IQR) shown by the width of the central box?',
    interpretOptions: ['12 marks (30 − 18)', '28 marks (40 − 12)', '5.5 marks (23.5 − 18)', '18 marks'],
    interpretCorrect: 0,
  },
];

const SHOW_ME_STEPS: StepItem[] = [
  { title: '1. Verify graph type', description: 'Match the dataset shape to the right graph (ogive, histogram, polygon or box plot).' },
  { title: '2. Choose horizontal & vertical scales', description: 'Pick clean 1/2/5 × 10^k units/square with ≥ 70% axis coverage.' },
  { title: '3. Label both axes with units', description: 'Write quantity names and units cleanly outside the axis lines.' },
  { title: '4. Plot coordinates on minor divisions', description: 'Snap each point accurately within half a minor grid square.' },
  { title: '5. Complete the graph & interpret', description: 'Join segments, draw contiguous bars or enclose the five-number box.' },
];

export function ConstructionChallengePage() {
  const { recordConstructionScore } = useProgressStore();
  const [challengeIdx, setChallengeIdx] = useState(0);
  const ch = CHALLENGES[challengeIdx];

  const [chosenGraph, setChosenGraph] = useState(ch.bestGraph);
  const [xStep, setXStep] = useState(ch.defaultXStep);
  const [yStep, setYStep] = useState(ch.defaultYStep);
  const [xLabel, setXLabel] = useState(ch.expectedXLabel);
  const [yLabel, setYLabel] = useState(ch.expectedYLabel);
  const [plotted, setPlotted] = useState<{ x: number; y: number }[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [interpChoice, setInterpChoice] = useState<number | null>(null);
  const [rubric, setRubric] = useState<{ score: number; total: number; notes: string[] } | null>(null);
  const [showMeOpen, setShowMeOpen] = useState(false);
  const [showMeStep, setShowMeStep] = useState(0);

  const svgW = 580;
  const svgH = 380;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const minorDivs = 10;

  const xSpan = Math.max(1e-6, xStep * ch.cols);
  const ySpan = Math.max(1e-6, yStep * ch.rows);
  const toPxX = (x: number) => padL + ((x - ch.xMin) / xSpan) * plotW;
  const toPxY = (y: number) => padT + plotH - ((y - ch.yMin) / ySpan) * plotH;

  const snapFromPointer = (e: React.PointerEvent<SVGSVGElement>): { sx: number; sy: number } | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * svgW;
    const py = ((e.clientY - rect.top) / rect.height) * svgH;
    if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
    const rawX = ch.xMin + ((px - padL) / plotW) * xSpan;
    const rawY = ch.yMin + ((padT + plotH - py) / plotH) * ySpan;
    const snapXStep = xStep / minorDivs;
    const snapYStep = yStep / minorDivs;
    return {
      sx: Number((Math.round(rawX / snapXStep) * snapXStep).toFixed(4)),
      sy: Number((Math.round(rawY / snapYStep) * snapYStep).toFixed(4)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * svgW;
    const py = ((e.clientY - rect.top) / rect.height) * svgH;

    // Check if touching an existing plotted dot to drag or remove
    const hitIdx = plotted.findIndex((p) => Math.hypot(toPxX(p.x) - px, toPxY(p.y) - py) <= 11);
    if (hitIdx >= 0) {
      if (e.shiftKey) {
        setPlotted((prev) => prev.filter((_, i) => i !== hitIdx));
      } else {
        setDragIdx(hitIdx);
      }
      return;
    }

    const snapped = snapFromPointer(e);
    if (!snapped) return;
    setPlotted((prev) => [...prev, { x: snapped.sx, y: snapped.sy }].sort((a, b) => a.x - b.x));
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null) return;
    const snapped = snapFromPointer(e);
    if (!snapped) return;
    setPlotted((prev) =>
      prev.map((p, i) => (i === dragIdx ? { x: snapped.sx, y: snapped.sy } : p)),
    );
  };

  const handlePointerUp = () => {
    if (dragIdx !== null) {
      setPlotted((prev) => [...prev].sort((a, b) => a.x - b.x));
      setDragIdx(null);
    }
  };

  const handleGrade = () => {
    const notes: string[] = [];
    let score = 0;
    const total = 8;

    if (chosenGraph === ch.bestGraph) {
      score++;
      notes.push(`Stage 1 (Graph type): Correct — ${ch.bestGraph} fits this data (1/1).`);
    } else {
      notes.push(`Stage 1 (Graph type): Expected ${ch.bestGraph} instead of ${chosenGraph}.`);
    }

    const ax = assessScale(ch.xMin, ch.xMax, ch.xMin, xStep, ch.cols);
    if (ax.verdict === 'Suitable') {
      score++;
      notes.push(`Stage 2 (X scale): Suitable — fits ${ch.xMin} to ${ch.xMax} with ${Math.round(ax.coverageRatio * 100)}% paper coverage (1/1).`);
    } else {
      notes.push(`Stage 2 (X scale): ${ax.verdict}. ${ax.explanation}`);
    }

    const ay = assessScale(ch.yMin, ch.yMax, ch.yMin, yStep, ch.rows);
    if (ay.verdict === 'Suitable') {
      score++;
      notes.push(`Stage 3 (Y scale): Suitable — reaches ${ch.yMax} using ${Math.round(ay.coverageRatio * 100)}% coverage (1/1).`);
    } else {
      notes.push(
        `Stage 3 (Y scale): ${ay.verdict}. Max y needed is ${ch.yMax}, while ${ch.rows} × ${yStep} stops at ${ch.yMin + ch.rows * yStep}.`,
      );
    }

    if (xLabel.trim().length > 2 && yLabel.trim().length > 2) {
      score++;
      notes.push('Stage 4 (Axis labels): Both axes labelled clearly (1/1).');
    } else {
      notes.push('Stage 4 (Axis labels): Enter descriptive x and y axis labels with units.');
    }

    const xTol = (xStep / minorDivs) * 0.6 + 1e-6;
    const yTol = (yStep / minorDivs) * 0.6 + 1e-6;
    const matched = ch.targetPoints.filter((tp) =>
      plotted.some((p) => Math.abs(p.x - tp.x) <= xTol && Math.abs(p.y - tp.y) <= yTol),
    ).length;

    if (matched >= ch.targetPoints.length) {
      score += 2;
      notes.push(`Stages 5–6 (Plotting): 2/2 — all ${ch.targetPoints.length} coordinates snapped accurately.`);
    } else if (matched >= ch.targetPoints.length - 1) {
      score += 1;
      notes.push(`Stages 5–6 (Plotting): 1/2 — ${matched}/${ch.targetPoints.length} coordinates accurate within 0.5 minor division.`);
    } else {
      notes.push(`Stages 5–6 (Plotting): 0/2 — ${matched}/${ch.targetPoints.length} target coordinates matched. Drag misaligned points into position.`);
    }

    if (connected && plotted.length >= Math.min(2, ch.targetPoints.length)) {
      score++;
      notes.push('Stage 7 (Complete graph): Construction completed cleanly (1/1).');
    } else {
      notes.push('Stage 7 (Complete graph): Click "Complete / Join" once your points are plotted.');
    }

    if (interpChoice === ch.interpretCorrect) {
      score++;
      notes.push('Stage 8 (Interpretation): Accurate reading & reasoning (1/1).');
    } else {
      notes.push('Stage 8 (Interpretation): Check the question against your finished graph.');
    }

    setRubric({ score, total, notes });
    recordConstructionScore(ch.id, score, total);
  };

  const handleReset = (idx: number) => {
    const next = CHALLENGES[idx];
    setChallengeIdx(idx);
    setChosenGraph(next.bestGraph);
    setXStep(next.defaultXStep);
    setYStep(next.defaultYStep);
    setXLabel(next.expectedXLabel);
    setYLabel(next.expectedYLabel);
    setPlotted([]);
    setConnected(false);
    setInterpChoice(null);
    setRubric(null);
    setShowMeOpen(false);
  };

  const sortedForRender = useMemo(() => [...plotted].sort((a, b) => a.x - b.x), [plotted]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Graph Construction Challenge</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Practise all 5 graph constructions: choose scales, label axes, tap to plot or drag dots to snap onto minor divisions, complete &amp; interpret.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHALLENGES.map((c, idx) => (
            <Button
              key={c.id}
              size="sm"
              variant={challengeIdx === idx ? 'primary' : 'secondary'}
              onClick={() => handleReset(idx)}
            >
              {c.kind === 'less-than-ogive'
                ? '1. < Ogive'
                : c.kind === 'more-than-ogive'
                  ? '2. > Ogive'
                  : c.kind === 'histogram'
                    ? '3. Histogram'
                    : c.kind === 'frequency-polygon'
                      ? '4. Polygon'
                      : '5. Box Plot'}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border p-3.5 text-xs space-y-1" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="font-bold text-sm">{ch.title}</div>
        <p style={{ color: 'var(--text-secondary)' }}>{ch.scenario}</p>
      </div>

      {showMeOpen && (
        <StepPlayer
          steps={SHOW_ME_STEPS}
          stepIndex={showMeStep}
          onStepChange={(next) => {
            setShowMeStep(next);
            if (next >= 1) {
              setChosenGraph(ch.bestGraph);
              setXStep(ch.defaultXStep);
              setYStep(ch.defaultYStep);
            }
            if (next >= 2) {
              setXLabel(ch.expectedXLabel);
              setYLabel(ch.expectedYLabel);
            }
            if (next >= 3) {
              setPlotted(ch.targetPoints);
            }
            if (next >= 4) {
              setConnected(true);
            }
          }}
          compact
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-xl border p-4 space-y-3 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <label className="block space-y-1">
            <span className="font-bold">1. Graph Type</span>
            <select
              value={chosenGraph}
              onChange={(e) => setChosenGraph(e.target.value)}
              className="w-full rounded border px-2 py-1.5"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            >
              <option>Less-than ogive</option>
              <option>More-than ogive</option>
              <option>Histogram</option>
              <option>Frequency polygon</option>
              <option>Box plot</option>
              <option>Bar chart</option>
              <option>Pie chart</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-bold">2. X Scale (/ big sq)</span>
              <input
                type="number"
                min={0.5}
                step="any"
                value={xStep}
                onChange={(e) => setXStep(Math.max(0.5, Number(e.target.value) || 1))}
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold">3. Y Scale (/ big sq)</span>
              <input
                type="number"
                min={0.5}
                step="any"
                value={yStep}
                onChange={(e) => setYStep(Math.max(0.5, Number(e.target.value) || 1))}
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-bold">4a. X Axis Label</span>
              <input
                type="text"
                value={xLabel}
                onChange={(e) => setXLabel(e.target.value)}
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold">4b. Y Axis Label</span>
              <input
                type="text"
                value={yLabel}
                onChange={(e) => setYLabel(e.target.value)}
                className="w-full rounded border px-2 py-1"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </label>
          </div>

          <div className="rounded border p-2.5 space-y-1.5" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
            <div className="font-bold">5–6. Plot Coordinates ({plotted.length}/{ch.targetPoints.length})</div>
            <p style={{ color: 'var(--text-muted)' }}>
              Tap grid intersections to plot, drag any dot to move it, or Shift-click to remove. Target:{' '}
              {ch.targetPoints.map((p) => `(${p.x}, ${p.y})`).join(', ')}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Button size="sm" variant={connected ? 'primary' : 'secondary'} onClick={() => setConnected((c) => !c)}>
                7. {connected ? 'Completed' : ch.kind === 'histogram' ? 'Draw Bars' : ch.kind === 'box-plot' ? 'Draw Box Plot' : 'Join Points'}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setShowMeOpen(true);
                  setShowMeStep(0);
                }}
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Show Me</span>
              </Button>
              <Button size="sm" onClick={() => { setPlotted([]); setConnected(false); }}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold">8. {ch.interpretQuestion}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {ch.interpretOptions.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setInterpChoice(idx)}
                  className="rounded border px-2 py-1.5 text-left cursor-pointer"
                  style={{
                    borderColor: interpChoice === idx ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: interpChoice === idx ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <Button variant="primary" onClick={handleGrade}>
            <CheckCircle2 className="w-4 h-4" />
            <span>Submit Construction for Rubric Feedback</span>
          </Button>

          {rubric && (
            <div className="rounded-lg border p-3 space-y-1" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
              <div className="font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                <span>Score: {rubric.score} / {rubric.total}</span>
              </div>
              <ul className="space-y-0.5 pt-1">
                {rubric.notes.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Interactive Graph Paper */}
        <div className="lg:col-span-7 rounded-xl border p-3" style={{ backgroundColor: 'var(--graph-bg)', borderColor: 'var(--border-hairline)' }}>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto cursor-crosshair select-none"
            style={{ touchAction: 'none' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            {Array.from({ length: ch.cols * minorDivs + 1 }, (_, i) => {
              const px = padL + (i / (ch.cols * minorDivs)) * plotW;
              const isMaj = i % minorDivs === 0;
              return (
                <line
                  key={`cx-${i}`}
                  x1={px}
                  y1={padT}
                  x2={px}
                  y2={padT + plotH}
                  stroke={isMaj ? 'var(--graph-grid-major)' : 'var(--graph-grid-minor)'}
                  strokeWidth={isMaj ? 1.1 : 0.5}
                />
              );
            })}
            {Array.from({ length: ch.rows * minorDivs + 1 }, (_, j) => {
              const py = padT + plotH - (j / (ch.rows * minorDivs)) * plotH;
              const isMaj = j % minorDivs === 0;
              return (
                <line
                  key={`cy-${j}`}
                  x1={padL}
                  y1={py}
                  x2={padL + plotW}
                  y2={py}
                  stroke={isMaj ? 'var(--graph-grid-major)' : 'var(--graph-grid-minor)'}
                  strokeWidth={isMaj ? 1.1 : 0.5}
                />
              );
            })}

            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--graph-axis)" strokeWidth={1.6} />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--graph-axis)" strokeWidth={1.6} />

            {Array.from({ length: ch.cols + 1 }, (_, i) => (
              <text key={`cxl-${i}`} x={padL + (i / ch.cols) * plotW} y={padT + plotH + 16} textAnchor="middle" fontSize={10} fill="var(--graph-text)">
                {formatNumber(ch.xMin + i * xStep, 1)}
              </text>
            ))}
            {Array.from({ length: ch.rows + 1 }, (_, j) => (
              <text key={`cyl-${j}`} x={padL - 8} y={padT + plotH - (j / ch.rows) * plotH + 4} textAnchor="end" fontSize={10} fill="var(--graph-text)">
                {formatNumber(ch.yMin + j * yStep, 1)}
              </text>
            ))}

            <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--graph-text)">
              {xLabel}
            </text>
            <text transform={`translate(14, ${padT + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--graph-text)">
              {yLabel}
            </text>

            {/* Stage 7 rendering per challenge type */}
            {connected && ch.kind === 'histogram' && sortedForRender.map((p, idx) => (
              <rect
                key={`hb-${idx}`}
                x={toPxX(p.x - 5)}
                y={toPxY(p.y)}
                width={Math.max(4, toPxX(p.x + 5) - toPxX(p.x - 5))}
                height={Math.max(1, toPxY(0) - toPxY(p.y))}
                fill="var(--graph-series-1)"
                fillOpacity={0.35}
                stroke="var(--graph-series-1)"
                strokeWidth={2}
              />
            ))}

            {connected && ch.kind === 'box-plot' && sortedForRender.length >= 5 && (() => {
              const xs = sortedForRender.slice(0, 5).map((p) => p.x);
              const cy = toPxY(5);
              return (
                <g>
                  <line x1={toPxX(xs[0])} y1={cy} x2={toPxX(xs[1])} y2={cy} stroke="var(--graph-series-1)" strokeWidth={2.5} />
                  <line x1={toPxX(xs[3])} y1={cy} x2={toPxX(xs[4])} y2={cy} stroke="var(--graph-series-1)" strokeWidth={2.5} />
                  <rect
                    x={toPxX(xs[1])}
                    y={cy - 22}
                    width={Math.max(4, toPxX(xs[3]) - toPxX(xs[1]))}
                    height={44}
                    fill="var(--graph-series-1)"
                    fillOpacity={0.25}
                    stroke="var(--graph-series-1)"
                    strokeWidth={2.2}
                  />
                  <line x1={toPxX(xs[2])} y1={cy - 22} x2={toPxX(xs[2])} y2={cy + 22} stroke="var(--graph-series-4)" strokeWidth={3} />
                </g>
              );
            })()}

            {connected && (ch.kind === 'less-than-ogive' || ch.kind === 'more-than-ogive' || ch.kind === 'frequency-polygon') && sortedForRender.length >= 2 && (
              <polyline
                fill="none"
                stroke="var(--graph-series-1)"
                strokeWidth={2.5}
                points={sortedForRender.map((p) => `${toPxX(p.x)},${toPxY(p.y)}`).join(' ')}
              />
            )}

            {plotted.map((p, idx) => (
              <g key={`${p.x}-${p.y}-${idx}`} className="cursor-grab">
                <circle cx={toPxX(p.x)} cy={toPxY(p.y)} r={6} fill="var(--graph-series-2)" stroke="var(--graph-bg)" strokeWidth={1.5} />
                <text x={toPxX(p.x)} y={toPxY(p.y) - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--graph-text)">
                  ({formatNumber(p.x, 1)}, {formatNumber(p.y, 1)})
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
