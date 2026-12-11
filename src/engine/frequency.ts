import { normaliseClasses } from './boundaries';
import { FLOAT_TOLERANCE, formatNumber } from './format';
import { traced } from './trace';
import type {
  BoundaryRule,
  CalcStep,
  ClassRow,
  FrequencyTableResult,
  FrequencyTableRow,
  Traced,
} from './types';

export function buildFrequencyTable(classes: ClassRow[]): Traced<FrequencyTableResult> {
  const norm = normaliseClasses(classes);
  if (norm.errors.length > 0 || norm.classes.length === 0) {
    return traced(
      {
        rows: [],
        totalFrequency: 0,
        gap: 0,
        hasUnequalWidths: false,
        sumFx: 0,
        sumFx2: 0,
      },
      [
        {
          label: 'Validation',
          formula: 'N = \\sum f',
          value: norm.errors[0]?.message ?? 'Invalid classes',
        },
      ],
      'estimated',
    );
  }

  const totalFrequency = norm.classes.reduce((sum, c) => sum + c.frequency, 0);
  const firstWidth = norm.classes[0].width;
  const hasUnequalWidths = norm.classes.some((c) => Math.abs(c.width - firstWidth) > FLOAT_TOLERANCE);

  let runningLessThan = 0;
  let remainingMoreThan = totalFrequency;
  let sumFx = 0;
  let sumFx2 = 0;

  const rows: FrequencyTableRow[] = norm.classes.map((c) => {
    runningLessThan += c.frequency;
    const moreThanCF = remainingMoreThan;
    remainingMoreThan -= c.frequency;

    const relativeFrequency = c.frequency / totalFrequency;
    const percentage = relativeFrequency * 100;
    const frequencyDensity = c.width > 0 ? c.frequency / c.width : 0;
    const fx = c.frequency * c.midpoint;
    const fx2 = c.frequency * c.midpoint * c.midpoint;
    sumFx += fx;
    sumFx2 += fx2;

    return {
      ...c,
      relativeFrequency,
      percentage,
      frequencyDensity,
      lessThanCF: runningLessThan,
      moreThanCF,
      fx,
      fx2,
    };
  });

  const steps: CalcStep[] = [
    {
      label: 'Find total frequency N',
      formula: 'N = \\sum f',
      substituted: rows.map((r) => String(r.frequency)).join(' + '),
      value: totalFrequency,
    },
    {
      label: 'Compute class boundaries, widths and midpoints',
      formula: 'x = \\frac{L + U}{2},\\quad h = U - L',
      substituted: norm.gap === 0 ? 'Contiguous classes (boundaries = limits)' : `Gap g = ${norm.gap} (boundaries ± ${norm.gap / 2})`,
      value: `${rows.length} classes`,
    },
    {
      label: 'Compute cumulative frequencies',
      formula: 'CF_{\\text{less},i} = \\sum_{j=1}^{i} f_j',
      substituted: rows.map((r) => String(r.lessThanCF)).join(', '),
      value: totalFrequency,
    },
    {
      label: 'Sum fx for grouped mean',
      formula: '\\sum fx = \\sum (f_i \\cdot x_i)',
      substituted: rows.map((r) => formatNumber(r.fx, 2)).join(' + '),
      value: formatNumber(sumFx, 4),
    },
  ];

  return traced(
    {
      rows,
      totalFrequency,
      gap: norm.gap,
      hasUnequalWidths,
      sumFx,
      sumFx2,
    },
    steps,
    'estimated',
  );
}

export function sturgesClassCount(n: number): number {
  if (n <= 1) return 1;
  return Math.max(2, Math.ceil(1 + 3.322 * Math.log10(n)));
}

export function groupRawData(
  values: number[],
  start: number,
  width: number,
  numClasses?: number,
  boundaryRule: BoundaryRule = 'lower-inclusive',
): { classes: ClassRow[]; excludedCount: number } {
  if (values.length === 0 || width <= 0 || !Number.isFinite(start) || !Number.isFinite(width)) {
    return { classes: [], excludedCount: values.length };
  }

  const maxVal = Math.max(...values);
  let count = numClasses && numClasses >= 1 ? Math.floor(numClasses) : Math.ceil((maxVal - start) / width);
  if (count < 1) count = 1;
  // If lower-inclusive and maxVal lands exactly on the upper edge of the last auto class, add 1 class if auto
  if (!numClasses && boundaryRule === 'lower-inclusive' && maxVal >= start + count * width - FLOAT_TOLERANCE) {
    count += 1;
  }

  const classes: ClassRow[] = [];
  for (let i = 0; i < count; i++) {
    const lowerLimit = Number((start + i * width).toFixed(10));
    const upperLimit = Number((start + (i + 1) * width).toFixed(10));
    classes.push({
      id: `cls-${i + 1}`,
      lowerLimit,
      upperLimit,
      frequency: 0,
    });
  }

  let excludedCount = 0;
  for (const v of values) {
    let placed = false;
    for (let i = 0; i < classes.length; i++) {
      const c = classes[i];
      if (boundaryRule === 'lower-inclusive') {
        if (v >= c.lowerLimit - FLOAT_TOLERANCE && v < c.upperLimit - FLOAT_TOLERANCE) {
          c.frequency += 1;
          placed = true;
          break;
        }
      } else {
        if (v > c.lowerLimit + FLOAT_TOLERANCE && v <= c.upperLimit + FLOAT_TOLERANCE) {
          c.frequency += 1;
          placed = true;
          break;
        }
      }
    }
    if (!placed) {
      excludedCount += 1;
    }
  }

  return { classes, excludedCount };
}
