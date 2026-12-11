import { groupedPercentile } from '../engine/cumulative';
import { FIXTURE_G1, FIXTURE_R1 } from '../engine/fixtures';
import { formatNumber } from '../engine/format';
import { buildFrequencyTable } from '../engine/frequency';
import { pieSectors } from '../engine/graphModels';
import { groupedSummary } from '../engine/groupedStats';
import { rawSummary } from '../engine/rawStats';

export interface FormulaEntry {
  id: string;
  title: string;
  category: 'Averages' | 'Spread' | 'Grouped & Ogive' | 'Tables & Graphs';
  latex: string;
  symbols: string;
  explanation: string;
  toolRoute: string;
  toolLabel: string;
  computeExample: () => { label: string; substitution: string; result: string; numericValue: number };
}

export const FORMULA_ENTRIES: FormulaEntry[] = [
  {
    id: 'raw-mean',
    title: 'Mean (Raw Data)',
    category: 'Averages',
    latex: '\\bar{x} = \\frac{\\sum x}{n}',
    symbols: 'x = observation, n = total number of observations',
    explanation: 'Add every observation together and divide by how many observations there are.',
    toolRoute: '/calculate/raw-calculator',
    toolLabel: 'Raw Data Calculator',
    computeExample: () => {
      const s = rawSummary(FIXTURE_R1.values!, 'halves-exclusive', 'population')!;
      return {
        label: 'Fixture R1 (n = 10)',
        substitution: `${s.sum.value} / ${s.count}`,
        result: formatNumber(s.mean.value, 2),
        numericValue: s.mean.value,
      };
    },
  },
  {
    id: 'raw-median',
    title: 'Median (Raw Data)',
    category: 'Averages',
    latex: '\\text{pos} = \\frac{n + 1}{2}',
    symbols: 'n = count of sorted observations',
    explanation: 'Sort values first. For odd n take the middle value; for even n average the two middle values.',
    toolRoute: '/calculate/raw-calculator',
    toolLabel: 'Raw Data Calculator',
    computeExample: () => {
      const s = rawSummary(FIXTURE_R1.values!, 'halves-exclusive', 'population')!;
      return {
        label: 'Fixture R1 (n = 10)',
        substitution: '(22 + 25) / 2',
        result: formatNumber(s.median.value, 2),
        numericValue: s.median.value,
      };
    },
  },
  {
    id: 'raw-quartiles',
    title: 'Quartiles & IQR (Raw Data)',
    category: 'Spread',
    latex: '\\text{IQR} = Q_3 - Q_1',
    symbols: 'Q₁ = lower quartile (25%), Q₃ = upper quartile (75%)',
    explanation: 'Measures the spread of the middle 50% of values; unaffected by extreme outliers.',
    toolRoute: '/compare/box-plot-explorer',
    toolLabel: 'Box Plot Explorer',
    computeExample: () => {
      const s = rawSummary(FIXTURE_R1.values!, 'halves-exclusive', 'population')!;
      return {
        label: 'Fixture R1 (halves-exclusive)',
        substitution: `${s.q3.value} − ${s.q1.value}`,
        result: formatNumber(s.iqr.value, 2),
        numericValue: s.iqr.value,
      };
    },
  },
  {
    id: 'grouped-mean',
    title: 'Grouped Mean',
    category: 'Grouped & Ogive',
    latex: '\\bar{x} = \\frac{\\sum fx}{\\sum f}',
    symbols: 'f = class frequency, x = class midpoint = (L + U)/2',
    explanation: 'Assumes values in each class centre around its midpoint to estimate the mean.',
    toolRoute: '/calculate/grouped-calculator',
    toolLabel: 'Grouped Data Calculator',
    computeExample: () => {
      const g = groupedSummary(FIXTURE_G1.classes!, 'population')!;
      return {
        label: 'Fixture G1 (N = 40)',
        substitution: '1180 / 40',
        result: formatNumber(g.mean.value, 2),
        numericValue: g.mean.value,
      };
    },
  },
  {
    id: 'grouped-median',
    title: 'Grouped Median (Ogive Interpolation)',
    category: 'Grouped & Ogive',
    latex: 'M = L + \\left(\\frac{\\frac{N}{2} - CF_{\\text{before}}}{f}\\right) \\times h',
    symbols: 'L = lower boundary of median class, N = Σf, CF_before = cumulative frequency before median class, f = frequency of median class, h = class width',
    explanation: 'Matches reading x at y = N/2 on a straight-line less-than ogive.',
    toolRoute: '/explore/reading-ogives',
    toolLabel: 'Reading Ogives',
    computeExample: () => {
      const g = groupedSummary(FIXTURE_G1.classes!, 'population')!;
      return {
        label: 'Fixture G1 (N = 40)',
        substitution: '30 + ((20 − 18) / 12) × 10',
        result: formatNumber(g.median.value, 2),
        numericValue: g.median.value,
      };
    },
  },
  {
    id: 'grouped-percentile',
    title: 'Grouped Quartiles & Percentiles',
    category: 'Grouped & Ogive',
    latex: 'P_p = L + \\left(\\frac{\\frac{pN}{100} - CF_{\\text{before}}}{f}\\right) \\times h',
    symbols: 'p = percentile (25 for Q₁, 50 for median, 75 for Q₃)',
    explanation: 'Select the first class whose cumulative frequency reaches or exceeds pN/100.',
    toolRoute: '/explore/reading-ogives',
    toolLabel: 'Reading Ogives',
    computeExample: () => {
      const p90 = groupedPercentile(FIXTURE_G1.classes!, 90);
      return {
        label: 'Fixture G1 (90th percentile)',
        substitution: '40 + ((36 − 30) / 10) × 10',
        result: formatNumber(p90.value, 2),
        numericValue: p90.value,
      };
    },
  },
  {
    id: 'grouped-mode',
    title: 'Grouped Mode',
    category: 'Grouped & Ogive',
    latex: '\\text{Mode} = L + \\left(\\frac{f_1 - f_0}{(f_1 - f_0) + (f_1 - f_2)}\\right) \\times h',
    symbols: 'f₁ = modal class frequency, f₀ = previous class frequency, f₂ = next class frequency',
    explanation: 'Shifts the mode from the midpoint towards whichever adjacent class has more observations.',
    toolRoute: '/calculate/grouped-calculator',
    toolLabel: 'Grouped Data Calculator',
    computeExample: () => {
      const g = groupedSummary(FIXTURE_G1.classes!, 'population')!;
      const val = typeof g.mode.value === 'number' ? g.mode.value : 0;
      return {
        label: 'Fixture G1 (modal class 30–40)',
        substitution: '30 + ((12 − 8) / ((12 − 8) + (12 − 10))) × 10',
        result: formatNumber(val, 2),
        numericValue: val,
      };
    },
  },
  {
    id: 'frequency-density',
    title: 'Frequency Density',
    category: 'Tables & Graphs',
    latex: '\\text{Density} = \\frac{f}{h}',
    symbols: 'f = class frequency, h = class width',
    explanation: 'Required as histogram bar height whenever class widths are unequal so area stays proportional to f.',
    toolRoute: '/explore/graph-lab',
    toolLabel: 'Graph Construction Lab',
    computeExample: () => {
      const tbl = buildFrequencyTable(FIXTURE_G1.classes!).value;
      const d3 = tbl.rows[3].frequencyDensity;
      return {
        label: 'Fixture G1 row 4 (f = 12, h = 10)',
        substitution: '12 / 10',
        result: formatNumber(d3, 2),
        numericValue: d3,
      };
    },
  },
  {
    id: 'percentage-frequency',
    title: 'Percentage Frequency',
    category: 'Tables & Graphs',
    latex: '\\% f = \\frac{f}{N} \\times 100',
    symbols: 'f = class frequency, N = total frequency',
    explanation: 'Expresses each category or class as a percentage of the whole dataset.',
    toolRoute: '/explore/cumulative-explorer',
    toolLabel: 'Cumulative Frequency Explorer',
    computeExample: () => {
      const tbl = buildFrequencyTable(FIXTURE_G1.classes!).value;
      const pct = tbl.rows[3].percentage;
      return {
        label: 'Fixture G1 row 4 (f = 12, N = 40)',
        substitution: '(12 / 40) × 100',
        result: `${formatNumber(pct, 1)}%`,
        numericValue: pct,
      };
    },
  },
  {
    id: 'pie-angle',
    title: 'Pie Sector Angle',
    category: 'Tables & Graphs',
    latex: '\\theta = \\frac{f}{N} \\times 360^\\circ',
    symbols: 'f = frequency of slice, N = total frequency',
    explanation: 'Converts frequency share into degrees of a 360° circle.',
    toolRoute: '/explore/graph-lab',
    toolLabel: 'Graph Construction Lab',
    computeExample: () => {
      const pie = pieSectors(FIXTURE_G1.classes!.map((c) => ({ label: `${c.lowerLimit}–${c.upperLimit}`, frequency: c.frequency }))).value;
      const ang = pie.sectors[3].angle;
      return {
        label: 'Fixture G1 row 4 (f = 12, N = 40)',
        substitution: '(12 / 40) × 360°',
        result: `${formatNumber(ang, 1)}°`,
        numericValue: ang,
      };
    },
  },
  {
    id: 'variance-sd',
    title: 'Variance & Standard Deviation (Population)',
    category: 'Spread',
    latex: '\\sigma^2 = \\frac{\\sum f(x - \\bar{x})^2}{\\sum f},\\quad \\sigma = \\sqrt{\\sigma^2}',
    symbols: 'x = value or midpoint, x̄ = mean, f = frequency',
    explanation: 'Uses two-pass deviations from the mean to measure spread accurately without rounding drift.',
    toolRoute: '/calculate/grouped-calculator',
    toolLabel: 'Grouped Data Calculator',
    computeExample: () => {
      const g = groupedSummary(FIXTURE_G1.classes!, 'population')!;
      return {
        label: 'Fixture G1 (population SD)',
        substitution: '√164.75',
        result: formatNumber(g.sd.value, 4),
        numericValue: g.sd.value ?? 0,
      };
    },
  },
];
