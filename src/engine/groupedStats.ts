import { groupedPercentile } from './cumulative';
import { FLOAT_TOLERANCE, formatNumber } from './format';
import { buildFrequencyTable } from './frequency';
import { interpretBowleySkew } from './rawStats';
import { traced } from './trace';
import type { CalcStep, ClassRow, GroupedSummary, SpreadMode } from './types';

export function groupedSummary(
  classes: ClassRow[],
  spreadMode: SpreadMode = 'population',
): GroupedSummary | null {
  const tableRes = buildFrequencyTable(classes);
  const table = tableRes.value;
  if (table.rows.length === 0 || table.totalFrequency <= 0) return null;

  const N = table.totalFrequency;
  const rows = table.rows;

  // Mean
  const meanVal = table.sumFx / N;
  const meanTrace = traced(
    meanVal,
    [
      {
        label: 'Find class midpoints and fx',
        formula: 'x = \\frac{L + U}{2},\\quad fx = f \\times x',
        substituted: rows.map((r) => `${r.frequency} \\times ${formatNumber(r.midpoint, 2)} = ${formatNumber(r.fx, 2)}`).join('; '),
        value: `\\sum fx = ${formatNumber(table.sumFx, 4)}`,
        highlightColumn: 'fx',
      },
      {
        label: 'Divide Σfx by N',
        formula: '\\bar{x} = \\frac{\\sum fx}{\\sum f}',
        substituted: `\\frac{${formatNumber(table.sumFx, 4)}}{${N}}`,
        value: formatNumber(meanVal, 4),
      },
    ],
    'estimated',
  );

  // Quartiles & Median
  const q1Trace = groupedPercentile(classes, 25);
  const medianTrace = groupedPercentile(classes, 50);
  const q3Trace = groupedPercentile(classes, 75);
  const iqrVal = q3Trace.value - q1Trace.value;
  const iqrTrace = traced(
    iqrVal,
    [
      {
        label: 'Subtract Q₁ from Q₃',
        formula: '\\text{IQR} = Q_3 - Q_1',
        substituted: `${formatNumber(q3Trace.value, 4)} - ${formatNumber(q1Trace.value, 4)}`,
        value: formatNumber(iqrVal, 4),
      },
    ],
    'estimated',
  );

  // Approximate range
  const minBoundary = rows[0].lowerBoundary;
  const maxBoundary = rows[rows.length - 1].upperBoundary;
  const approxRangeVal = maxBoundary - minBoundary;
  const approxRangeTrace = traced(
    approxRangeVal,
    [
      {
        label: 'Subtract lowest boundary from highest boundary',
        formula: '\\text{Approx. Range} = U_{\\max} - L_{\\min}',
        substituted: `${formatNumber(maxBoundary, 4)} - ${formatNumber(minBoundary, 4)}`,
        value: formatNumber(approxRangeVal, 4),
      },
    ],
    'estimated',
  );

  // Modal class (highest frequency, or highest frequency density if widths differ)
  let modalIdx = 0;
  let bestMetric = -1;
  for (let i = 0; i < rows.length; i++) {
    const metric = table.hasUnequalWidths ? rows[i].frequencyDensity : rows[i].frequency;
    if (metric > bestMetric) {
      bestMetric = metric;
      modalIdx = i;
    }
  }
  const modalRow = rows[modalIdx];
  const f1 = modalRow.frequency;
  const f0 = modalIdx > 0 ? rows[modalIdx - 1].frequency : 0;
  const f2 = modalIdx < rows.length - 1 ? rows[modalIdx + 1].frequency : 0;
  const denomMode = (f1 - f0) + (f1 - f2);

  let modeVal: number | 'not defined' = 'not defined';
  if (Math.abs(denomMode) > FLOAT_TOLERANCE) {
    modeVal = modalRow.lowerBoundary + ((f1 - f0) / denomMode) * modalRow.width;
  }

  const modeTrace = traced<number | 'not defined'>(
    modeVal,
    [
      {
        label: table.hasUnequalWidths
          ? 'Identify modal class (highest frequency density)'
          : 'Identify modal class (highest frequency)',
        formula: table.hasUnequalWidths ? '\\text{Density} = \\frac{f}{h}' : '\\max(f)',
        substituted: `Modal class is ${modalRow.label} (L = ${formatNumber(modalRow.lowerBoundary, 2)}, f₁ = ${f1}, f₀ = ${f0}, f₂ = ${f2}, h = ${formatNumber(modalRow.width, 2)})`,
        value: modalRow.label,
        highlightRowIndex: modalIdx,
      },
      {
        label: 'Apply grouped mode formula',
        formula: '\\text{Mode} = L + \\frac{f_1 - f_0}{(f_1 - f_0) + (f_1 - f_2)} \\times h',
        substituted:
          modeVal === 'not defined'
            ? 'Denominator (f₁ − f₀) + (f₁ − f₂) = 0'
            : `${formatNumber(modalRow.lowerBoundary, 4)} + \\frac{${f1} - ${f0}}{(${f1} - ${f0}) + (${f1} - ${f2})} \\times ${formatNumber(modalRow.width, 4)}`,
        value: modeVal === 'not defined' ? 'not defined' : formatNumber(modeVal, 4),
        highlightRowIndex: modalIdx,
      },
    ],
    'estimated',
  );

  // Two-pass grouped variance & SD
  const sumFDevSq = rows.reduce((acc, r) => acc + r.frequency * (r.midpoint - meanVal) * (r.midpoint - meanVal), 0);
  let varianceTrace;
  let sdTrace;

  if (spreadMode === 'sample' && N < 2) {
    const msg = 'Needs at least 2 values.';
    varianceTrace = traced<number | null>(null, [{ label: 'Sample variance requires N ≥ 2', formula: 's^2', value: msg }], 'estimated');
    sdTrace = traced<number | null>(null, [{ label: 'Sample SD requires N ≥ 2', formula: 's', value: msg }], 'estimated');
  } else {
    const denom = spreadMode === 'population' ? N : N - 1;
    const varVal = sumFDevSq / denom;
    const sdVal = Math.sqrt(varVal);
    const varSym = spreadMode === 'population' ? '\\sigma^2' : 's^2';
    const sdSym = spreadMode === 'population' ? '\\sigma' : 's';
    const denomFormula = spreadMode === 'population' ? '\\sum f' : '\\sum f - 1';

    const varSteps: CalcStep[] = [
      {
        label: 'Compute squared deviations from the grouped mean',
        formula: '\\sum f(x - \\bar{x})^2',
        substituted: `Using two-pass deviations with mean ${formatNumber(meanVal, 4)}`,
        value: formatNumber(sumFDevSq, 4),
        highlightColumn: 'fDevSq',
      },
      {
        label: `Divide by ${denomFormula}`,
        formula: `${varSym} = \\frac{\\sum f(x - \\bar{x})^2}{${denomFormula}}`,
        substituted: `\\frac{${formatNumber(sumFDevSq, 4)}}{${denom}}`,
        value: formatNumber(varVal, 4),
      },
    ];
    varianceTrace = traced<number | null>(varVal, varSteps, 'estimated');
    sdTrace = traced<number | null>(
      sdVal,
      [
        ...varSteps,
        {
          label: 'Take square root',
          formula: `${sdSym} = \\sqrt{${varSym}}`,
          substituted: `\\sqrt{${formatNumber(varVal, 4)}}`,
          value: formatNumber(sdVal, 4),
        },
      ],
      'estimated',
    );
  }

  // Bowley skewness
  let bowleyVal: number | null = null;
  if (Math.abs(iqrVal) > FLOAT_TOLERANCE) {
    bowleyVal = (q3Trace.value + q1Trace.value - 2 * medianTrace.value) / iqrVal;
  }
  const skewInterpretation = interpretBowleySkew(bowleyVal);
  const bowleyTrace = traced<number | null>(
    bowleyVal,
    [
      {
        label: "Bowley's skewness coefficient",
        formula: 'Sk_B = \\frac{Q_3 + Q_1 - 2Q_2}{Q_3 - Q_1}',
        substituted:
          bowleyVal === null
            ? 'IQR is 0'
            : `\\frac{${formatNumber(q3Trace.value, 4)} + ${formatNumber(q1Trace.value, 4)} - 2(${formatNumber(medianTrace.value, 4)})}{${formatNumber(iqrVal, 4)}}`,
        value: bowleyVal === null ? 'not defined' : formatNumber(bowleyVal, 4),
        note: skewInterpretation,
      },
    ],
    'estimated',
  );

  return {
    totalFrequency: N,
    mean: meanTrace,
    median: medianTrace,
    q1: q1Trace,
    q3: q3Trace,
    iqr: iqrTrace,
    approxRange: approxRangeTrace,
    minBoundary,
    maxBoundary,
    modalClassLabel: modalRow.label,
    modalClassIndex: modalIdx,
    mode: modeTrace,
    variance: varianceTrace,
    sd: sdTrace,
    spreadMode,
    bowleySkewness: bowleyTrace,
    skewInterpretation,
  };
}
