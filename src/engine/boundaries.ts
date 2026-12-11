import { FLOAT_TOLERANCE } from './format';
import type { ClassRow, NormalisedClass, ValidationIssue } from './types';

export interface NormaliseResult {
  classes: NormalisedClass[];
  gap: number;
  errors: ValidationIssue[];
}

export function normaliseClasses(rows: ClassRow[]): NormaliseResult {
  const errors: ValidationIssue[] = [];

  if (!rows || rows.length === 0) {
    return {
      classes: [],
      gap: 0,
      errors: [{ message: 'Enter at least one value.' }],
    };
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (
      r.lowerLimit === null ||
      r.lowerLimit === undefined ||
      !Number.isFinite(r.lowerLimit) ||
      r.upperLimit === null ||
      r.upperLimit === undefined ||
      !Number.isFinite(r.upperLimit)
    ) {
      errors.push({
        row: i + 1,
        message: 'Open-ended classes cannot be used for ogives or means. Give the last class an upper limit.',
      });
      return { classes: [], gap: 0, errors };
    }
    if (r.upperLimit <= r.lowerLimit) {
      errors.push({
        row: i + 1,
        message: `Row ${i + 1} upper limit (${r.upperLimit}) must be greater than lower limit (${r.lowerLimit}).`,
      });
      return { classes: [], gap: 0, errors };
    }
    if (r.frequency === null || r.frequency === undefined || !Number.isFinite(r.frequency)) {
      errors.push({
        row: i + 1,
        message: `Row ${i + 1} has no frequency.`,
      });
      return { classes: [], gap: 0, errors };
    }
    if (r.frequency < 0) {
      errors.push({
        row: i + 1,
        message: 'Frequency cannot be negative.',
      });
      return { classes: [], gap: 0, errors };
    }
  }

  // Check ordering and gaps
  const gaps: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const curr = rows[i];
    const next = rows[i + 1];
    const g = next.lowerLimit - curr.upperLimit;
    if (g < -FLOAT_TOLERANCE) {
      errors.push({
        row: i + 2,
        message: `Some class intervals overlap (${curr.lowerLimit}–${curr.upperLimit} and ${next.lowerLimit}–${next.upperLimit}).`,
      });
      return { classes: [], gap: 0, errors };
    }
    gaps.push(g);
  }

  let gap = 0;
  if (gaps.length > 0) {
    gap = gaps[0];
    for (let i = 1; i < gaps.length; i++) {
      if (Math.abs(gaps[i] - gap) > FLOAT_TOLERANCE) {
        errors.push({
          row: i + 2,
          message: 'The gaps between classes are not consistent.',
        });
        return { classes: [], gap: 0, errors };
      }
    }
  } else {
    // Single class: if limits are integers and look discrete-like, keep gap 0 unless specified
    gap = 0;
  }

  const totalFreq = rows.reduce((acc, r) => acc + r.frequency, 0);
  if (totalFreq <= 0) {
    errors.push({
      message: 'The total frequency is zero, so there is nothing to graph.',
    });
    return { classes: [], gap, errors };
  }

  const classes: NormalisedClass[] = rows.map((r, idx) => {
    const lowerBoundary = r.lowerLimit - gap / 2;
    const upperBoundary = r.upperLimit + gap / 2;
    const width = upperBoundary - lowerBoundary;
    const midpoint = (lowerBoundary + upperBoundary) / 2;
    return {
      id: r.id,
      index: idx,
      label: `${r.lowerLimit}–${r.upperLimit}`,
      lowerLimit: r.lowerLimit,
      upperLimit: r.upperLimit,
      lowerBoundary,
      upperBoundary,
      width,
      midpoint,
      frequency: r.frequency,
    };
  });

  return { classes, gap, errors: [] };
}
