import { groupRawData } from '../engine/frequency';
import type { Dataset } from '../engine/types';

export interface SampleDatasetEntry {
  dataset: Dataset;
  suggestedGraph: string;
  suggestedActivity: string;
  questions: { prompt: string; answerHint: string }[];
}

const NOW = '2026-12-10T00:00:00.000Z';
const DISCLAIMER = 'Illustrative sample data, not a real survey.';

export const SAMPLE_DATASETS: SampleDatasetEntry[] = [
  {
    dataset: {
      id: 'sample-exam-scores',
      name: 'SS2 Mathematics Examination Scores',
      description: `${DISCLAIMER} Continuous grouped scores of 50 SS2 students in an Abuja secondary school.`,
      kind: 'grouped',
      variableName: 'Score',
      unit: '%',
      context: 'School',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      classes: [
        { id: 'es-1', lowerLimit: 20, upperLimit: 30, frequency: 3 },
        { id: 'es-2', lowerLimit: 30, upperLimit: 40, frequency: 7 },
        { id: 'es-3', lowerLimit: 40, upperLimit: 50, frequency: 12 },
        { id: 'es-4', lowerLimit: 50, upperLimit: 60, frequency: 15 },
        { id: 'es-5', lowerLimit: 60, upperLimit: 70, frequency: 9 },
        { id: 'es-6', lowerLimit: 70, upperLimit: 80, frequency: 4 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Less-than Ogive',
    suggestedActivity: 'Estimate the median score and find the pass mark exceeded by the top 25% of students.',
    questions: [
      { prompt: 'Which class interval contains the median candidate?', answerHint: '50th percentile is at position 25, inside 50–60.' },
      { prompt: 'Estimate the interquartile range (Q₃ − Q₁).', answerHint: 'Compute Q₁ at position 12.5 and Q₃ at position 37.5.' },
      { prompt: 'How many students scored below 50%?', answerHint: 'Read the less-than cumulative frequency at boundary 50.' },
    ],
  },
  {
    dataset: {
      id: 'sample-heights',
      name: "Students' Heights (JSS3)",
      description: `${DISCLAIMER} Realistic heights (cm) of 20 JSS3 learners in Benin City.`,
      kind: 'raw',
      variableName: 'Height',
      unit: 'cm',
      context: 'School',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      values: [145, 148, 151, 153, 155, 156, 158, 159, 160, 162, 163, 164, 165, 167, 168, 170, 172, 175, 178, 182],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Box Plot',
    suggestedActivity: 'Compare all four raw quartile methods and group the heights into 10 cm classes.',
    questions: [
      { prompt: 'What is the exact median height?', answerHint: 'Average of the 10th and 11th sorted heights.' },
      { prompt: 'Does the choice of quartile method change Q₁ here?', answerHint: 'Test halves-exclusive against position p(n+1).' },
      { prompt: 'What is the range of heights?', answerHint: 'Subtract 145 cm from 182 cm.' },
    ],
  },
  {
    dataset: {
      id: 'sample-weights',
      name: "Students' Weights (SS1)",
      description: `${DISCLAIMER} Body masses (kg) of 40 SS1 athletes during sports day screening.`,
      kind: 'grouped',
      variableName: 'Weight',
      unit: 'kg',
      context: 'Sport',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      classes: [
        { id: 'wt-1', lowerLimit: 40, upperLimit: 44, frequency: 4 },
        { id: 'wt-2', lowerLimit: 45, upperLimit: 49, frequency: 9 },
        { id: 'wt-3', lowerLimit: 50, upperLimit: 54, frequency: 14 },
        { id: 'wt-4', lowerLimit: 55, upperLimit: 59, frequency: 8 },
        { id: 'wt-5', lowerLimit: 60, upperLimit: 64, frequency: 5 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Histogram',
    suggestedActivity: 'Notice the integer gap g = 1 between 44 and 45, widening boundaries by ±0.5 kg.',
    questions: [
      { prompt: 'What are the true class boundaries of 50–54 kg?', answerHint: '49.5 kg to 54.5 kg.' },
      { prompt: 'Estimate the mean weight using class midpoints.', answerHint: 'Use Σfx / 40.' },
      { prompt: 'Which class is the modal class?', answerHint: 'The class with frequency 14.' },
    ],
  },
  {
    dataset: {
      id: 'sample-ages',
      name: 'Ages of Visitors at a Health Outreach',
      description: `${DISCLAIMER} Ages (years) of 48 adults at a primary healthcare centre in Oyo.`,
      kind: 'grouped',
      variableName: 'Age',
      unit: 'years',
      context: 'Health',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      classes: [
        { id: 'ag-1', lowerLimit: 18, upperLimit: 28, frequency: 14 },
        { id: 'ag-2', lowerLimit: 28, upperLimit: 38, frequency: 16 },
        { id: 'ag-3', lowerLimit: 38, upperLimit: 48, frequency: 10 },
        { id: 'ag-4', lowerLimit: 48, upperLimit: 68, frequency: 8 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Histogram',
    suggestedActivity: 'Notice the final class has width 20 instead of 10, requiring frequency density.',
    questions: [
      { prompt: 'Why must this histogram plot frequency density rather than frequency?', answerHint: '48–68 has width 20 while earlier classes have width 10.' },
      { prompt: 'Calculate the frequency density of the 48–68 class.', answerHint: '8 ÷ 20 = 0.4 per year.' },
      { prompt: 'Estimate the median age.', answerHint: 'Position 24 lies in 28–38.' },
    ],
  },
  {
    dataset: {
      id: 'sample-rainfall',
      name: 'Monthly Rainfall in Ibadan',
      description: `${DISCLAIMER} Average monthly rainfall (mm) from January to December.`,
      kind: 'categorical',
      variableName: 'Month',
      unit: 'mm',
      context: 'Weather',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      categories: [
        { label: 'Jan', frequency: 10 },
        { label: 'Feb', frequency: 25 },
        { label: 'Mar', frequency: 85 },
        { label: 'Apr', frequency: 130 },
        { label: 'May', frequency: 165 },
        { label: 'Jun', frequency: 195 },
        { label: 'Jul', frequency: 175 },
        { label: 'Aug', frequency: 135 },
        { label: 'Sep', frequency: 190 },
        { label: 'Oct', frequency: 155 },
        { label: 'Nov', frequency: 45 },
        { label: 'Dec', frequency: 15 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Line Graph',
    suggestedActivity: 'Compare Bar Chart and Line Graph views because months form a natural time order.',
    questions: [
      { prompt: 'Why is a line graph suitable for months, unlike favourite subjects?', answerHint: 'Months follow a fixed chronological sequence.' },
      { prompt: 'Identify the two peak rainfall months.', answerHint: 'June (195 mm) and September (190 mm).' },
      { prompt: 'What percentage of annual rainfall fell in June?', answerHint: 'Divide 195 by total annual rainfall and multiply by 100.' },
    ],
  },
  {
    dataset: {
      id: 'sample-temperatures',
      name: 'Daily Afternoon Temperatures in Kano',
      description: `${DISCLAIMER} Noon temperatures (°C) recorded across 10 consecutive days.`,
      kind: 'paired',
      variableName: 'Day vs Temperature',
      unit: '°C',
      context: 'Weather',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      pairs: [
        { x: 1, y: 34 },
        { x: 2, y: 35 },
        { x: 3, y: 33 },
        { x: 4, y: 36 },
        { x: 5, y: 37 },
        { x: 6, y: 38 },
        { x: 7, y: 36 },
        { x: 8, y: 35 },
        { x: 9, y: 34 },
        { x: 10, y: 36 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Line Graph',
    suggestedActivity: 'Switch between Line Graph and Scatter Graph and test non-zero y-axis scale effects.',
    questions: [
      { prompt: 'On which day was the highest temperature recorded?', answerHint: 'Day 6 reached 38 °C.' },
      { prompt: 'Describe the trend from Day 3 to Day 6.', answerHint: 'Steady rise from 33 °C to 38 °C.' },
      { prompt: 'Why are histograms blocked for this dataset?', answerHint: 'This is paired (x, y) data, not grouped frequencies.' },
    ],
  },
  {
    dataset: {
      id: 'sample-expenditure',
      name: 'Weekly Household Expenditure (Lagos)',
      description: `${DISCLAIMER} Weekly spending breakdown (₦ thousands) for a family budget.`,
      kind: 'categorical',
      variableName: 'Budget Item',
      unit: '₦000',
      context: 'Markets',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      categories: [
        { label: 'Food', frequency: 42 },
        { label: 'Transport', frequency: 18 },
        { label: 'Electricity & Fuel', frequency: 15 },
        { label: 'Mobile Data', frequency: 7 },
        { label: 'School & Other', frequency: 18 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Pie Chart',
    suggestedActivity: 'Calculate the sector angle for each category and check that angles sum to 360°.',
    questions: [
      { prompt: 'What angle represents Food in a pie chart?', answerHint: '(42 / 100) × 360° = 151.2°.' },
      { prompt: 'Which two categories together represent 36% of expenditure?', answerHint: 'Transport (18%) and School & Other (18%).' },
      { prompt: 'Why is an ogive disabled for this dataset?', answerHint: 'Categories have no cumulative numerical order.' },
    ],
  },
  {
    dataset: {
      id: 'sample-books-read',
      name: 'Books Read by Students in a Term',
      description: `${DISCLAIMER} Discrete count of novels completed by 36 JSS2 students.`,
      kind: 'discrete',
      variableName: 'Books read',
      unit: 'books',
      context: 'School',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      valueFrequencies: [
        { value: 0, frequency: 3 },
        { value: 1, frequency: 7 },
        { value: 2, frequency: 11 },
        { value: 3, frequency: 8 },
        { value: 4, frequency: 5 },
        { value: 5, frequency: 2 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Bar Chart',
    suggestedActivity: 'View the cumulative step graph in Cumulative Frequency Explorer and see why an ogive is not used.',
    questions: [
      { prompt: 'What is the modal number of books read?', answerHint: '2 books (frequency 11).' },
      { prompt: 'How many students read at least 3 books?', answerHint: '8 + 5 + 2 = 15 students.' },
      { prompt: 'Why is a bar chart preferred over a histogram here?', answerHint: 'Number of books is discrete whole counts.' },
    ],
  },
  {
    dataset: {
      id: 'sample-test-time',
      name: 'Time Taken to Complete an Arithmetic Test',
      description: `${DISCLAIMER} Completion times (minutes) of 16 students in Port Harcourt.`,
      kind: 'raw',
      variableName: 'Time',
      unit: 'min',
      context: 'School',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      values: [14, 16, 17, 18, 19, 19, 21, 22, 24, 25, 27, 28, 30, 32, 35, 39],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Box Plot',
    suggestedActivity: 'Inspect exact quartiles and try grouping the 16 times into 5-minute intervals.',
    questions: [
      { prompt: 'What is the median completion time?', answerHint: 'Average of 8th (22) and 9th (24) = 23 min.' },
      { prompt: 'What is the mode of this dataset?', answerHint: '19 minutes occurs twice.' },
      { prompt: 'Find the interquartile range using halves-exclusive.', answerHint: 'Q₁ = 18.5, Q₃ = 29, IQR = 10.5.' },
    ],
  },
  {
    dataset: {
      id: 'sample-shop-sales',
      name: 'Monthly Provisions Shop Sales (Enugu)',
      description: `${DISCLAIMER} Grouped daily turnover (₦ thousands) over 60 trading days.`,
      kind: 'grouped',
      variableName: 'Daily sales',
      unit: '₦000',
      context: 'Markets',
      origin: 'sample',
      boundaryRule: 'lower-inclusive',
      classes: [
        { id: 'ss-1', lowerLimit: 10, upperLimit: 20, frequency: 6 },
        { id: 'ss-2', lowerLimit: 20, upperLimit: 30, frequency: 14 },
        { id: 'ss-3', lowerLimit: 30, upperLimit: 40, frequency: 20 },
        { id: 'ss-4', lowerLimit: 40, upperLimit: 50, frequency: 12 },
        { id: 'ss-5', lowerLimit: 50, upperLimit: 60, frequency: 8 },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    suggestedGraph: 'Combined Ogives',
    suggestedActivity: 'Find the median daily turnover from the intersection of less-than and more-than ogives.',
    questions: [
      { prompt: 'Estimate the mean daily sales in naira.', answerHint: 'Mean in ₦000 × 1000.' },
      { prompt: 'On how many days were sales at least ₦30,000?', answerHint: 'More-than CF at lower boundary 30.' },
      { prompt: 'Estimate the 90th percentile of daily sales.', answerHint: 'Position 54 falls inside 50–60.' },
    ],
  },
];

export type DistributionShape = 'uniform' | 'symmetrical' | 'right-skewed' | 'left-skewed';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RandomDatasetParams {
  seed: number;
  count: number;
  min: number;
  max: number;
  classWidth: number;
  distribution: DistributionShape;
  outputKind: 'raw' | 'grouped';
  name?: string;
}

export function generateRandomDataset(params: RandomDatasetParams): Dataset {
  const rand = seededRng(params.seed);
  const count = Math.max(5, Math.min(5000, Math.round(params.count)));
  const min = Math.min(params.min, params.max);
  const max = Math.max(params.min, params.max);
  const span = Math.max(1, max - min);

  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    let u = rand();
    if (params.distribution === 'symmetrical') {
      u = (rand() + rand() + rand()) / 3;
    } else if (params.distribution === 'right-skewed') {
      u = Math.pow(rand(), 2);
    } else if (params.distribution === 'left-skewed') {
      u = 1 - Math.pow(rand(), 2);
    }
    const val = Math.round((min + u * span) * 10) / 10;
    values.push(Math.max(min, Math.min(max, val)));
  }

  const now = new Date().toISOString();
  const baseName = params.name || `Simulated dataset (${params.distribution}, seed ${params.seed})`;

  if (params.outputKind === 'raw') {
    return {
      id: `gen-${params.seed}-${Date.now()}`,
      name: baseName,
      description: `Simulated dataset (seed ${params.seed}, ${params.distribution}, n = ${count}).`,
      kind: 'raw',
      variableName: 'Value',
      origin: 'generated',
      boundaryRule: 'lower-inclusive',
      values,
      createdAt: now,
      updatedAt: now,
    };
  }

  const w = Math.max(1, params.classWidth);
  const numClasses = Math.max(2, Math.ceil(span / w));
  const grouped = groupRawData(values, min, w, numClasses, 'lower-inclusive');
  // Ensure top boundary values go in the final class cleanly
  const classes = grouped.classes.map((c, idx) =>
    idx === grouped.classes.length - 1 ? { ...c, frequency: c.frequency + grouped.excludedCount } : c,
  );

  return {
    id: `gen-${params.seed}-${Date.now()}`,
    name: baseName,
    description: `Simulated dataset (seed ${params.seed}, ${params.distribution}, N = ${count}).`,
    kind: 'grouped',
    variableName: 'Value',
    origin: 'generated',
    boundaryRule: 'lower-inclusive',
    classes,
    createdAt: now,
    updatedAt: now,
  };
}
