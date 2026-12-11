import { FLOAT_TOLERANCE, formatNumber } from './format';
import type { ScaleAssessment, ScaleVerdict } from './types';

export function isNiceStepValue(step: number): boolean {
  if (!Number.isFinite(step) || step <= 0) return false;
  const exp = Math.floor(Math.log10(step));
  const base = step / Math.pow(10, exp);
  // Check 1, 2, 5 (and 10 due to floating boundary)
  return (
    Math.abs(base - 1) < 1e-6 ||
    Math.abs(base - 2) < 1e-6 ||
    Math.abs(base - 5) < 1e-6 ||
    Math.abs(base - 10) < 1e-6
  );
}

export function niceStepSeries(span: number, targetSquares: number): number {
  if (span <= 0 || targetSquares <= 0) return 1;
  const rawStep = span / targetSquares;
  const exp = Math.floor(Math.log10(rawStep));
  const candidates = [1, 2, 5, 10].map((m) => m * Math.pow(10, exp));
  for (const c of candidates) {
    if (c >= rawStep - FLOAT_TOLERANCE) return c;
  }
  return 10 * Math.pow(10, exp);
}

export function recommendScale(
  dataMin: number,
  dataMax: number,
  numSquares: number,
  forceZeroStart = false,
): { start: number; step: number } {
  const safeMin = forceZeroStart ? Math.min(0, dataMin) : dataMin;
  const span = Math.max(1e-6, dataMax - safeMin);
  // Aim for >= 70% coverage (use ~80% of squares)
  const targetSquares = Math.max(1, Math.floor(numSquares * 0.85));
  let step = niceStepSeries(span, targetSquares);

  const start = forceZeroStart && dataMin >= 0 ? 0 : Math.floor(safeMin / step) * step;

  // Ensure dataMax fits inside numSquares
  while (start + step * numSquares < dataMax - FLOAT_TOLERANCE) {
    const exp = Math.floor(Math.log10(step));
    const norm = step / Math.pow(10, exp);
    if (norm < 1.5) step = 2 * Math.pow(10, exp);
    else if (norm < 3.5) step = 5 * Math.pow(10, exp);
    else step = 10 * Math.pow(10, exp);
  }

  return { start, step };
}

export function assessScale(
  dataMin: number,
  dataMax: number,
  start: number,
  unitsPerBigSquare: number,
  numSquares: number,
): ScaleAssessment {
  const axisMin = start;
  const axisMax = start + unitsPerBigSquare * numSquares;
  const axisSpan = axisMax - axisMin;
  const dataSpan = dataMax - dataMin;
  const coverageRatio = axisSpan > 0 ? dataSpan / axisSpan : 0;
  const isNiceStep = isNiceStepValue(unitsPerBigSquare);
  const rec = recommendScale(dataMin, dataMax, numSquares, dataMin >= 0 && start === 0);

  let verdict: ScaleVerdict;
  let explanation: string;

  if (!Number.isFinite(unitsPerBigSquare) || unitsPerBigSquare <= 0) {
    verdict = 'Does not fit, scale too small';
    explanation = 'Units per big square must be a positive number.';
  } else if (start > dataMin + FLOAT_TOLERANCE || axisMax < dataMax - FLOAT_TOLERANCE) {
    verdict = 'Does not fit, scale too small';
    const reasons: string[] = [];
    if (start > dataMin + FLOAT_TOLERANCE) {
      reasons.push(`axis starts at ${formatNumber(start, 2)}, above data minimum ${formatNumber(dataMin, 2)}`);
    }
    if (axisMax < dataMax - FLOAT_TOLERANCE) {
      reasons.push(
        `axis stops at ${formatNumber(axisMax, 2)} (${numSquares} × ${formatNumber(unitsPerBigSquare, 2)}), below data maximum ${formatNumber(dataMax, 2)}`,
      );
    }
    explanation = `Does not fit: ${reasons.join(' and ')}. Try starting at ${formatNumber(rec.start, 2)} with ${formatNumber(rec.step, 2)} units per big square.`;
  } else if (!isNiceStep) {
    verdict = 'Awkward step';
    explanation = `All data (${formatNumber(dataMin, 2)} to ${formatNumber(dataMax, 2)}) fits up to ${formatNumber(axisMax, 2)}, but ${formatNumber(unitsPerBigSquare, 2)} units per square is not from the 1, 2, 5 × 10^k series, making minor divisions awkward to read. Better choice: ${formatNumber(rec.step, 2)} units per square.`;
  } else if (coverageRatio < 0.4 - FLOAT_TOLERANCE) {
    verdict = 'Too cramped, scale too large';
    explanation = `The data spans ${formatNumber(dataSpan, 2)} units (${formatNumber(dataMin, 2)} to ${formatNumber(dataMax, 2)}), which uses only ${formatNumber(coverageRatio * 100, 1)}% of the ${formatNumber(axisSpan, 2)}-unit axis (${numSquares} squares). Points will be cramped together. Try ${formatNumber(rec.step, 2)} units per square.`;
  } else if (coverageRatio < 0.7 - FLOAT_TOLERANCE) {
    verdict = 'Fits but wasteful';
    explanation = `All data fits (${formatNumber(dataMin, 2)} to ${formatNumber(dataMax, 2)} inside ${formatNumber(axisMin, 2)} to ${formatNumber(axisMax, 2)}), using ${formatNumber(coverageRatio * 100, 1)}% of the axis. Aim for at least 70% coverage; ${formatNumber(rec.step, 2)} units per square uses the paper better.`;
  } else {
    verdict = 'Suitable';
    explanation = `Suitable scale: data (${formatNumber(dataMin, 2)} to ${formatNumber(dataMax, 2)}) fits comfortably within ${formatNumber(axisMin, 2)} to ${formatNumber(axisMax, 2)}, uses ${formatNumber(coverageRatio * 100, 1)}% of the axis (≥ 70%), and uses a clean step of ${formatNumber(unitsPerBigSquare, 2)} per square.`;
  }

  return {
    verdict,
    explanation,
    axisMin,
    axisMax,
    coverageRatio,
    isNiceStep,
    recommendedStart: rec.start,
    recommendedStep: rec.step,
  };
}
