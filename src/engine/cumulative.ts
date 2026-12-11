import { FLOAT_TOLERANCE, formatNumber } from './format';
import { buildFrequencyTable } from './frequency';
import { traced } from './trace';
import type { CalcStep, ClassRow, Point2D, Traced } from './types';

export function ogivePoints(classes: ClassRow[], mode: 'less-than' | 'more-than'): Traced<Point2D[]> {
  const table = buildFrequencyTable(classes).value;
  if (table.rows.length === 0) {
    return traced([], [], 'estimated');
  }

  const points: Point2D[] = [];
  if (mode === 'less-than') {
    points.push({
      x: table.rows[0].lowerBoundary,
      y: 0,
      label: `(${formatNumber(table.rows[0].lowerBoundary, 2)}, 0)`,
    });
    for (let i = 0; i < table.rows.length; i++) {
      const r = table.rows[i];
      points.push({
        x: r.upperBoundary,
        y: r.lessThanCF,
        label: `(${formatNumber(r.upperBoundary, 2)}, ${r.lessThanCF})`,
        classIndex: i,
      });
    }
  } else {
    for (let i = 0; i < table.rows.length; i++) {
      const r = table.rows[i];
      points.push({
        x: r.lowerBoundary,
        y: r.moreThanCF,
        label: `(${formatNumber(r.lowerBoundary, 2)}, ${r.moreThanCF})`,
        classIndex: i,
      });
    }
    const last = table.rows[table.rows.length - 1];
    points.push({
      x: last.upperBoundary,
      y: 0,
      label: `(${formatNumber(last.upperBoundary, 2)}, 0)`,
    });
  }

  const steps: CalcStep[] = [
    {
      label: mode === 'less-than' ? 'Build less-than ogive coordinates' : 'Build more-than ogive coordinates',
      formula:
        mode === 'less-than'
          ? '(L_1, 0),\\ (U_1, CF_1),\\ \\dots,\\ (U_k, N)'
          : '(L_1, N),\\ \\dots,\\ (L_k, f_k),\\ (U_k, 0)',
      value: `${points.length} points`,
    },
  ];

  return traced(points, steps, 'estimated');
}

export function groupedPercentile(classes: ClassRow[], p: number): Traced<number> {
  const table = buildFrequencyTable(classes).value;
  const N = table.totalFrequency;
  if (table.rows.length === 0 || N <= 0) {
    return traced(NaN, [], 'estimated');
  }

  const clampedP = Math.max(0, Math.min(100, p));
  const P = (clampedP * N) / 100;

  if (clampedP === 0) {
    const val = table.rows[0].lowerBoundary;
    return traced(
      val,
      [{ label: '0th percentile', formula: 'P_0 = L_1', value: formatNumber(val, 4) }],
      'estimated',
    );
  }
  if (clampedP === 100) {
    const val = table.rows[table.rows.length - 1].upperBoundary;
    return traced(
      val,
      [{ label: '100th percentile', formula: 'P_{100} = U_k', value: formatNumber(val, 4) }],
      'estimated',
    );
  }

  // First class whose less-than CF >= P (and f > 0)
  let targetIndex = table.rows.findIndex((r) => r.lessThanCF >= P - FLOAT_TOLERANCE && r.frequency > 0);
  if (targetIndex === -1) {
    targetIndex = table.rows.length - 1;
  }

  const row = table.rows[targetIndex];
  const cfBefore = targetIndex === 0 ? 0 : table.rows[targetIndex - 1].lessThanCF;
  const L = row.lowerBoundary;
  const f = row.frequency;
  const h = row.width;

  const value = f > 0 ? L + ((P - cfBefore) / f) * h : L;

  const labelName =
    clampedP === 50 ? 'Median (Q₂)' : clampedP === 25 ? 'Lower Quartile (Q₁)' : clampedP === 75 ? 'Upper Quartile (Q₃)' : `Percentile P${formatNumber(clampedP, 2)}`;

  const steps: CalcStep[] = [
    {
      label: `Find position for ${labelName}`,
      formula: 'P = \\frac{p}{100} \\times N',
      substituted: `\\frac{${formatNumber(clampedP, 2)}}{100} \\times ${N}`,
      value: formatNumber(P, 4),
    },
    {
      label: `Identify class containing position ${formatNumber(P, 2)}`,
      formula: 'CF_i \\ge P',
      substituted: `Class ${row.label} (boundaries ${formatNumber(L, 2)}–${formatNumber(row.upperBoundary, 2)}, CF = ${row.lessThanCF})`,
      value: row.label,
      highlightRowIndex: targetIndex,
      highlightColumn: 'lessThanCF',
    },
    {
      label: 'Read L, CF_before, f and h',
      formula: 'L = \\text{lower boundary},\\ CF_{\\text{before}} = \\text{previous CF},\\ f = \\text{class freq},\\ h = \\text{width}',
      substituted: `L = ${formatNumber(L, 4)},\\ CF_{\\text{before}} = ${cfBefore},\\ f = ${f},\\ h = ${formatNumber(h, 4)}`,
      highlightRowIndex: targetIndex,
    },
    {
      label: `Interpolate ${labelName}`,
      formula: 'L + \\left(\\frac{P - CF_{\\text{before}}}{f}\\right) \\times h',
      substituted: `${formatNumber(L, 4)} + \\left(\\frac{${formatNumber(P, 4)} - ${cfBefore}}{${f}}\\right) \\times ${formatNumber(h, 4)}`,
      value: formatNumber(value, 4),
      highlightRowIndex: targetIndex,
    },
  ];

  return traced(value, steps, 'estimated');
}

