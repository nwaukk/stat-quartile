import { FLOAT_TOLERANCE, formatNumber } from './format';
import { groupedSummary } from './groupedStats';
import { rawSummary } from './rawStats';
import type { Dataset, QuartileMethod, SpreadMode } from './types';

export interface ComparisonMetrics {
  name: string;
  exactness: 'exact' | 'estimated';
  count: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  range: number;
  min: number;
  max: number;
  sd: number | null;
  bowley: number | null;
  skewLabel: string;
}

export interface ComparisonStatement {
  topic: 'central-tendency' | 'spread' | 'consistency' | 'shape';
  text: string;
}

export function extractComparisonMetrics(
  dataset: Dataset,
  quartileMethod: QuartileMethod,
  spreadMode: SpreadMode,
): ComparisonMetrics | null {
  if (dataset.kind === 'raw') {
    const s = rawSummary(dataset.values ?? [], quartileMethod, spreadMode);
    if (!s) return null;
    return {
      name: dataset.name,
      exactness: 'exact',
      count: s.count,
      mean: s.mean.value,
      median: s.median.value,
      q1: s.q1.value,
      q3: s.q3.value,
      iqr: s.iqr.value,
      range: s.range.value,
      min: s.min,
      max: s.max,
      sd: s.sd.value,
      bowley: s.bowleySkewness.value,
      skewLabel: s.skewInterpretation,
    };
  }
  if (dataset.kind === 'grouped') {
    const s = groupedSummary(dataset.classes ?? [], spreadMode);
    if (!s) return null;
    return {
      name: dataset.name,
      exactness: 'estimated',
      count: s.totalFrequency,
      mean: s.mean.value,
      median: s.median.value,
      q1: s.q1.value,
      q3: s.q3.value,
      iqr: s.iqr.value,
      range: s.approxRange.value,
      min: s.minBoundary,
      max: s.maxBoundary,
      sd: s.sd.value,
      bowley: s.bowleySkewness.value,
      skewLabel: s.skewInterpretation,
    };
  }
  return null;
}

