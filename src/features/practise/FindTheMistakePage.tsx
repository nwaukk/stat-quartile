import { useMemo, useState } from 'react';
import { CheckCircle2, SearchCheck } from 'lucide-react';
import { FIXTURE_G1, FIXTURE_G2, FIXTURE_R1 } from '../../engine/fixtures';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { groupedSummary } from '../../engine/groupedStats';
import { rawSummary } from '../../engine/rawStats';
import { pieSectors } from '../../engine/graphModels';
import { Button } from '../../components/ui/Primitives';
import { useProgressStore } from '../../state/progressStore';
import { useSettingsStore } from '../../state/settingsStore';

export interface MistakeExercise {
  id: string;
  title: string;
  mistakeType: string;
  prompt: string;
  wrongValue: number;
  correctValue: number;
  lines: { label: string; valueText: string; isFaulty: boolean }[];
  fixOptions: string[];
  correctFixIndex: number;
  explanation: string;
}

export function buildMistakeExercises(): MistakeExercise[] {
  const g1 = buildFrequencyTable(FIXTURE_G1.classes!).value;
  const g1Sum = groupedSummary(FIXTURE_G1.classes!, 'population')!;
  const g2 = buildFrequencyTable(FIXTURE_G2.classes!).value;
  const r1 = rawSummary(FIXTURE_R1.values!, 'halves-exclusive', 'population')!;
  const pie = pieSectors(FIXTURE_G1.classes!.map((c) => ({ label: `${c.lowerLimit}–${c.upperLimit}`, frequency: c.frequency }))).value;

  return [
    {
      id: 'fm-1',
      title: '1. Plotting Midpoint Instead of Upper Boundary on Less-Than Ogive',
      mistakeType: 'Ogive boundary shift',
      prompt: 'Inspect the less-than ogive coordinate list for Fixture G1. Tap the faulty entry and pick the fix.',
      wrongValue: g1.rows[0].midpoint,
      correctValue: g1.rows[0].upperBoundary,
      lines: [
        { label: 'Anchor', valueText: '(0, 0)', isFaulty: false },
        { label: 'Class 1', valueText: `(midpoint ${g1.rows[0].midpoint}, CF ${g1.rows[0].lessThanCF})`, isFaulty: true },
        { label: 'Class 2', valueText: `(20, ${g1.rows[1].lessThanCF})`, isFaulty: false },
      ],
      fixOptions: [`Plot at upper boundary (${g1.rows[0].upperBoundary}, ${g1.rows[0].lessThanCF}).`, 'Plot at lower boundary (0, 4).', 'Replace CF with frequency 4.'],
      correctFixIndex: 0,
      explanation: 'A less-than ogive always plots cumulative frequency against each upper class boundary, never the midpoint.',
    },
    {
      id: 'fm-2',
      title: '2. Using Ordinary Frequency Instead of Cumulative Frequency',
      mistakeType: 'Non-cumulative ogive',
      prompt: 'Look at the vertical y-values plotted for a less-than ogive on Fixture G1 (4, 6, 8, 12, 10):',
      wrongValue: g1.rows[2].frequency,
      correctValue: g1.rows[2].lessThanCF,
      lines: [
        { label: 'At x = 10', valueText: 'y = 4', isFaulty: false },
        { label: 'At x = 20', valueText: 'y = 10 (4 + 6)', isFaulty: false },
        { label: 'At x = 30', valueText: `y = ${g1.rows[2].frequency} (class 3 frequency alone)`, isFaulty: true },
      ],
      fixOptions: [`Accumulate running total: 4 + 6 + 8 = ${g1.rows[2].lessThanCF}.`, 'Multiply 8 by 10 to get 80.', 'Reset y back to 0 at x = 30.'],
      correctFixIndex: 0,
      explanation: 'Ogives plot cumulative totals (less-than CF = 18 at x = 30), so y never drops.',
    },
    {
      id: 'fm-3',
      title: '3. Forgetting ±0.5 Boundary Adjustment on Integer-Gap Data (G2)',
      mistakeType: 'Integer boundary gap',
      prompt: 'A student prepares Fixture G2 (0–9, 10–19, 20–29):',
      wrongValue: 19 - 10,
      correctValue: g2.rows[1].width,
      lines: [
        { label: 'Gap between 9 and 10', valueText: 'g = 1 -> adjustment ±0.5', isFaulty: false },
        { label: 'Width calculation', valueText: '19 − 10 = 9 (ignoring true boundaries)', isFaulty: true },
        { label: 'Midpoint', valueText: `${g2.rows[1].midpoint}`, isFaulty: false },
      ],
      fixOptions: [`Use true boundaries 9.5 to 19.5 so width h = ${g2.rows[1].width}.`, 'Leave a 1-unit empty gap in the histogram.', 'Add 1 to every frequency.'],
      correctFixIndex: 0,
      explanation: 'With gap g = 1, widen each limit by ±0.5 so 10–19 becomes 9.5–19.5 with width 10.',
    },
    {
      id: 'fm-4',
      title: '4. Dividing Σfx by Number of Classes k Instead of N',
      mistakeType: 'Grouped mean divisor',
      prompt: 'Check this grouped mean working for Fixture G1:',
      wrongValue: g1.sumFx / FIXTURE_G1.classes!.length,
      correctValue: g1Sum.mean.value,
      lines: [
        { label: 'Σfx', valueText: formatNumber(g1.sumFx, 0), isFaulty: false },
        { label: 'Total N = Σf', valueText: String(g1.totalFrequency), isFaulty: false },
        { label: 'Mean step', valueText: `1180 ÷ 5 classes = ${1180 / 5}`, isFaulty: true },
      ],
      fixOptions: [`Divide Σfx by total frequency N = 40 to get ${formatNumber(g1Sum.mean.value, 1)}.`, 'Divide by 20 instead.', 'Multiply 1180 by 5.'],
      correctFixIndex: 0,
      explanation: 'Grouped mean divides Σfx by total frequency N = Σf (40), not by the number of rows k (5).',
    },
    {
      id: 'fm-5',
      title: '5. Swapping Median Class CF with CF_before',
      mistakeType: 'Interpolation formula error',
      prompt: 'Fixture G1 median class is 30–40 (L = 30, f = 12, CF_before = 18, CF = 30, P = 20):',
      wrongValue: 30 + ((20 - 30) / 12) * 10,
      correctValue: g1Sum.median.value,
      lines: [
        { label: 'Median position P', valueText: '40 ÷ 2 = 20', isFaulty: false },
        { label: 'Interpolation step', valueText: '30 + ((20 − 30) / 12) × 10 = 21.67', isFaulty: true },
        { label: 'Class width h', valueText: '10', isFaulty: false },
      ],
      fixOptions: [`Subtract CF_before = 18 instead of 30: 30 + ((20 − 18)/12)×10 = ${formatNumber(g1Sum.median.value, 2)}.`, 'Change L to 40.', 'Use 40 in the numerator.'],
      correctFixIndex: 0,
      explanation: 'The formula requires CF_before (cumulative frequency of the previous class, 18), not the median class own CF (30).',
    },
    {
      id: 'fm-6',
      title: '6. Finding Median on Unsorted Raw Data',
      mistakeType: 'Unsorted median',
      prompt: 'Given raw scores [25, 12, 30, 18, 22]:',
      wrongValue: 30,
      correctValue: 22,
      lines: [
        { label: 'Count n', valueText: '5 observations', isFaulty: false },
        { label: 'Middle value claimed', valueText: '30 (middle position without sorting)', isFaulty: true },
        { label: 'True min / max', valueText: '12 and 30', isFaulty: false },
      ],
      fixOptions: ['Sort ascending first [12, 18, 22, 25, 30] -> median is 22.', 'Average 25 and 12.', 'Pick the last value 22 automatically.'],
      correctFixIndex: 0,
      explanation: 'Always arrange raw data in numerical order before picking the middle observation.',
    },
    {
      id: 'fm-7',
      title: '7. Using Percentages Directly as Pie Sector Angles',
      mistakeType: 'Pie angle degrees',
      prompt: 'Check the pie chart calculation for Fixture G1 (class 30–40 has f = 12 out of 40):',
      wrongValue: 30,
      correctValue: pie.sectors[3].angle,
      lines: [
        { label: 'Percentage', valueText: '12 ÷ 40 × 100 = 30%', isFaulty: false },
        { label: 'Sector angle claimed', valueText: '30° (copied percentage directly)', isFaulty: true },
        { label: 'Total N', valueText: '40', isFaulty: false },
      ],
      fixOptions: [`Multiply proportion by 360°: (12/40) × 360° = ${pie.sectors[3].angle}°.`, 'Divide 30% by 3.6.', 'Use 12° because f = 12.'],
      correctFixIndex: 0,
      explanation: 'A full circle has 360°, not 100°, so multiply 30% by 3.6 (or (f/N)×360°) to get 108°.',
    },
    {
      id: 'fm-8',
      title: '8. Unequal-Width Histogram Using Raw Frequency Height',
      mistakeType: 'Frequency density omitted',
      prompt: 'Fixture G3 has widths [10, 10, 20, 20] and frequencies [5, 15, 20, 10]:',
      wrongValue: 20,
      correctValue: 1.0,
      lines: [
        { label: 'Class 20–40 width', valueText: 'h = 20 (twice first class)', isFaulty: false },
        { label: 'Bar height drawn for 20–40', valueText: 'Height = 20 (raw frequency instead of density)', isFaulty: true },
        { label: 'Total N', valueText: '50', isFaulty: false },
      ],
      fixOptions: ['Divide frequency by width: density = 20 ÷ 20 = 1.0.', 'Make 20–40 narrower to match width 10.', 'Add 10 to earlier classes.'],
      correctFixIndex: 0,
      explanation: 'When widths differ, plot frequency density (f ÷ h) so rectangle area equals frequency.',
    },
    {
      id: 'fm-9',
      title: '9. Histogram Bars Drawn with Gaps',
      mistakeType: 'Continuous histogram gaps',
      prompt: 'Inspect the horizontal axis setup for a continuous histogram:',
      wrongValue: 0.25,
      correctValue: 0,
      lines: [
        { label: 'Data kind', valueText: 'Grouped continuous scores (0–10, 10–20, 20–30)', isFaulty: false },
        { label: 'Bar layout chosen', valueText: 'Separated bars with 25% empty gaps between classes', isFaulty: true },
        { label: 'Vertical baseline', valueText: 'Starts at 0', isFaulty: false },
      ],
      fixOptions: ['Draw adjacent bars touching cleanly at true class boundaries with zero gaps.', 'Switch to a pie chart.', 'Remove the horizontal axis labels.'],
      correctFixIndex: 0,
      explanation: 'Histograms represent continuous intervals, so bars touch at shared boundaries without gaps.',
    },
    {
      id: 'fm-10',
      title: '10. Truncated Bar Chart Axis Starting Above Zero',
      mistakeType: 'Misleading baseline',
      prompt: 'Two monthly sales totals are ₦42,000 and ₦44,000:',
      wrongValue: 40000,
      correctValue: 0,
      lines: [
        { label: 'True difference', valueText: '₦2,000 (about 4.8% higher)', isFaulty: false },
        { label: 'Vertical axis setting', valueText: 'y starts at ₦40,000 -> bar 2 looks double bar 1', isFaulty: true },
        { label: 'Bar widths', valueText: 'Equal widths', isFaulty: false },
      ],
      fixOptions: ['Start the bar chart vertical axis at 0 so heights remain proportional.', 'Start at ₦42,000.', 'Use unequal bar widths.'],
      correctFixIndex: 0,
      explanation: 'Bar charts compare magnitudes by length from zero; starting above zero visually distorts ratios.',
    },
    {
      id: 'fm-11',
      title: '11. Leaving Frequency Polygon Open Instead of Closing to Zero',
      mistakeType: 'Unclosed polygon',
      prompt: 'Checking Fixture G1 frequency polygon vertices (midpoints 5, 15, 25, 35, 45):',
      wrongValue: 4,
      correctValue: 0,
      lines: [
        { label: 'Midpoint vertices', valueText: '(5,4), (15,6), (25,8), (35,12), (45,10)', isFaulty: false },
        { label: 'Polygon endpoints', valueText: 'Stops hanging in mid-air at (5,4) and (45,10)', isFaulty: true },
        { label: 'Y values', valueText: 'Equal widths -> plotted frequency', isFaulty: false },
      ],
      fixOptions: ['Close to zero at (−5, 0) and (55, 0) one class width outside the ends.', 'Connect (5,4) directly to (45,10).', 'Drop straight down to (5,0) and (45,0).'],
      correctFixIndex: 0,
      explanation: 'A frequency polygon closes to the horizontal axis at one class width before the first midpoint and one class width after the last.',
    },
    {
      id: 'fm-12',
      title: '12. Reporting Grouped Statistics as Exact Values',
      mistakeType: 'Exact vs estimated claim',
      prompt: 'Review this student conclusion after computing R1 (raw) and G1 (grouped):',
      wrongValue: r1.median.value,
      correctValue: g1Sum.median.value,
      lines: [
        { label: 'Fixture R1 mean', valueText: `${formatNumber(r1.mean.value, 2)} (exact from raw values)`, isFaulty: false },
        { label: 'Fixture G1 median', valueText: `${formatNumber(g1Sum.median.value, 2)} — claimed "exact candidate score"`, isFaulty: true },
        { label: 'Fixture R1 IQR', valueText: `${r1.iqr.value} (halves-exclusive)`, isFaulty: false },
      ],
      fixOptions: ['Label all grouped averages, quartiles and percentiles as estimated.', 'Never compute medians for grouped tables.', 'Round grouped medians to the nearest 10.'],
      correctFixIndex: 0,
      explanation: 'Because individual values inside intervals are grouped, every grouped statistic and ogive reading is an estimate.',
    },
  ];
}

