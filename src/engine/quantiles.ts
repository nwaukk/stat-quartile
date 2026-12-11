import { formatNumber } from './format';
import { traced } from './trace';
import type { CalcStep, QuartileMethod, QuartileResult, Traced } from './types';

function medianOfSorted(sorted: number[]): { value: number; detail: string } {
  const n = sorted.length;
  if (n === 0) return { value: NaN, detail: 'Empty list' };
  if (n % 2 === 1) {
    const idx = (n - 1) / 2;
    return {
      value: sorted[idx],
      detail: `Middle value at position ${idx + 1} = ${formatNumber(sorted[idx], 4)}`,
    };
  }
  const i1 = n / 2 - 1;
  const i2 = n / 2;
  const v = (sorted[i1] + sorted[i2]) / 2;
  return {
    value: v,
    detail: `Average of positions ${i1 + 1} and ${i2 + 1}: (${formatNumber(sorted[i1], 4)} + ${formatNumber(sorted[i2], 4)}) / 2 = ${formatNumber(v, 4)}`,
  };
}

function interpolate1Indexed(sorted: number[], pos1: number): { value: number; detail: string } {
  const n = sorted.length;
  const clamped = Math.max(1, Math.min(n, pos1));
  const lowerIdx = Math.floor(clamped) - 1;
  const upperIdx = Math.ceil(clamped) - 1;
  const frac = clamped - Math.floor(clamped);

  if (lowerIdx === upperIdx) {
    return {
      value: sorted[lowerIdx],
      detail: `Position ${formatNumber(pos1, 4)} (clamped to ${formatNumber(clamped, 4)}) = ${formatNumber(sorted[lowerIdx], 4)}`,
    };
  }
  const v = sorted[lowerIdx] + frac * (sorted[upperIdx] - sorted[lowerIdx]);
  return {
    value: v,
    detail: `Position ${formatNumber(pos1, 4)}: ${formatNumber(sorted[lowerIdx], 4)} + ${formatNumber(frac, 4)} × (${formatNumber(sorted[upperIdx], 4)} − ${formatNumber(sorted[lowerIdx], 4)}) = ${formatNumber(v, 4)}`,
  };
}

export const QUARTILE_METHOD_INFO: Record<
  QuartileMethod,
  { label: string; shortLabel: string; description: string }
> = {
  'halves-exclusive': {
    label: 'Median of halves (median excluded)',
    shortLabel: 'Halves (excluded)',
    description:
      'Split the sorted data at the median. When n is odd, leave the middle value out of both halves. Q₁ is the median of the lower half and Q₃ is the median of the upper half.',
  },
  'halves-inclusive': {
    label: 'Median of halves (median included)',
    shortLabel: 'Halves (included)',
    description:
      'Split the sorted data at the median. When n is odd, include the middle value in both halves. Q₁ and Q₃ are the medians of the lower and upper halves.',
  },
  'position-n-plus-1': {
    label: 'Position p(n + 1) with linear interpolation',
    shortLabel: 'p(n + 1)',
    description:
      'Find positions 0.25(n + 1) for Q₁ and 0.75(n + 1) for Q₃ in the sorted list, interpolating linearly between neighbouring values (clamped to endpoints).',
  },
  'position-n-minus-1': {
    label: 'Position 1 + p(n − 1) with linear interpolation',
    shortLabel: '1 + p(n − 1)',
    description:
      'Find positions 1 + 0.25(n − 1) for Q₁ and 1 + 0.75(n − 1) for Q₃ in the sorted list, interpolating linearly between neighbouring values.',
  },
};