export function compareDistributions(
  a: ComparisonMetrics,
  b: ComparisonMetrics,
  decimals = 2,
): ComparisonStatement[] {
  const statements: ComparisonStatement[] = [];
  const tag = a.exactness === 'exact' && b.exactness === 'exact' ? 'exact' : 'estimated';

  // 1. Central tendency (median and mean)
  const medDiff = a.median - b.median;
  let medPart: string;
  if (Math.abs(medDiff) <= FLOAT_TOLERANCE) {
    medPart = `${a.name} and ${b.name} have the same median (${formatNumber(a.median, decimals)})`;
  } else if (medDiff > 0) {
    medPart = `${a.name} has the higher median (${formatNumber(a.median, decimals)} against ${formatNumber(b.median, decimals)}, difference ${formatNumber(medDiff, decimals)})`;
  } else {
    medPart = `${b.name} has the higher median (${formatNumber(b.median, decimals)} against ${formatNumber(a.median, decimals)}, difference ${formatNumber(-medDiff, decimals)})`;
  }

  const meanDiff = a.mean - b.mean;
  let meanPart: string;
  if (Math.abs(meanDiff) <= FLOAT_TOLERANCE) {
    meanPart = `and the same mean (${formatNumber(a.mean, decimals)})`;
  } else if (meanDiff > 0) {
    meanPart = `and ${a.name} has the higher mean (${formatNumber(a.mean, decimals)} against ${formatNumber(b.mean, decimals)}, difference ${formatNumber(meanDiff, decimals)})`;
  } else {
    meanPart = `and ${b.name} has the higher mean (${formatNumber(b.mean, decimals)} against ${formatNumber(a.mean, decimals)}, difference ${formatNumber(-meanDiff, decimals)})`;
  }

  statements.push({
    topic: 'central-tendency',
    text: `${medPart}, ${meanPart} (${tag}).`,
  });

  // 2. Spread (IQR, range, SD)
  const iqrDiff = a.iqr - b.iqr;
  const rangeDiff = a.range - b.range;
  const iqrStr =
    Math.abs(iqrDiff) <= FLOAT_TOLERANCE
      ? `both have the same IQR (${formatNumber(a.iqr, decimals)})`
      : iqrDiff > 0
        ? `${a.name} has the larger IQR (${formatNumber(a.iqr, decimals)} against ${formatNumber(b.iqr, decimals)})`
        : `${b.name} has the larger IQR (${formatNumber(b.iqr, decimals)} against ${formatNumber(a.iqr, decimals)})`;

  const rangeStr =
    Math.abs(rangeDiff) <= FLOAT_TOLERANCE
      ? `the same range (${formatNumber(a.range, decimals)})`
      : rangeDiff > 0
        ? `${a.name} has the larger range (${formatNumber(a.range, decimals)} against ${formatNumber(b.range, decimals)})`
        : `${b.name} has the larger range (${formatNumber(b.range, decimals)} against ${formatNumber(a.range, decimals)})`;

  let sdStr = 'standard deviation comparison unavailable';
  if (a.sd !== null && b.sd !== null) {
    const sdDiff = a.sd - b.sd;
    sdStr =
      Math.abs(sdDiff) <= FLOAT_TOLERANCE
        ? `the same standard deviation (${formatNumber(a.sd, decimals)})`
        : sdDiff > 0
          ? `${a.name} has the larger standard deviation (${formatNumber(a.sd, decimals)} against ${formatNumber(b.sd, decimals)})`
          : `${b.name} has the larger standard deviation (${formatNumber(b.sd, decimals)} against ${formatNumber(a.sd, decimals)})`;
  }

  statements.push({
    topic: 'spread',
    text: `${iqrStr}, ${rangeStr}, and ${sdStr} (${tag}).`,
  });

  // 3. Consistency (only claim "more consistent" if IQR and SD agree)
  if (a.sd !== null && b.sd !== null) {
    const aSmallerIQR = a.iqr < b.iqr - FLOAT_TOLERANCE;
    const bSmallerIQR = b.iqr < a.iqr - FLOAT_TOLERANCE;
    const aSmallerSD = a.sd < b.sd - FLOAT_TOLERANCE;
    const bSmallerSD = b.sd < a.sd - FLOAT_TOLERANCE;

    if (aSmallerIQR && aSmallerSD) {
      statements.push({
        topic: 'consistency',
        text: `${a.name} is more consistent because both IQR (${formatNumber(a.iqr, decimals)} vs ${formatNumber(b.iqr, decimals)}) and standard deviation (${formatNumber(a.sd, decimals)} vs ${formatNumber(b.sd, decimals)}) are smaller (${tag}).`,
      });
    } else if (bSmallerIQR && bSmallerSD) {
      statements.push({
        topic: 'consistency',
        text: `${b.name} is more consistent because both IQR (${formatNumber(b.iqr, decimals)} vs ${formatNumber(a.iqr, decimals)}) and standard deviation (${formatNumber(b.sd, decimals)} vs ${formatNumber(a.sd, decimals)}) are smaller (${tag}).`,
      });
    } else if (Math.abs(a.iqr - b.iqr) <= FLOAT_TOLERANCE && Math.abs(a.sd - b.sd) <= FLOAT_TOLERANCE) {
      statements.push({
        topic: 'consistency',
        text: `${a.name} and ${b.name} show the same consistency on both IQR and standard deviation (${tag}).`,
      });
    } else {
      statements.push({
        topic: 'consistency',
        text: `Consistency differs by measure: IQR is smaller for ${a.iqr < b.iqr ? a.name : b.name} (${formatNumber(Math.min(a.iqr, b.iqr), decimals)} vs ${formatNumber(Math.max(a.iqr, b.iqr), decimals)}), while standard deviation is smaller for ${a.sd < b.sd ? a.name : b.name} (${formatNumber(Math.min(a.sd, b.sd), decimals)} vs ${formatNumber(Math.max(a.sd, b.sd), decimals)}) (${tag}).`,
      });
    }
  }

  // 4. Shape (Bowley skewness)
  const bA = a.bowley === null ? 'not defined' : formatNumber(a.bowley, 4);
  const bB = b.bowley === null ? 'not defined' : formatNumber(b.bowley, 4);
  statements.push({
    topic: 'shape',
    text: `Bowley coefficient: ${a.name} = ${bA} (${a.skewLabel}); ${b.name} = ${bB} (${b.skewLabel}) (${tag}).`,
  });

  return statements;
}
