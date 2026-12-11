import { FLOAT_TOLERANCE, formatNumber } from './format';
import { quantileRaw } from './quantiles';
import { traced } from './trace';
import type { CalcStep, QuartileMethod, RawSummary, SpreadMode } from './types';

export function interpretBowleySkew(b: number | null): string {
  if (b === null || !Number.isFinite(b)) return 'not defined (IQR is 0)';
  if (b > 0.1) return 'positively skewed (longer tail to the right)';
  if (b < -0.1) return 'negatively skewed (longer tail to the left)';
  return 'roughly symmetrical';
}

export function rawSummary(
  values: number[],
  quartileMethod: QuartileMethod = 'halves-exclusive',
  spreadMode: SpreadMode = 'population',
): RawSummary | null {
  if (!values || values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];

  const total = sorted.reduce((acc, v) => acc + v, 0);
  const meanVal = total / n;

  const sumTrace = traced(
    total,
    [
      {
        label: 'Add all observations',
        formula: '\\sum x = x_1 + x_2 + \\dots + x_n',
        substituted: n <= 12 ? sorted.map((v) => formatNumber(v, 4)).join(' + ') : `Sum of ${n} values`,
        value: formatNumber(total, 4),
      },
    ],
    'exact',
  );

  const meanTrace = traced(
    meanVal,
    [
      ...sumTrace.steps,
      {
        label: 'Divide total by count n',
        formula: '\\bar{x} = \\frac{\\sum x}{n}',
        substituted: `\\frac{${formatNumber(total, 4)}}{${n}}`,
        value: formatNumber(meanVal, 4),
      },
    ],
    'exact',
  );

  // Mode
  const counts = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const c = (counts.get(v) ?? 0) + 1;
    counts.set(v, c);
    if (c > maxFreq) maxFreq = c;
  }

  const modeValues: number[] = [];
  if (maxFreq > 1) {
    for (const [val, cnt] of counts.entries()) {
      if (cnt === maxFreq) modeValues.push(val);
    }
  }

  const modeResult: number[] | 'no mode' = modeValues.length === 0 ? 'no mode' : modeValues;
  const modesTrace = traced<number[] | 'no mode'>(
    modeResult,
    [
      {
        label: 'Count frequency of each distinct value',
        formula: '\\text{Mode} = \\text{value(s) with highest frequency}',
        substituted:
          modeResult === 'no mode'
            ? 'Every value occurs once'
            : `Highest frequency is ${maxFreq}: ${modeResult.map((v) => formatNumber(v, 4)).join(', ')}`,
        value: modeResult === 'no mode' ? 'no mode' : modeResult.map((v) => formatNumber(v, 4)).join(', '),
      },
    ],
    'exact',
  );

  const rangeVal = max - min;
  const rangeTrace = traced(
    rangeVal,
    [
      {
        label: 'Subtract minimum from maximum',
        formula: '\\text{Range} = x_{\\max} - x_{\\min}',
        substituted: `${formatNumber(max, 4)} - ${formatNumber(min, 4)}`,
        value: formatNumber(rangeVal, 4),
      },
    ],
    'exact',
  );

  const quartiles = quantileRaw(sorted, quartileMethod).value;

  // Two-pass variance & SD
  const deviationsSq = sorted.map((x) => (x - meanVal) * (x - meanVal));
  const sumSqDev = deviationsSq.reduce((acc, d) => acc + d, 0);

  let varianceTrace;
  let sdTrace;
  if (spreadMode === 'sample' && n < 2) {
    const msg = 'Needs at least 2 values.';
    varianceTrace = traced<number | null>(
      null,
      [{ label: 'Sample variance requires n ≥ 2', formula: 's^2 = \\frac{\\sum (x - \\bar{x})^2}{n - 1}', value: msg }],
      'exact',
    );
    sdTrace = traced<number | null>(
      null,
      [{ label: 'Sample SD requires n ≥ 2', formula: 's = \\sqrt{s^2}', value: msg }],
      'exact',
    );
  } else {
    const denom = spreadMode === 'population' ? n : n - 1;
    const varVal = sumSqDev / denom;
    const sdVal = Math.sqrt(varVal);
    const varSym = spreadMode === 'population' ? '\\sigma^2' : 's^2';
    const sdSym = spreadMode === 'population' ? '\\sigma' : 's';
    const denomFormula = spreadMode === 'population' ? 'n' : 'n - 1';

    const varSteps: CalcStep[] = [
      {
        label: 'Find mean',
        formula: '\\bar{x} = \\frac{\\sum x}{n}',
        value: formatNumber(meanVal, 4),
      },
      {
        label: 'Sum squared deviations from the mean (two-pass)',
        formula: '\\sum (x - \\bar{x})^2',
        substituted: n <= 6 ? sorted.map((x) => `(${formatNumber(x, 2)} - ${formatNumber(meanVal, 2)})^2`).join(' + ') : `Sum across ${n} values`,
        value: formatNumber(sumSqDev, 4),
      },
      {
        label: `Divide by ${denomFormula}`,
        formula: `${varSym} = \\frac{\\sum (x - \\bar{x})^2}{${denomFormula}}`,
        substituted: `\\frac{${formatNumber(sumSqDev, 4)}}{${denom}}`,
        value: formatNumber(varVal, 4),
      },
    ];
    varianceTrace = traced<number | null>(varVal, varSteps, 'exact');
    sdTrace = traced<number | null>(
      sdVal,
      [
        ...varSteps,
        {
          label: 'Take square root for standard deviation',
          formula: `${sdSym} = \\sqrt{${varSym}}`,
          substituted: `\\sqrt{${formatNumber(varVal, 4)}}`,
          value: formatNumber(sdVal, 4),
        },
      ],
      'exact',
    );
  }

  const iqrVal = quartiles.iqr.value;
  let bowleyVal: number | null = null;
  if (Math.abs(iqrVal) > FLOAT_TOLERANCE) {
    bowleyVal = (quartiles.q3.value + quartiles.q1.value - 2 * quartiles.median.value) / iqrVal;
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
            : `\\frac{${formatNumber(quartiles.q3.value, 4)} + ${formatNumber(quartiles.q1.value, 4)} - 2(${formatNumber(quartiles.median.value, 4)})}{${formatNumber(iqrVal, 4)}}`,
        value: bowleyVal === null ? 'not defined' : formatNumber(bowleyVal, 4),
        note: skewInterpretation,
      },
    ],
    'exact',
  );

  // 1.5 * IQR outliers
  const lowFence = quartiles.q1.value - 1.5 * iqrVal;
  const highFence = quartiles.q3.value + 1.5 * iqrVal;
  const outliers = sorted.filter((x) => x < lowFence - FLOAT_TOLERANCE || x > highFence + FLOAT_TOLERANCE);

  return {
    count: n,
    sortedValues: sorted,
    sum: sumTrace,
    mean: meanTrace,
    median: quartiles.median,
    modes: modesTrace,
    range: rangeTrace,
    min,
    max,
    q1: quartiles.q1,
    q2: quartiles.median,
    q3: quartiles.q3,
    iqr: quartiles.iqr,
    variance: varianceTrace,
    sd: sdTrace,
    spreadMode,
    quartileMethod,
    bowleySkewness: bowleyTrace,
    skewInterpretation,
    outliers,
  };
}
