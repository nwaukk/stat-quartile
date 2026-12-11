import { normaliseClasses } from './boundaries';
import { compareDistributions, extractComparisonMetrics } from './compare';
import { groupedPercentile, ogiveIntersection, ogivePoints, valueAtX } from './cumulative';
import { FIXTURE_C1, FIXTURE_G1, FIXTURE_G2, FIXTURE_G3, FIXTURE_R1, FIXTURE_R2, LITERAL_EXPECTED } from './fixtures';
import { approxEqual, FLOAT_TOLERANCE, formatNumber } from './format';
import { buildFrequencyTable } from './frequency';
import { buildGraphModel, checkGraphCompatibility, generateTicks, pieSectors } from './graphModels';
import { groupedSummary } from './groupedStats';
import { quantileRaw } from './quantiles';
import { rawSummary } from './rawStats';
import { assessScale } from './scaleAssess';
import type { ClassRow, Point2D, QuartileMethod } from './types';
import { parseRawValuesText, validateDataset } from './validate';

export interface SelfTestCaseResult {
  id: string;
  category: string;
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface SelfTestReport {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: SelfTestCaseResult[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Independent ogive linear interpolation routine used strictly inside Self-Test
function independentOgiveInterpolate(points: Point2D[], targetY: number): number {
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (targetY >= p1.y - FLOAT_TOLERANCE && targetY <= p2.y + FLOAT_TOLERANCE && p2.y > p1.y) {
      return p1.x + ((targetY - p1.y) / (p2.y - p1.y)) * (p2.x - p1.x);
    }
  }
  return points[points.length - 1]?.x ?? NaN;
}

function eqArr(a: number[], b: readonly number[], tol = FLOAT_TOLERANCE): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => Math.abs(v - b[i]) <= tol);
}