export function FindTheMistakePage() {
  const exercises = useMemo(() => buildMistakeExercises(), []);
  const { mistakeCompleted, markMistakeSolved } = useProgressStore();
  const { showAnswers } = useSettingsStore();

  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedFix, setSelectedFix] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const ex = exercises[activeIdx];
  const isSolved =
    selectedLine !== null &&
    ex.lines[selectedLine]?.isFaulty &&
    selectedFix === ex.correctFixIndex;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Find the Mistake Lab</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Spot classic statistical errors injected into real calculations: tap the faulty line and choose the correction.
          </p>
        </div>
        <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
          Solved: {mistakeCompleted.length} / {exercises.length}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-1.5 max-h-[540px] overflow-y-auto pr-1 text-xs">
          {exercises.map((item, idx) => {
            const done = mistakeCompleted.includes(item.id);
            const active = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setSelectedLine(null);
                  setSelectedFix(null);
                  setSubmitted(false);
                }}
                className="w-full text-left rounded-lg border p-2.5 flex items-start justify-between gap-2 cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                }}
              >
                <div>
                  <div className="font-bold">{item.title}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{item.mistakeType}</div>
                </div>
                {done && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--status-success)' }} />}
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 rounded-xl border p-5 space-y-4 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <div>
            <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>{ex.mistakeType}</span>
            <h2 className="font-display text-lg font-bold mt-0.5">{ex.title}</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{ex.prompt}</p>
          </div>

          <div className="space-y-2">
            <div className="font-bold">Step A: Tap the faulty line</div>
            {ex.lines.map((ln, idx) => {
              const sel = selectedLine === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => { setSelectedLine(idx); setSubmitted(false); }}
                  className="w-full text-left rounded-lg border p-3 flex items-center justify-between gap-2 cursor-pointer"
                  style={{
                    borderColor: sel ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: sel ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  <span className="font-semibold">{ln.label}</span>
                  <span className="font-mono-data">{ln.valueText}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="font-bold">Step B: Select the correct fix</div>
            {ex.fixOptions.map((opt, idx) => {
              const sel = selectedFix === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => { setSelectedFix(idx); setSubmitted(false); }}
                  className="w-full text-left rounded-lg border p-2.5 cursor-pointer"
                  style={{
                    borderColor: sel ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: sel ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <Button
            size="sm"
            variant="primary"
            disabled={selectedLine === null || selectedFix === null}
            onClick={() => {
              setSubmitted(true);
              if (isSolved) markMistakeSolved(ex.id);
            }}
          >
            <SearchCheck className="w-3.5 h-3.5" />
            <span>Verify Diagnosis</span>
          </Button>

          {submitted && (
            <div
              className="rounded-lg border p-3 space-y-1"
              style={{
                backgroundColor: isSolved ? 'var(--status-success-bg)' : 'var(--status-warning-bg)',
                borderColor: isSolved ? 'var(--status-success)' : 'var(--status-warning)',
                color: isSolved ? 'var(--status-success)' : 'var(--status-warning)',
              }}
            >
              <div className="font-bold">
                {isSolved ? 'Mistake spotted and fixed accurately!' : 'Check your selection: verify which line contains the mathematical or graphing flaw.'}
              </div>
              {showAnswers && <p>{ex.explanation}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