export function ogiveIntersection(classes: ClassRow[]): { x: number; y: number } | null {
  const lt = ogivePoints(classes, 'less-than').value;
  const mt = ogivePoints(classes, 'more-than').value;
  if (lt.length < 2 || mt.length < 2) return null;

  // Check every pair of segments for intersection
  for (let i = 0; i < lt.length - 1; i++) {
    const a1 = lt[i];
    const a2 = lt[i + 1];
    for (let j = 0; j < mt.length - 1; j++) {
      const b1 = mt[j];
      const b2 = mt[j + 1];

      // Overlap in x
      const xMin = Math.max(Math.min(a1.x, a2.x), Math.min(b1.x, b2.x));
      const xMax = Math.min(Math.max(a1.x, a2.x), Math.max(b1.x, b2.x));
      if (xMax < xMin - FLOAT_TOLERANCE) continue;

      const da = a2.x - a1.x;
      const db = b2.x - b1.x;
      if (Math.abs(da) < FLOAT_TOLERANCE || Math.abs(db) < FLOAT_TOLERANCE) continue;

      const ma = (a2.y - a1.y) / da;
      const mb = (b2.y - b1.y) / db;
      const denom = ma - mb;
      if (Math.abs(denom) < FLOAT_TOLERANCE) {
        // Collinear/flat at same height? e.g. zero-freq plateau at N/2
        const ya = a1.y;
        const yb = b1.y;
        if (Math.abs(ya - yb) < FLOAT_TOLERANCE) {
          return { x: xMin, y: ya };
        }
        continue;
      }

      // ma*(x - a1.x) + a1.y = mb*(x - b1.x) + b1.y
      const x = (mb * b1.x - b1.y - (ma * a1.x - a1.y)) / -denom;
      if (x >= xMin - FLOAT_TOLERANCE && x <= xMax + FLOAT_TOLERANCE) {
        const y = ma * (x - a1.x) + a1.y;
        return { x, y };
      }
    }
  }
  return null;
}

export function valueAtX(
  classes: ClassRow[],
  x: number,
): { cf: number; percentageBelow: number; countBelow: number; countAbove: number } | null {
  const table = buildFrequencyTable(classes).value;
  const N = table.totalFrequency;
  if (table.rows.length === 0 || N <= 0 || !Number.isFinite(x)) return null;

  const firstL = table.rows[0].lowerBoundary;
  const lastU = table.rows[table.rows.length - 1].upperBoundary;

  let cf = 0;
  if (x <= firstL) {
    cf = 0;
  } else if (x >= lastU) {
    cf = N;
  } else {
    for (let i = 0; i < table.rows.length; i++) {
      const r = table.rows[i];
      if (x >= r.lowerBoundary - FLOAT_TOLERANCE && x <= r.upperBoundary + FLOAT_TOLERANCE) {
        const prevCF = i === 0 ? 0 : table.rows[i - 1].lessThanCF;
        cf = prevCF + ((x - r.lowerBoundary) / r.width) * r.frequency;
        break;
      }
    }
  }

  return {
    cf,
    percentageBelow: (cf / N) * 100,
    countBelow: cf,
    countAbove: N - cf,
  };
}