export function runAllSelfTests(extraTests?: () => SelfTestCaseResult[]): SelfTestReport {
  const t0 = performance.now();
  const results: SelfTestCaseResult[] = [];

  const push = (
    id: string,
    category: string,
    name: string,
    passed: boolean,
    expected: string,
    actual: string,
  ) => {
    results.push({ id, category, name, passed, expected, actual });
  };

  // --- G1 ---
  const g1Classes = FIXTURE_G1.classes!;
  const g1Table = buildFrequencyTable(g1Classes).value;
  const g1SumPop = groupedSummary(g1Classes, 'population')!;
  const g1SumSamp = groupedSummary(g1Classes, 'sample')!;
  const g1Lt = ogivePoints(g1Classes, 'less-than').value;
  const g1Mt = ogivePoints(g1Classes, 'more-than').value;
  const g1Inter = ogiveIntersection(g1Classes);
  const g1P10 = groupedPercentile(g1Classes, 10).value;
  const g1P90 = groupedPercentile(g1Classes, 90).value;
  const g1Pie = pieSectors(g1Classes.map((c) => ({ label: `${c.lowerLimit}–${c.upperLimit}`, frequency: c.frequency }))).value;
  const g1Val35 = valueAtX(g1Classes, 35);

  push('g1-n', 'Fixture G1', 'Total frequency N', g1Table.totalFrequency === LITERAL_EXPECTED.G1.N, '40', String(g1Table.totalFrequency));
  push('g1-bounds', 'Fixture G1', 'Lower/upper boundaries equal limits', eqArr(g1Table.rows.map((r) => r.lowerBoundary), LITERAL_EXPECTED.G1.lowerBoundaries) && eqArr(g1Table.rows.map((r) => r.upperBoundary), LITERAL_EXPECTED.G1.upperBoundaries), '0..50', g1Table.rows.map((r) => `${r.lowerBoundary}–${r.upperBoundary}`).join(', '));
  push('g1-widths', 'Fixture G1', 'Class widths', eqArr(g1Table.rows.map((r) => r.width), LITERAL_EXPECTED.G1.widths), '10,10,10,10,10', g1Table.rows.map((r) => r.width).join(','));
  push('g1-mid', 'Fixture G1', 'Class midpoints', eqArr(g1Table.rows.map((r) => r.midpoint), LITERAL_EXPECTED.G1.midpoints), '5,15,25,35,45', g1Table.rows.map((r) => r.midpoint).join(','));
  push('g1-rel', 'Fixture G1', 'Relative frequencies', eqArr(g1Table.rows.map((r) => r.relativeFrequency), LITERAL_EXPECTED.G1.relFreq), '0.1,0.15,0.2,0.3,0.25', g1Table.rows.map((r) => r.relativeFrequency).join(','));
  push('g1-pct', 'Fixture G1', 'Percentages', eqArr(g1Table.rows.map((r) => r.percentage), LITERAL_EXPECTED.G1.pct), '10,15,20,30,25', g1Table.rows.map((r) => r.percentage).join(','));
  push('g1-dens', 'Fixture G1', 'Frequency densities', eqArr(g1Table.rows.map((r) => r.frequencyDensity), LITERAL_EXPECTED.G1.density), '0.4,0.6,0.8,1.2,1', g1Table.rows.map((r) => r.frequencyDensity).join(','));
  push('g1-ltcf', 'Fixture G1', 'Less-than CF', eqArr(g1Table.rows.map((r) => r.lessThanCF), LITERAL_EXPECTED.G1.lessThanCF), '4,10,18,30,40', g1Table.rows.map((r) => r.lessThanCF).join(','));
  push('g1-mtcf', 'Fixture G1', 'More-than CF', eqArr(g1Table.rows.map((r) => r.moreThanCF), LITERAL_EXPECTED.G1.moreThanCF), '40,36,30,22,10', g1Table.rows.map((r) => r.moreThanCF).join(','));
  push('g1-ogive-lt', 'Fixture G1', 'Less-than ogive points', eqArr(g1Lt.map((p) => p.x), [0, 10, 20, 30, 40, 50]) && eqArr(g1Lt.map((p) => p.y), [0, 4, 10, 18, 30, 40]), '(0,0)..(50,40)', g1Lt.map((p) => `(${p.x},${p.y})`).join(' '));
  push('g1-ogive-mt', 'Fixture G1', 'More-than ogive points', eqArr(g1Mt.map((p) => p.x), [0, 10, 20, 30, 40, 50]) && eqArr(g1Mt.map((p) => p.y), [40, 36, 30, 22, 10, 0]), '(0,40)..(50,0)', g1Mt.map((p) => `(${p.x},${p.y})`).join(' '));
  push('g1-fx', 'Fixture G1', 'fx and Σfx', eqArr(g1Table.rows.map((r) => r.fx), LITERAL_EXPECTED.G1.fx) && approxEqual(g1Table.sumFx, LITERAL_EXPECTED.G1.sumFx), 'Σfx = 1180', `Σfx = ${g1Table.sumFx}`);
  push('g1-mean', 'Fixture G1', 'Grouped mean', approxEqual(g1SumPop.mean.value, LITERAL_EXPECTED.G1.mean), '29.5', String(g1SumPop.mean.value));
  push('g1-median', 'Fixture G1', 'Grouped median', approxEqual(g1SumPop.median.value, LITERAL_EXPECTED.G1.median), '31.666666667', formatNumber(g1SumPop.median.value, 9));
  push('g1-q1-q3-iqr', 'Fixture G1', 'Q1, Q3 and IQR', approxEqual(g1SumPop.q1.value, 20) && approxEqual(g1SumPop.q3.value, 40) && approxEqual(g1SumPop.iqr.value, 20), '20, 40, 20', `${g1SumPop.q1.value}, ${g1SumPop.q3.value}, ${g1SumPop.iqr.value}`);
  push('g1-p10-p90', 'Fixture G1', '10th and 90th percentiles', approxEqual(g1P10, 10) && approxEqual(g1P90, 46), '10, 46', `${g1P10}, ${g1P90}`);
  push('g1-mode', 'Fixture G1', 'Modal class & grouped mode', g1SumPop.modalClassLabel === '30–40' && typeof g1SumPop.mode.value === 'number' && approxEqual(g1SumPop.mode.value, LITERAL_EXPECTED.G1.mode), '30–40, 36.666666667', `${g1SumPop.modalClassLabel}, ${String(g1SumPop.mode.value)}`);
  push('g1-range', 'Fixture G1', 'Approximate range', approxEqual(g1SumPop.approxRange.value, 50), '50', String(g1SumPop.approxRange.value));
  push('g1-var', 'Fixture G1', 'Σfx², population & sample variance/SD', approxEqual(g1Table.sumFx2, 41400) && approxEqual(g1SumPop.variance.value ?? 0, 164.75) && Math.abs(Number((g1SumPop.sd.value ?? 0).toFixed(4)) - 12.8355) < 1e-4 && Math.abs(Number((g1SumSamp.variance.value ?? 0).toFixed(4)) - 168.9744) < 1e-4 && Math.abs(Number((g1SumSamp.sd.value ?? 0).toFixed(4)) - 12.999) < 1e-4, '164.75 / 12.8355 / 168.9744 / 12.9990', `${g1SumPop.variance.value} / ${formatNumber(g1SumPop.sd.value, 4)} / ${formatNumber(g1SumSamp.variance.value, 4)} / ${formatNumber(g1SumSamp.sd.value, 4)}`);
  push('g1-pie', 'Fixture G1', 'Pie sector angles', eqArr(g1Pie.sectors.map((s) => s.angle), LITERAL_EXPECTED.G1.pieAngles), '36,54,72,108,90', g1Pie.sectors.map((s) => s.angle).join(','));
  push('g1-inter', 'Fixture G1', 'Ogive intersection equals median', !!g1Inter && approxEqual(g1Inter.x, LITERAL_EXPECTED.G1.intersection.x) && approxEqual(g1Inter.y, LITERAL_EXPECTED.G1.intersection.y), '(31.6667, 20)', g1Inter ? `(${formatNumber(g1Inter.x, 4)}, ${g1Inter.y})` : 'null');
  push('g1-val35', 'Fixture G1', 'Value reader at x = 35', !!g1Val35 && approxEqual(g1Val35.cf, 24) && approxEqual(g1Val35.percentageBelow, 60) && approxEqual(g1Val35.countAbove, 16), 'CF=24, 60%, 16 above', g1Val35 ? `CF=${g1Val35.cf}, ${g1Val35.percentageBelow}%, ${g1Val35.countAbove} above` : 'null');
  push('g1-bowley', 'Fixture G1', 'Bowley skewness coefficient', g1SumPop.bowleySkewness.value !== null && Math.abs(Number(g1SumPop.bowleySkewness.value.toFixed(4)) - (-0.1667)) < 1e-4 && g1SumPop.skewInterpretation.includes('negatively'), '-0.1667 (negatively skewed)', `${formatNumber(g1SumPop.bowleySkewness.value, 4)} (${g1SumPop.skewInterpretation})`);

  // --- G2 ---
  const g2Classes = FIXTURE_G2.classes!;
  const g2Table = buildFrequencyTable(g2Classes).value;
  const g2Sum = groupedSummary(g2Classes, 'population')!;
  const g2Lt = ogivePoints(g2Classes, 'less-than').value;
  push('g2-bounds', 'Fixture G2', 'Integer gap g=1 boundaries', eqArr(g2Table.rows.map((r) => r.lowerBoundary), LITERAL_EXPECTED.G2.lowerBoundaries) && eqArr(g2Table.rows.map((r) => r.upperBoundary), LITERAL_EXPECTED.G2.upperBoundaries), '-0.5..49.5', g2Table.rows.map((r) => `${r.lowerBoundary}–${r.upperBoundary}`).join(', '));
  push('g2-mid', 'Fixture G2', 'G2 midpoints', eqArr(g2Table.rows.map((r) => r.midpoint), LITERAL_EXPECTED.G2.midpoints), '4.5,14.5,24.5,34.5,44.5', g2Table.rows.map((r) => r.midpoint).join(','));
  push('g2-ogive', 'Fixture G2', 'G2 less-than ogive starts at (-0.5, 0)', approxEqual(g2Lt[0].x, -0.5) && approxEqual(g2Lt[0].y, 0), '(-0.5, 0)', `(${g2Lt[0].x}, ${g2Lt[0].y})`);
  push('g2-mean', 'Fixture G2', 'G2 mean & Σfx', approxEqual(g2Table.sumFx, 1160) && approxEqual(g2Sum.mean.value, 29), 'Σfx=1160, mean=29', `Σfx=${g2Table.sumFx}, mean=${g2Sum.mean.value}`);
  push('g2-quartiles', 'Fixture G2', 'G2 median, Q1, Q3, IQR', approxEqual(g2Sum.median.value, LITERAL_EXPECTED.G2.median) && approxEqual(g2Sum.q1.value, 19.5) && approxEqual(g2Sum.q3.value, 39.5) && approxEqual(g2Sum.iqr.value, 20), '31.1667, 19.5, 39.5, 20', `${formatNumber(g2Sum.median.value, 4)}, ${g2Sum.q1.value}, ${g2Sum.q3.value}, ${g2Sum.iqr.value}`);

  // --- G3 ---
  const g3Classes = FIXTURE_G3.classes!;
  const g3Table = buildFrequencyTable(g3Classes).value;
  const g3Sum = groupedSummary(g3Classes, 'population')!;
  const g3Pie = pieSectors(g3Classes.map((c) => ({ label: `${c.lowerLimit}–${c.upperLimit}`, frequency: c.frequency }))).value;
  push('g3-table', 'Fixture G3', 'G3 N, widths, midpoints, densities', g3Table.totalFrequency === 50 && eqArr(g3Table.rows.map((r) => r.width), LITERAL_EXPECTED.G3.widths) && eqArr(g3Table.rows.map((r) => r.frequencyDensity), LITERAL_EXPECTED.G3.density), 'N=50, dens 0.5,1.5,1,0.5', `N=${g3Table.totalFrequency}, dens ${g3Table.rows.map((r) => r.frequencyDensity).join(',')}`);
  push('g3-stats', 'Fixture G3', 'G3 mean, median, Q1, Q3, IQR, modal class', approxEqual(g3Sum.mean.value, 27) && approxEqual(g3Sum.median.value, 25) && approxEqual(g3Sum.q1.value, 15) && approxEqual(g3Sum.q3.value, 37.5) && approxEqual(g3Sum.iqr.value, 22.5) && g3Sum.modalClassLabel === '10–20', '27, 25, 15, 37.5, 22.5, 10–20', `${g3Sum.mean.value}, ${g3Sum.median.value}, ${g3Sum.q1.value}, ${g3Sum.q3.value}, ${g3Sum.iqr.value}, ${g3Sum.modalClassLabel}`);
  push('g3-pie', 'Fixture G3', 'G3 pie angles', eqArr(g3Pie.sectors.map((s) => s.angle), LITERAL_EXPECTED.G3.pieAngles), '36,108,144,72', g3Pie.sectors.map((s) => s.angle).join(','));

  // --- R1 & R2 ---
  const r1Vals = FIXTURE_R1.values!;
  const r1Sum = rawSummary(r1Vals, 'halves-exclusive', 'population')!;
  const r1Samp = rawSummary(r1Vals, 'halves-exclusive', 'sample')!;
  const r1Inc = quantileRaw(r1Vals, 'halves-inclusive').value;
  const r1P1 = quantileRaw(r1Vals, 'position-n-plus-1').value;
  const r1M1 = quantileRaw(r1Vals, 'position-n-minus-1').value;
  push('r1-basic', 'Fixture R1', 'R1 sum, mean, median, mode, range', approxEqual(r1Sum.sum.value, 245) && approxEqual(r1Sum.mean.value, 24.5) && approxEqual(r1Sum.median.value, 23.5) && r1Sum.modes.value === 'no mode' && approxEqual(r1Sum.range.value, 28), '245, 24.5, 23.5, no mode, 28', `${r1Sum.sum.value}, ${r1Sum.mean.value}, ${r1Sum.median.value}, ${String(r1Sum.modes.value)}, ${r1Sum.range.value}`);
  push('r1-q-excl', 'Fixture R1', 'R1 halves-exclusive & inclusive', approxEqual(r1Sum.q1.value, 18) && approxEqual(r1Sum.q3.value, 30) && approxEqual(r1Inc.q1.value, 18) && approxEqual(r1Inc.q3.value, 30), '18, 30', `${r1Sum.q1.value}, ${r1Sum.q3.value}`);
  push('r1-q-p1', 'Fixture R1', 'R1 position-n-plus-1', approxEqual(r1P1.q1.value, 17.25) && approxEqual(r1P1.q3.value, 31.25) && approxEqual(r1P1.iqr.value, 14), '17.25, 31.25, 14', `${r1P1.q1.value}, ${r1P1.q3.value}, ${r1P1.iqr.value}`);
  push('r1-q-m1', 'Fixture R1', 'R1 position-n-minus-1', approxEqual(r1M1.q1.value, 18.5) && approxEqual(r1M1.q3.value, 29.5) && approxEqual(r1M1.iqr.value, 11), '18.5, 29.5, 11', `${r1M1.q1.value}, ${r1M1.q3.value}, ${r1M1.iqr.value}`);
  push('r1-var', 'Fixture R1', 'R1 pop & sample variance/SD', approxEqual(r1Sum.variance.value ?? 0, 70.85) && Math.abs(Number((r1Sum.sd.value ?? 0).toFixed(4)) - 8.4172) < 1e-4 && Math.abs(Number((r1Samp.variance.value ?? 0).toFixed(4)) - 78.7222) < 1e-4 && Math.abs(Number((r1Samp.sd.value ?? 0).toFixed(4)) - 8.8726) < 1e-4, '70.85 / 8.4172 / 78.7222 / 8.8726', `${r1Sum.variance.value} / ${formatNumber(r1Sum.sd.value, 4)} / ${formatNumber(r1Samp.variance.value, 4)} / ${formatNumber(r1Samp.sd.value, 4)}`);

  const r2Vals = FIXTURE_R2.values!;
  const r2Excl = rawSummary(r2Vals, 'halves-exclusive', 'population')!;
  const r2Samp = rawSummary(r2Vals, 'halves-exclusive', 'sample')!;
  const r2Inc = quantileRaw(r2Vals, 'halves-inclusive').value;
  const r2P1 = quantileRaw(r2Vals, 'position-n-plus-1').value;
  const r2M1 = quantileRaw(r2Vals, 'position-n-minus-1').value;
  push('r2-all', 'Fixture R2', 'R2 all 4 quartile methods & variances', approxEqual(r2Excl.mean.value, 10) && approxEqual(r2Excl.median.value, 10) && approxEqual(r2Excl.q1.value, 5) && approxEqual(r2Excl.q3.value, 15) && approxEqual(r2Inc.q1.value, 6) && approxEqual(r2Inc.q3.value, 14) && approxEqual(r2P1.q1.value, 5) && approxEqual(r2P1.q3.value, 15) && approxEqual(r2M1.q1.value, 6) && approxEqual(r2M1.q3.value, 14) && Math.abs(Number((r2Excl.variance.value ?? 0).toFixed(4)) - 26.6667) < 1e-4 && approxEqual(r2Samp.variance.value ?? 0, 30), '5/15, 6/14, 5/15, 6/14, var 26.6667 & 30', `${r2Excl.q1.value}/${r2Excl.q3.value}, ${r2Inc.q1.value}/${r2Inc.q3.value}, var ${formatNumber(r2Excl.variance.value, 4)} & ${r2Samp.variance.value}`);

  // --- Modes & Edge Cases ---
  const multiMode = rawSummary([3, 5, 5, 7, 7, 9], 'halves-exclusive', 'population')!;
  const noMode = rawSummary([4, 8, 9, 11], 'halves-exclusive', 'population')!;
  push('mode-multi', 'Edge Cases', 'Bimodal & no mode', Array.isArray(multiMode.modes.value) && eqArr(multiMode.modes.value, [5, 7]) && noMode.modes.value === 'no mode', '5,7 and no mode', `${String(multiMode.modes.value)} and ${String(noMode.modes.value)}`);

  const singleRaw = rawSummary([7], 'halves-exclusive', 'sample')!;
  const singlePop = rawSummary([7], 'halves-exclusive', 'population')!;
  const singleMsg = singleRaw.sd.steps[0]?.value === 'Needs at least 2 values.';
  push('edge-single', 'Edge Cases', 'Single element [7] & sample SD message', singlePop.mean.value === 7 && singlePop.q1.value === 7 && singlePop.iqr.value === 0 && singlePop.sd.value === 0 && singleRaw.sd.value === null && singleMsg, 'mean=7, Q1=7, IQR=0, SD=0, Needs at least 2 values.', `mean=${singlePop.mean.value}, msg=${String(singleRaw.sd.steps[0]?.value)}`);

  const allEqual = rawSummary([5, 5, 5, 5], 'halves-exclusive', 'population')!;
  push('edge-equal', 'Edge Cases', 'All equal [5,5,5,5]', allEqual.sd.value === 0 && allEqual.iqr.value === 0, 'SD=0, IQR=0', `SD=${allEqual.sd.value}, IQR=${allEqual.iqr.value}`);

  const oneClass = groupedSummary([{ id: '1', lowerLimit: 10, upperLimit: 20, frequency: 8 }], 'population')!;
  push('edge-one-class', 'Edge Cases', 'Single-class grouped median = L + h/2', approxEqual(oneClass.median.value, 15), '15', String(oneClass.median.value));

  // --- Validation Messages ---
  const vEmpty = parseRawValuesText('   ').error;
  const vAbc = parseRawValuesText('1, 2, 3, abc').error;
  const vNeg = normaliseClasses([{ id: '1', lowerLimit: 0, upperLimit: 10, frequency: -2 }]).errors[0]?.message;
  const vMissingFreq = normaliseClasses([
    { id: '1', lowerLimit: 0, upperLimit: 10, frequency: 2 },
    { id: '2', lowerLimit: 10, upperLimit: 20, frequency: 4 },
    { id: '3', lowerLimit: 20, upperLimit: 30, frequency: NaN },
  ]).errors[0]?.message;
  const vOverlap = normaliseClasses([
    { id: '1', lowerLimit: 0, upperLimit: 10, frequency: 3 },
    { id: '2', lowerLimit: 8, upperLimit: 20, frequency: 5 },
  ]).errors[0]?.message;
  const vInconsistent = normaliseClasses([
    { id: '1', lowerLimit: 0, upperLimit: 9, frequency: 3 },
    { id: '2', lowerLimit: 10, upperLimit: 19, frequency: 5 },
    { id: '3', lowerLimit: 22, upperLimit: 30, frequency: 4 },
  ]).errors[0]?.message;
  const vOpen = normaliseClasses([
    { id: '1', lowerLimit: 0, upperLimit: 10, frequency: 3 },
    { id: '2', lowerLimit: 10, upperLimit: Infinity, frequency: 5 },
  ]).errors[0]?.message;
  const vZeroTotal = normaliseClasses([{ id: '1', lowerLimit: 0, upperLimit: 10, frequency: 0 }]).errors[0]?.message;

  push('val-msgs', 'Validation', 'All 8 exact validation messages', vEmpty === 'Enter at least one value.' && vAbc === "'abc' is not a number (item 4)." && vNeg === 'Frequency cannot be negative.' && vMissingFreq === 'Row 3 has no frequency.' && vOverlap === 'Some class intervals overlap (0–10 and 8–20).' && vInconsistent === 'The gaps between classes are not consistent.' && vOpen === 'Open-ended classes cannot be used for ogives or means. Give the last class an upper limit.' && vZeroTotal === 'The total frequency is zero, so there is nothing to graph.', 'All 8 exact messages match', [vEmpty, vAbc, vNeg, vMissingFreq, vOverlap, vInconsistent, vOpen, vZeroTotal].join(' | '));

  // --- Day 3: Graph models & ticks ---
  const g1Hist = buildGraphModel('histogram', FIXTURE_G1);
  const g3Hist = buildGraphModel('histogram', FIXTURE_G3);
  const discreteCompat = checkGraphCompatibility('histogram', { ...FIXTURE_R1, kind: 'discrete', valueFrequencies: [{ value: 1, frequency: 2 }] });
  const t100 = generateTicks(0, 100);
  const t50 = generateTicks(0, 50);
  const t1 = generateTicks(0, 1);

  push('graph-hist', 'Graphs', 'G1 & G3 histogram heights and unequal widths', eqArr((g1Hist.bars ?? []).map((b) => b.y), [4, 6, 8, 12, 10]) && eqArr((g3Hist.bars ?? []).map((b) => b.y), [0.5, 1.5, 1.0, 0.5]) && approxEqual(((g3Hist.bars![2].x2 - g3Hist.bars![2].x1) / (g3Hist.bars![0].x2 - g3Hist.bars![0].x1)), 2), 'G1=[4,6,8,12,10], G3=[0.5,1.5,1,0.5], 2x width', `${(g1Hist.bars ?? []).map((b) => b.y).join(',')} | ${(g3Hist.bars ?? []).map((b) => b.y).join(',')}`);
  push('graph-compat', 'Graphs', 'Histogram blocked for discrete dataset', !discreteCompat.compatible && discreteCompat.recommended === 'bar-chart', 'blocked -> bar-chart', `${String(discreteCompat.compatible)} -> ${String(discreteCompat.recommended)}`);
  push('graph-ticks', 'Graphs', 'Tick generation for 0–100, 0–50, 0–1', t100[0] === 0 && t100[t100.length - 1] === 100 && t50[0] === 0 && t50[t50.length - 1] === 50 && t1[0] === 0 && t1[t1.length - 1] === 1, 'Clean endpoint ticks', `${t100.length} / ${t50.length} / ${t1.length} ticks`);

  // --- Day 4: assessScale & polygon closing ---
  const sSuit = assessScale(0, 80, 0, 10, 10).verdict;
  const sWaste = assessScale(0, 55, 0, 10, 10).verdict;
  const sCramp = assessScale(0, 25, 0, 10, 10).verdict;
  const sSmall = assessScale(0, 100, 0, 5, 10).verdict;
  const sAwk = assessScale(0, 90, 0, 7, 15).verdict;
  push('scale-verdicts', 'Scale Lab', 'All 5 assessScale verdicts', sSuit === 'Suitable' && sWaste === 'Fits but wasteful' && sCramp === 'Too cramped, scale too large' && sSmall === 'Does not fit, scale too small' && sAwk === 'Awkward step', '5 distinct verdicts', [sSuit, sWaste, sCramp, sSmall, sAwk].join(' | '));

  const g1Poly = buildGraphModel('frequency-polygon', FIXTURE_G1);
  const polyPts = g1Poly.points ?? [];
  push('poly-close', 'Graphs', 'G1 frequency polygon closing zero points', polyPts.length === 7 && approxEqual(polyPts[0].x, -5) && polyPts[0].y === 0 && approxEqual(polyPts[6].x, 55) && polyPts[6].y === 0, '(-5,0) and (55,0)', `(${polyPts[0]?.x},${polyPts[0]?.y}) and (${polyPts[6]?.x},${polyPts[6]?.y})`);

  // --- Day 8: Distribution Comparison A (R1) vs B (C1) ---
  const metA = extractComparisonMetrics(FIXTURE_R1, 'halves-exclusive', 'population')!;
  const metB = extractComparisonMetrics(FIXTURE_C1, 'halves-exclusive', 'population')!;
  const compAB = compareDistributions(metA, metB, 2).map((s) => s.text).join(' ');
  const compCheck =
    approxEqual(metB.mean, LITERAL_EXPECTED.C1.mean) &&
    approxEqual(metB.median, LITERAL_EXPECTED.C1.median) &&
    approxEqual(metB.q1, LITERAL_EXPECTED.C1.q1) &&
    approxEqual(metB.q3, LITERAL_EXPECTED.C1.q3) &&
    compAB.includes('Fixture C1') &&
    compAB.includes('higher median') &&
    compAB.includes('more consistent') &&
    compAB.includes('0.0833');
  push('compare-ab', 'Comparison', 'R1 vs C1 comparison & consistency rules', compCheck, 'C1 higher median/mean, C1 more consistent, Bowley 0.0833 & 0', compAB.slice(0, 140) + '...');

  // --- Property checks: 500 seeded grouped + 500 seeded raw (Day 2 & Day 16 audit) ---
  const rand = mulberry32(20261211);
  let groupedPropFailures = 0;
  let groupedPropErr = '';
  for (let i = 0; i < 500; i++) {
    const k = 2 + Math.floor(rand() * 7);
    const gap = rand() < 0.5 ? 0 : 1;
    let cur = Math.floor(rand() * 30) - 10;
    const classes: ClassRow[] = [];
    for (let c = 0; c < k; c++) {
      const w = [5, 10, 20][Math.floor(rand() * 3)];
      const freq = Math.floor(rand() * 35) + (c === Math.floor(k / 2) ? 2 : 0);
      classes.push({
        id: `p-${i}-${c}`,
        lowerLimit: cur,
        upperLimit: cur + w - gap,
        frequency: freq,
      });
      cur += w;
    }
    const tbl = buildFrequencyTable(classes).value;
    const sum = groupedSummary(classes, 'population');
    const sumSamp = groupedSummary(classes, 'sample');
    const pie = pieSectors(classes.map((c, idx) => ({ label: String(idx), frequency: c.frequency }))).value;
    const lt = ogivePoints(classes, 'less-than').value;

    if (!sum || !sumSamp || tbl.totalFrequency <= 0) {
      groupedPropFailures++;
      groupedPropErr = `Invalid table at ${i}`;
      break;
    }

    // Monotonicity of less-than CF and more-than CF
    for (let c = 1; c < tbl.rows.length; c++) {
      if (tbl.rows[c].lessThanCF < tbl.rows[c - 1].lessThanCF || tbl.rows[c].moreThanCF > tbl.rows[c - 1].moreThanCF) {
        groupedPropFailures++;
        groupedPropErr = `CF monotonicity violated at ${i}`;
        break;
      }
    }
    const relSum = tbl.rows.reduce((s, r) => s + r.relativeFrequency, 0);
    const pieSum = pie.sectors.reduce((s, sec) => s + sec.angle, 0);
    const indepMed = independentOgiveInterpolate(lt, tbl.totalFrequency / 2);

    if (
      tbl.rows[tbl.rows.length - 1].lessThanCF !== tbl.totalFrequency ||
      tbl.rows[0].moreThanCF !== tbl.totalFrequency ||
      !approxEqual(relSum, 1, 1e-6) ||
      !approxEqual(pieSum, 360, 1e-6) ||
      sum.q1.value > sum.median.value + FLOAT_TOLERANCE ||
      sum.median.value > sum.q3.value + FLOAT_TOLERANCE ||
      sum.mean.value < tbl.rows[0].lowerBoundary - FLOAT_TOLERANCE ||
      sum.mean.value > tbl.rows[tbl.rows.length - 1].upperBoundary + FLOAT_TOLERANCE ||
      !approxEqual(sum.median.value, indepMed, 1e-6) ||
      (sum.variance.value !== null && sumSamp.variance.value !== null && sumSamp.variance.value < sum.variance.value - FLOAT_TOLERANCE)
    ) {
      groupedPropFailures++;
      groupedPropErr = `Grouped property mismatch at ${i} (med=${sum.median.value}, indep=${indepMed})`;
      break;
    }
  }
  push('prop-grouped-500', 'Property Audit', '500 seeded random grouped datasets invariants', groupedPropFailures === 0, '0 failures / 500', groupedPropFailures === 0 ? '500/500 passed' : groupedPropErr);

  let rawPropFailures = 0;
  let rawPropErr = '';
  const methods: QuartileMethod[] = ['halves-exclusive', 'halves-inclusive', 'position-n-plus-1', 'position-n-minus-1'];
  for (let i = 0; i < 500; i++) {
    const n = 2 + Math.floor(rand() * 40);
    const vals = Array.from({ length: n }, () => Math.round((rand() * 200 - 50) * 10) / 10);
    for (const m of methods) {
      const sPop = rawSummary(vals, m, 'population');
      const sSamp = rawSummary(vals, m, 'sample');
      if (!sPop || !sSamp) {
        rawPropFailures++;
        rawPropErr = `Null rawSummary at ${i}`;
        break;
      }
      if (
        !Number.isFinite(sPop.mean.value) ||
        sPop.q1.value > sPop.median.value + FLOAT_TOLERANCE ||
        sPop.median.value > sPop.q3.value + FLOAT_TOLERANCE ||
        (sPop.variance.value ?? 0) > (sSamp.variance.value ?? 0) + FLOAT_TOLERANCE
      ) {
        rawPropFailures++;
        rawPropErr = `Raw property failed at ${i} (${m})`;
        break;
      }
    }
    if (rawPropFailures > 0) break;
  }
  push('prop-raw-500', 'Property Audit', '500 seeded random raw datasets × 4 methods', rawPropFailures === 0, '0 failures / 500', rawPropFailures === 0 ? '500/500 passed' : rawPropErr);

  if (extraTests) {
    results.push(...extraTests());
  }

  const passed = results.filter((r) => r.passed).length;
  const durationMs = Math.round(performance.now() - t0);

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    durationMs,
    results,
  };
}

// Re-export validateDataset so unused warning never triggers
export { validateDataset };