export function quantileRaw(values: number[], method: QuartileMethod): Traced<QuartileResult> {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;

  if (n === 0) {
    const empty = traced(NaN, [], 'exact');
    return traced({ q1: empty, median: empty, q3: empty, iqr: empty, method }, [], 'exact');
  }

  if (n === 1) {
    const v = sorted[0];
    const singleStep = (name: string): CalcStep[] => [
      {
        label: `Single value (n = 1)`,
        formula: `${name} = x_1`,
        value: formatNumber(v, 4),
      },
    ];
    const q1 = traced(v, singleStep('Q_1'), 'exact');
    const median = traced(v, singleStep('Q_2'), 'exact');
    const q3 = traced(v, singleStep('Q_3'), 'exact');
    const iqr = traced(0, [{ label: 'IQR = Q₃ − Q₁', formula: 'IQR = Q_3 - Q_1', substituted: `${formatNumber(v, 4)} - ${formatNumber(v, 4)}`, value: 0 }], 'exact');
    return traced({ q1, median, q3, iqr, method }, [], 'exact');
  }

  const medRes = medianOfSorted(sorted);
  const medianSteps: CalcStep[] = [
    {
      label: 'Sort values in ascending order',
      formula: 'x_{(1)} \\le x_{(2)} \\le \\dots \\le x_{(n)}',
      substituted: n <= 16 ? sorted.map((x) => formatNumber(x, 4)).join(', ') : `${n} sorted values`,
      value: `n = ${n}`,
    },
    {
      label: 'Find the middle position',
      formula: n % 2 === 1 ? '\\text{pos} = \\frac{n + 1}{2}' : '\\text{pos} = \\frac{n}{2} \\text{ and } \\frac{n}{2} + 1',
      substituted: medRes.detail,
      value: formatNumber(medRes.value, 4),
    },
  ];
  const median = traced(medRes.value, medianSteps, 'exact');

  let q1Val = 0;
  let q3Val = 0;
  let q1Steps: CalcStep[] = [];
  let q3Steps: CalcStep[] = [];

  if (method === 'halves-exclusive' || method === 'halves-inclusive') {
    const mid = Math.floor(n / 2);
    const lowerHalf =
      n % 2 === 0
        ? sorted.slice(0, mid)
        : method === 'halves-exclusive'
          ? sorted.slice(0, mid)
          : sorted.slice(0, mid + 1);
    const upperHalf =
      n % 2 === 0
        ? sorted.slice(mid)
        : method === 'halves-exclusive'
          ? sorted.slice(mid + 1)
          : sorted.slice(mid);

    const q1Med = medianOfSorted(lowerHalf);
    const q3Med = medianOfSorted(upperHalf);
    q1Val = q1Med.value;
    q3Val = q3Med.value;

    const splitNote =
      n % 2 === 0
        ? 'Even n: split into equal lower and upper halves'
        : method === 'halves-exclusive'
          ? 'Odd n: exclude the middle value from both halves'
          : 'Odd n: include the middle value in both halves';

    q1Steps = [
      {
        label: 'Take the lower half of sorted data',
        formula: '\\text{Lower half}',
        substituted: lowerHalf.length <= 12 ? lowerHalf.map((x) => formatNumber(x, 4)).join(', ') : `${lowerHalf.length} values`,
        note: splitNote,
      },
      {
        label: 'Find median of lower half (Q₁)',
        formula: 'Q_1 = \\text{median}(\\text{lower half})',
        substituted: q1Med.detail,
        value: formatNumber(q1Val, 4),
      },
    ];
    q3Steps = [
      {
        label: 'Take the upper half of sorted data',
        formula: '\\text{Upper half}',
        substituted: upperHalf.length <= 12 ? upperHalf.map((x) => formatNumber(x, 4)).join(', ') : `${upperHalf.length} values`,
        note: splitNote,
      },
      {
        label: 'Find median of upper half (Q₃)',
        formula: 'Q_3 = \\text{median}(\\text{upper half})',
        substituted: q3Med.detail,
        value: formatNumber(q3Val, 4),
      },
    ];
  } else if (method === 'position-n-plus-1') {
    const p1 = 0.25 * (n + 1);
    const p3 = 0.75 * (n + 1);
    const r1 = interpolate1Indexed(sorted, p1);
    const r3 = interpolate1Indexed(sorted, p3);
    q1Val = r1.value;
    q3Val = r3.value;

    q1Steps = [
      {
        label: 'Compute Q₁ position',
        formula: '\\text{pos}_{Q_1} = 0.25(n + 1)',
        substituted: `0.25(${n} + 1)`,
        value: formatNumber(p1, 4),
      },
      {
        label: 'Interpolate Q₁',
        formula: 'x_{\\lfloor k \\rfloor} + (k - \\lfloor k \\rfloor)(x_{\\lceil k \\rceil} - x_{\\lfloor k \\rfloor})',
        substituted: r1.detail,
        value: formatNumber(q1Val, 4),
      },
    ];
    q3Steps = [
      {
        label: 'Compute Q₃ position',
        formula: '\\text{pos}_{Q_3} = 0.75(n + 1)',
        substituted: `0.75(${n} + 1)`,
        value: formatNumber(p3, 4),
      },
      {
        label: 'Interpolate Q₃',
        formula: 'x_{\\lfloor k \\rfloor} + (k - \\lfloor k \\rfloor)(x_{\\lceil k \\rceil} - x_{\\lfloor k \\rfloor})',
        substituted: r3.detail,
        value: formatNumber(q3Val, 4),
      },
    ];
  } else {
    const p1 = 1 + 0.25 * (n - 1);
    const p3 = 1 + 0.75 * (n - 1);
    const r1 = interpolate1Indexed(sorted, p1);
    const r3 = interpolate1Indexed(sorted, p3);
    q1Val = r1.value;
    q3Val = r3.value;

    q1Steps = [
      {
        label: 'Compute Q₁ position',
        formula: '\\text{pos}_{Q_1} = 1 + 0.25(n - 1)',
        substituted: `1 + 0.25(${n} - 1)`,
        value: formatNumber(p1, 4),
      },
      {
        label: 'Interpolate Q₁',
        formula: 'x_{\\lfloor k \\rfloor} + (k - \\lfloor k \\rfloor)(x_{\\lceil k \\rceil} - x_{\\lfloor k \\rfloor})',
        substituted: r1.detail,
        value: formatNumber(q1Val, 4),
      },
    ];
    q3Steps = [
      {
        label: 'Compute Q₃ position',
        formula: '\\text{pos}_{Q_3} = 1 + 0.75(n - 1)',
        substituted: `1 + 0.75(${n} - 1)`,
        value: formatNumber(p3, 4),
      },
      {
        label: 'Interpolate Q₃',
        formula: 'x_{\\lfloor k \\rfloor} + (k - \\lfloor k \\rfloor)(x_{\\lceil k \\rceil} - x_{\\lfloor k \\rfloor})',
        substituted: r3.detail,
        value: formatNumber(q3Val, 4),
      },
    ];
  }

  const iqrVal = q3Val - q1Val;
  const q1 = traced(q1Val, q1Steps, 'exact');
  const q3 = traced(q3Val, q3Steps, 'exact');
  const iqr = traced(
    iqrVal,
    [
      {
        label: 'Subtract Q₁ from Q₃',
        formula: '\\text{IQR} = Q_3 - Q_1',
        substituted: `${formatNumber(q3Val, 4)} - ${formatNumber(q1Val, 4)}`,
        value: formatNumber(iqrVal, 4),
      },
    ],
    'exact',
  );

  return traced({ q1, median, q3, iqr, method }, [...medianSteps, ...q1Steps, ...q3Steps], 'exact');
}
