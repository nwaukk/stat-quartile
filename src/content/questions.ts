import { groupedPercentile, ogivePoints } from '../engine/cumulative';
import { FIXTURE_C1, FIXTURE_R1 } from '../engine/fixtures';
import { FLOAT_TOLERANCE, formatNumber } from '../engine/format';
import { buildFrequencyTable, groupRawData } from '../engine/frequency';
import { groupedSummary } from '../engine/groupedStats';
import { rawSummary } from '../engine/rawStats';
import { assessScale } from '../engine/scaleAssess';
import type { ClassRow, Dataset, Traced } from '../engine/types';

export type QuestionTier = '🟢 Foundation' | '🔵 Standard' | '🟡 WAEC level' | '🟣 Challenge';

export type PartKind = 'mcq' | 'numeric' | 'graph-reading' | 'multi-select' | 'written';

export interface QuestionPart {
  id: string;
  kind: PartKind;
  prompt: string;
  marks: number;
  methodMarks?: number;
  answerMarks?: number;
  options?: string[];
  correctIndices?: number[]; // for mcq (1 item) or multi-select
  wrongOptionFeedback?: Record<number, string>;
  expectedNumeric?: number;
  minorDivision?: number; // for graph-reading tolerance
  modelAnswer?: string;
  markingPoints?: string[];
  hints: string[];
  trace?: Traced<unknown>;
}

export interface PracticeQuestion {
  id: string;
  topic: string;
  tier: QuestionTier;
  context: string;
  title: string;
  scenario: string;
  dataset: Dataset;
  secondaryDataset?: Dataset;
  suggestedToolRoute: string;
  parts: QuestionPart[];
  seed?: number;
}

export function markQuestionPart(
  part: QuestionPart,
  response: { selectedIndices?: number[]; numericText?: string; selfScore?: number },
): {
  earnedMarks: number;
  correct: boolean;
  blank: boolean;
  feedback: string;
} {
  if (part.kind === 'mcq' || part.kind === 'multi-select') {
    const sel = [...(response.selectedIndices ?? [])].sort((a, b) => a - b);
    const exp = [...(part.correctIndices ?? [])].sort((a, b) => a - b);
    if (sel.length === 0) {
      return {
        earnedMarks: 0,
        correct: false,
        blank: true,
        feedback: 'No option selected yet. Read the scenario carefully or open Hint 1 for a starting step.',
      };
    }
    const exact = sel.length === exp.length && sel.every((v, i) => v === exp[i]);
    if (exact) {
      return {
        earnedMarks: part.marks,
        correct: true,
        blank: false,
        feedback: 'Well reasoned — your choice matches the statistical evidence in this scenario.',
      };
    }
    const specificWrong = sel
      .map((i) => part.wrongOptionFeedback?.[i])
      .filter(Boolean)
      .join(' ');
    return {
      earnedMarks: 0,
      correct: false,
      blank: false,
      feedback: specificWrong || 'Good effort, though that choice reflects a common trap. Check the formula trace and try again.',
    };
  }

  if (part.kind === 'numeric' || part.kind === 'graph-reading') {
    const raw = (response.numericText ?? '').trim();
    if (!raw) {
      return {
        earnedMarks: 0,
        correct: false,
        blank: true,
        feedback: 'No number entered yet. Compute the value step by step or check a hint.',
      };
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || part.expectedNumeric === undefined) {
      return {
        earnedMarks: 0,
        correct: false,
        blank: false,
        feedback: `'${raw}' is not a valid finite number. Enter digits only without units.`,
      };
    }
    const tol =
      part.kind === 'graph-reading'
        ? Math.max(part.minorDivision ?? 0.5, 0.01)
        : Math.max(Math.abs(part.expectedNumeric) * 0.005, 0.01);

    const diff = Math.abs(num - part.expectedNumeric);
    if (diff <= tol + FLOAT_TOLERANCE) {
      return {
        earnedMarks: part.marks,
        correct: true,
        blank: false,
        feedback:
          diff < 1e-6
            ? `Exact match (${formatNumber(part.expectedNumeric, 2)}). Strong method and accuracy.`
            : `Accepted within tolerance (±${formatNumber(tol, 3)}). Exact engine value is ${formatNumber(part.expectedNumeric, 2)}.`,
      };
    }
    return {
      earnedMarks: 0,
      correct: false,
      blank: false,
      feedback: `Your answer ${formatNumber(num, 2)} is outside the allowed tolerance (±${formatNumber(tol, 3)}). Check your substitution and rounding, then compare with the worked trace.`,
    };
  }

  // written (self-marked)
  const pts = Math.max(0, Math.min(part.marks, response.selfScore ?? 0));
  return {
    earnedMarks: pts,
    correct: pts >= part.marks,
    blank: false,
    feedback: `Self-marked ${pts}/${part.marks}. Compare your reasoning against all marking points listed below.`,
  };
}

const NOW = '2026-12-10T00:00:00.000Z';

function buildPresetQuestions(): PracticeQuestion[] {
  // Q1: Clinic waiting times (raw -> frequency table)
  const q1Raw = [4, 7, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20, 21, 22, 24, 25, 27, 29, 31, 34];
  const q1Grouped = groupRawData(q1Raw, 0, 10, 4, 'lower-inclusive').classes;
  const q1Tbl = buildFrequencyTable(q1Grouped);
  const q1Ds: Dataset = {
    id: 'pq-ds-1',
    name: 'Clinic Waiting Times',
    description: 'Waiting times (min) of 20 outpatients at a clinic.',
    kind: 'raw',
    variableName: 'Waiting time',
    unit: 'min',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    values: q1Raw,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q2: Mobile data use (less-than CF)
  const q2Classes: ClassRow[] = [
    { id: 'q2-1', lowerLimit: 0, upperLimit: 5, frequency: 6 },
    { id: 'q2-2', lowerLimit: 5, upperLimit: 10, frequency: 14 },
    { id: 'q2-3', lowerLimit: 10, upperLimit: 15, frequency: 12 },
    { id: 'q2-4', lowerLimit: 15, upperLimit: 20, frequency: 8 },
  ];
  const q2Tbl = buildFrequencyTable(q2Classes);
  const q2Ds: Dataset = {
    id: 'pq-ds-2',
    name: 'Students Mobile Data Use',
    description: 'Weekly mobile data (GB) used by 40 university applicants.',
    kind: 'grouped',
    variableName: 'Data',
    unit: 'GB',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q2Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q3: Tomatoes at a market (ogive construction)
  const q3Classes: ClassRow[] = [
    { id: 'q3-1', lowerLimit: 10, upperLimit: 19, frequency: 5 },
    { id: 'q3-2', lowerLimit: 20, upperLimit: 29, frequency: 11 },
    { id: 'q3-3', lowerLimit: 30, upperLimit: 39, frequency: 16 },
    { id: 'q3-4', lowerLimit: 40, upperLimit: 49, frequency: 8 },
  ];
  const q3Og = ogivePoints(q3Classes, 'less-than');
  const q3Ds: Dataset = {
    id: 'pq-ds-3',
    name: 'Tomato Baskets at Mile 12 Market',
    description: 'Mass (kg) of 40 baskets of tomatoes.',
    kind: 'grouped',
    variableName: 'Mass',
    unit: 'kg',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q3Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q4: Dispatch rider delivery times (more-than CF)
  const q4Classes: ClassRow[] = [
    { id: 'q4-1', lowerLimit: 10, upperLimit: 20, frequency: 8 },
    { id: 'q4-2', lowerLimit: 20, upperLimit: 30, frequency: 15 },
    { id: 'q4-3', lowerLimit: 30, upperLimit: 40, frequency: 11 },
    { id: 'q4-4', lowerLimit: 40, upperLimit: 50, frequency: 6 },
  ];
  const q4Tbl = buildFrequencyTable(q4Classes);
  const q4Ds: Dataset = {
    id: 'pq-ds-4',
    name: 'Dispatch Rider Delivery Times',
    description: 'Delivery duration (min) for 40 parcels across Ibadan.',
    kind: 'grouped',
    variableName: 'Delivery time',
    unit: 'min',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q4Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q5: Distance to school (scale selection)
  const q5Scale = assessScale(0, 14, 0, 2, 10);
  const q5Ds: Dataset = {
    id: 'pq-ds-5',
    name: 'Distance to School',
    description: 'Home-to-school distances (km) from 0 to 14 km.',
    kind: 'grouped',
    variableName: 'Distance',
    unit: 'km',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: [
      { id: 'q5-1', lowerLimit: 0, upperLimit: 4, frequency: 12 },
      { id: 'q5-2', lowerLimit: 4, upperLimit: 8, frequency: 18 },
      { id: 'q5-3', lowerLimit: 8, upperLimit: 12, frequency: 7 },
      { id: 'q5-4', lowerLimit: 12, upperLimit: 14, frequency: 3 },
    ],
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q6: Mock examination (median from ogive)
  const q6Classes: ClassRow[] = [
    { id: 'q6-1', lowerLimit: 20, upperLimit: 30, frequency: 4 },
    { id: 'q6-2', lowerLimit: 30, upperLimit: 40, frequency: 8 },
    { id: 'q6-3', lowerLimit: 40, upperLimit: 50, frequency: 14 },
    { id: 'q6-4', lowerLimit: 50, upperLimit: 60, frequency: 10 },
    { id: 'q6-5', lowerLimit: 60, upperLimit: 70, frequency: 4 },
  ];
  const q6Med = groupedPercentile(q6Classes, 50);
  const q6Ds: Dataset = {
    id: 'pq-ds-6',
    name: 'Mock Mathematics Examination',
    description: 'Scores of 40 SS3 candidates in a mock paper.',
    kind: 'grouped',
    variableName: 'Score',
    unit: '%',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q6Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q7: Seedling heights on a farm (quartiles and IQR)
  const q7Classes: ClassRow[] = [
    { id: 'q7-1', lowerLimit: 5, upperLimit: 10, frequency: 6 },
    { id: 'q7-2', lowerLimit: 10, upperLimit: 15, frequency: 12 },
    { id: 'q7-3', lowerLimit: 15, upperLimit: 20, frequency: 16 },
    { id: 'q7-4', lowerLimit: 20, upperLimit: 25, frequency: 10 },
    { id: 'q7-5', lowerLimit: 25, upperLimit: 30, frequency: 4 },
  ];
  const q7Sum = groupedSummary(q7Classes, 'population')!;
  const q7Ds: Dataset = {
    id: 'pq-ds-7',
    name: 'Seedling Heights on an Experimental Farm',
    description: 'Heights (cm) of 48 cocoa seedlings after 6 weeks.',
    kind: 'grouped',
    variableName: 'Height',
    unit: 'cm',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q7Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q8: Customers per day at a food stall (n = 12 raw)
  const q8Raw = [18, 20, 22, 24, 24, 26, 28, 30, 31, 33, 36, 40];
  const q8Sum = rawSummary(q8Raw, 'halves-exclusive', 'population')!;
  const q8Ds: Dataset = {
    id: 'pq-ds-8',
    name: 'Food Stall Daily Customers',
    description: 'Number of lunch customers served over 12 days.',
    kind: 'raw',
    variableName: 'Customers',
    unit: 'people',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    values: q8Raw,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q9: Daily sales of a provisions shop (naira, grouped stats)
  const q9Classes: ClassRow[] = [
    { id: 'q9-1', lowerLimit: 10, upperLimit: 20, frequency: 5 },
    { id: 'q9-2', lowerLimit: 20, upperLimit: 30, frequency: 10 },
    { id: 'q9-3', lowerLimit: 30, upperLimit: 40, frequency: 15 },
    { id: 'q9-4', lowerLimit: 40, upperLimit: 50, frequency: 7 },
    { id: 'q9-5', lowerLimit: 50, upperLimit: 60, frequency: 3 },
  ];
  const q9Sum = groupedSummary(q9Classes, 'population')!;
  const q9Ds: Dataset = {
    id: 'pq-ds-9',
    name: 'Provisions Shop Daily Sales',
    description: 'Daily sales in ₦ thousands across 40 days.',
    kind: 'grouped',
    variableName: 'Sales',
    unit: '₦000',
    origin: 'sample',
    boundaryRule: 'lower-inclusive',
    classes: q9Classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Q10: Comparing two bus routes (R1 vs C1)
  const q10SumA = rawSummary(FIXTURE_R1.values!, 'halves-exclusive', 'population')!;
  const q10SumB = rawSummary(FIXTURE_C1.values!, 'halves-exclusive', 'population')!;

  return [
    {
      id: 'pq-1',
      topic: 'Raw data to frequency table',
      tier: '🟢 Foundation',
      context: 'Health Clinic',
      title: 'Q1. Clinic Waiting Times',
      scenario: `A nurse records waiting times (minutes) for 20 patients: ${q1Raw.join(', ')}. Group them using 0–10, 10–20, 20–30, 30–40 under the lower-inclusive rule [a, b).`,
      dataset: q1Ds,
      suggestedToolRoute: '/calculate/raw-calculator',
      parts: [
        {
          id: 'pq-1-a',
          kind: 'numeric',
          prompt: 'How many patients fall into the 10–20 minute interval?',
          marks: 2,
          expectedNumeric: q1Tbl.value.rows[1].frequency,
          hints: ['List values >= 10 and strictly < 20.', 'Check where 10 and 20 each belong under [a, b).', 'Count carefully: 10, 11, 12, 14, 15, 16, 17, 18.'],
          trace: q1Tbl,
        },
        {
          id: 'pq-1-b',
          kind: 'mcq',
          prompt: 'Why is the value 20 placed in 20–30 rather than 10–20?',
          marks: 2,
          options: [
            'Under lower-inclusive [a, b), a boundary value enters the class whose lower limit equals that value.',
            'Because 20–30 needs extra values to stay balanced.',
            'Because 20 is the mode.',
            'It is arbitrary and changes nothing.',
          ],
          correctIndices: [0],
          wrongOptionFeedback: {
            1: 'Boundary placement follows a fixed mathematical rule, not balancing counts.',
            2: '20 occurs once; boundary rules apply regardless of frequency.',
          },
          hints: ['Recall [10, 20) vs [20, 30).', 'Square bracket [ means included.', '20 belongs to [20, 30).'],
        },
        {
          id: 'pq-1-c',
          kind: 'numeric',
          prompt: 'What percentage of patients waited 20–30 minutes?',
          marks: 2,
          expectedNumeric: q1Tbl.value.rows[2].percentage,
          hints: ['Find frequency of 20–30.', 'Divide by N = 20.', 'Multiply by 100.'],
        },
        {
          id: 'pq-1-d',
          kind: 'written',
          prompt: 'Explain why grouping these 20 times helps the clinic manager spot bottlenecks better than reading the raw list.',
          marks: 2,
          modelAnswer: 'Grouping shows the concentration of waits in each 10-minute band (such as 8 patients in 10–20 and 6 in 20–30), making peaks and long-wait outliers immediate.',
          markingPoints: ['Mentions spotting concentration/peaks across bands', 'Mentions summarising 20 numbers clearly'],
          hints: ['Think about comparing band totals.', 'Notice how quickly you see the busiest waiting band.', 'Include both summary clarity and spotting delays.'],
        },
      ],
    },
    {
      id: 'pq-2',
      topic: 'Less-than cumulative frequency',
      tier: '🟢 Foundation',
      context: 'Mobile Data',
      title: 'Q2. Weekly Mobile Data Consumption',
      scenario: 'Forty students report weekly mobile data usage (GB): 0–5 (f=6), 5–10 (f=14), 10–15 (f=12), 15–20 (f=8).',
      dataset: q2Ds,
      suggestedToolRoute: '/explore/cumulative-explorer',
      parts: [
        {
          id: 'pq-2-a',
          kind: 'numeric',
          prompt: 'Calculate the less-than cumulative frequency at upper boundary 15 GB.',
          marks: 2,
          expectedNumeric: q2Tbl.value.rows[2].lessThanCF,
          hints: ['Add frequencies from the first class up to 10–15.', '6 + 14 + 12.', 'Verify the final class totals 40.'],
          trace: q2Tbl,
        },
        {
          id: 'pq-2-b',
          kind: 'numeric',
          prompt: 'What percentage of students use less than 10 GB per week?',
          marks: 2,
          expectedNumeric: (q2Tbl.value.rows[1].lessThanCF / q2Tbl.value.totalFrequency) * 100,
          hints: ['Find less-than CF at 10 GB.', 'Divide 20 by 40.', 'Convert to percentage.'],
        },
        {
          id: 'pq-2-c',
          kind: 'mcq',
          prompt: 'If a student mistakenly wrote 12 instead of 32 in the third less-than CF row, what did they confuse?',
          options: [
            'Ordinary class frequency with cumulative running total.',
            'Midpoint with upper boundary.',
            'Percentage with frequency density.',
            'More-than CF with range.',
          ],
          marks: 2,
          correctIndices: [0],
          hints: ['Notice 12 is f₃.', 'Cumulative frequency accumulates prior classes.', 'Always add 6 + 14 + 12.'],
        },
        {
          id: 'pq-2-d',
          kind: 'written',
          prompt: 'Justify why less-than cumulative frequency can never decrease from one row to the next.',
          marks: 2,
          modelAnswer: 'Each frequency f ≥ 0, so adding a non-negative number to the previous running total keeps the cumulative total equal or larger.',
          markingPoints: ['States frequencies are non-negative (≥ 0)', 'Explains each step adds f to the prior total'],
          hints: ['Can frequency be negative?', 'Think about what happens when you add f ≥ 0.'],
        },
      ],
    },
    {
      id: 'pq-3',
      topic: 'Ogive construction',
      tier: '🔵 Standard',
      context: 'Tomato Market',
      title: 'Q3. Baskets of Tomatoes',
      scenario: 'Forty tomato baskets are weighed in kg with integer classes: 10–19 (5), 20–29 (11), 30–39 (16), 40–49 (8).',
      dataset: q3Ds,
      suggestedToolRoute: '/explore/ogive-lab',
      parts: [
        {
          id: 'pq-3-a',
          kind: 'numeric',
          prompt: 'At what horizontal coordinate x does the less-than ogive start (with y = 0)?',
          marks: 2,
          expectedNumeric: q3Og.value[0].x,
          hints: ['Check the gap between 19 and 20.', 'Gap g = 1, so subtract g/2 = 0.5 from 10.', 'Anchor point is (9.5, 0).'],
          trace: q3Og,
        },
        {
          id: 'pq-3-b',
          kind: 'numeric',
          prompt: 'What is the x-coordinate of the point whose y-coordinate is 16?',
          marks: 2,
          expectedNumeric: q3Og.value[2].x,
          hints: ['Cumulative frequencies are 5, 16, 32, 40.', 'CF = 16 belongs to class 20–29.', 'Use upper boundary 29.5.'],
        },
        {
          id: 'pq-3-c',
          kind: 'mcq',
          prompt: 'Which common plotting mistake would shift the entire ogive half a class width to the left?',
          marks: 2,
          options: [
            'Plotting cumulative frequencies against class midpoints instead of upper boundaries.',
            'Starting the vertical axis at zero.',
            'Connecting points with straight segments.',
            'Labeling axes with units.',
          ],
          correctIndices: [0],
          hints: ['Where does a less-than CF apply? At the top edge of the class.', 'Midpoints sit half a width left of upper boundaries.'],
        },
        {
          id: 'pq-3-d',
          kind: 'written',
          prompt: 'Explain why we convert 10–19 and 20–29 to 9.5–19.5 and 19.5–29.5 before drawing an ogive.',
          marks: 2,
          modelAnswer: 'Converting limits to continuous boundaries removes the 1 kg gap between classes so a basket weighing 19.8 kg lies smoothly inside the boundary continuum.',
          markingPoints: ['Closes the 1-unit gap between 19 and 20', 'Creates continuous x-coordinates'],
          hints: ['Look at the space between 19 and 20.', 'Boundaries bridge the gap by ±0.5.'],
        },
      ],
    },
    {
      id: 'pq-4',
      topic: 'More-than cumulative table and graph',
      tier: '🔵 Standard',
      context: 'Dispatch Rider',
      title: 'Q4. Dispatch Delivery Times',
      scenario: 'A logistics rider records 40 parcel delivery times (min): 10–20 (8), 20–30 (15), 30–40 (11), 40–50 (6).',
      dataset: q4Ds,
      suggestedToolRoute: '/explore/cumulative-explorer',
      parts: [
        {
          id: 'pq-4-a',
          kind: 'numeric',
          prompt: 'How many deliveries took 30 minutes or longer (more-than CF at lower boundary 30)?',
          marks: 2,
          expectedNumeric: q4Tbl.value.rows[2].moreThanCF,
          hints: ['Include 30–40 and 40–50.', '11 + 6.', 'Check against 40 − (8 + 15).'],
          trace: q4Tbl,
        },
        {
          id: 'pq-4-b',
          kind: 'numeric',
          prompt: 'At what x-coordinate does the more-than ogive touch y = 0?',
          marks: 2,
          expectedNumeric: 50,
          hints: ['Nobody took 50 minutes or more.', 'Final upper boundary is 50.'],
        },
        {
          id: 'pq-4-c',
          kind: 'mcq',
          prompt: 'When both less-than and more-than ogives are plotted on the same axes, what does their intersection give?',
          marks: 2,
          options: [
            '(Estimated median, N/2).',
            '(Grouped mean, N).',
            '(Mode, 0).',
            '(IQR, N/4).',
          ],
          correctIndices: [0],
          hints: ['At the crossing point, count below equals count above.', 'Both equal N/2 = 20.'],
        },
        {
          id: 'pq-4-d',
          kind: 'written',
          prompt: 'If the rider promises delivery under 30 minutes, use your table to evaluate whether most parcels met the target.',
          marks: 2,
          modelAnswer: 'Yes: 8 + 15 = 23 out of 40 parcels (57.5%) were delivered in under 30 minutes, while 17 (42.5%) took 30 minutes or longer.',
          markingPoints: ['Quotes 23/40 or 57.5% under 30 min', 'Quotes 17/40 or 42.5% at/above 30 min'],
          hints: ['Compare less-than CF at 30 with more-than CF at 30.', 'Include percentage or counts.'],
        },
      ],
    },
    {
      id: 'pq-5',
      topic: 'Scale selection with justification',
      tier: '🔵 Standard',
      context: 'Distance to School',
      title: 'Q5. Choosing a Graph Scale',
      scenario: 'Students live between 0 km and 14 km from school. You are given graph paper that is 10 big squares wide.',
      dataset: q5Ds,
      suggestedToolRoute: '/explore/scale-lab',
      parts: [
        {
          id: 'pq-5-a',
          kind: 'mcq',
          prompt: 'Starting at 0 km on 10 big squares, which horizontal scale is rated Suitable (1/2/5 × 10^k and ≥ 70% axis coverage)?',
          marks: 2,
          options: [
            '2 km per big square (reaches 20 km; 14/20 = 70% coverage).',
            '1 km per big square (reaches 10 km; 14 km runs off the paper).',
            '5 km per big square (reaches 50 km; only 28% used — too cramped).',
            '1.5 km per big square (awkward step not in 1, 2, 5 series).',
          ],
          correctIndices: [0],
          hints: ['Check 10 × step >= 14.', 'Check 14 / (10 × step) >= 0.70.', 'Step must be 1, 2 or 5 × 10^k.'],
        },
        {
          id: 'pq-5-b',
          kind: 'numeric',
          prompt: 'Using 2 km per big square with 10 minor divisions per big square, how many km does 1 minor division represent?',
          marks: 2,
          expectedNumeric: 0.2,
          hints: ['Divide 2 km by 10 minor divisions.', '2 ÷ 10 = 0.2 km.'],
        },
        {
          id: 'pq-5-c',
          kind: 'numeric',
          prompt: 'How many big squares across will x = 14 km sit at with 2 km per square starting from 0?',
          marks: 2,
          expectedNumeric: q5Scale.axisMax > 0 ? 14 / 2 : 7,
          hints: ['Divide 14 km by 2 km per square.', '7 big squares.'],
        },
        {
          id: 'pq-5-d',
          kind: 'written',
          prompt: 'Justify why 5 km per big square is a poor choice here even though all values fit.',
          marks: 2,
          modelAnswer: '10 × 5 = 50 km, so 0 to 14 km occupies only 14/50 = 28% of the paper width, cramping the plotted points together and reducing reading precision.',
          markingPoints: ['Computes 28% coverage (under 40%)', 'Explains cramped points reduce accuracy'],
          hints: ['Compute 14 ÷ 50.', 'Relate low coverage to reading precision.'],
        },
      ],
    },
    {
      id: 'pq-6',
      topic: 'Median from an ogive',
      tier: '🔵 Standard',
      context: 'Mock Examination',
      title: 'Q6. Estimating the Median Score',
      scenario: 'Forty candidates sit a mock exam: 20–30 (4), 30–40 (8), 40–50 (14), 50–60 (10), 60–70 (4).',
      dataset: q6Ds,
      suggestedToolRoute: '/explore/reading-ogives',
      parts: [
        {
          id: 'pq-6-a',
          kind: 'numeric',
          prompt: 'At what cumulative frequency value on the vertical axis do you read the median?',
          marks: 1,
          expectedNumeric: 20,
          hints: ['Median position = N / 2.', '40 / 2 = 20.'],
        },
        {
          id: 'pq-6-b',
          kind: 'graph-reading',
          prompt: 'Estimate the median score (%) from the ogive / interpolation formula.',
          marks: 3,
          minorDivision: 1,
          expectedNumeric: q6Med.value,
          hints: ['CF reaches 12 at 40 and 26 at 50.', 'L = 40, CF_before = 12, f = 14, h = 10.', '40 + (8/14)×10 ≈ 45.71.'],
          trace: q6Med,
        },
        {
          id: 'pq-6-c',
          kind: 'mcq',
          prompt: 'Which error occurs if a learner uses CF = 26 instead of CF_before = 12 in the median formula?',
          marks: 2,
          options: [
            'The numerator (20 − 26) becomes negative and pulls the median below L = 40.',
            'The median becomes larger than 70.',
            'Nothing changes because f = 14 cancels out.',
            'The median equals the mode.',
          ],
          correctIndices: [0],
          hints: ['Look at (P − CF_before).', 'Using the median class own CF makes the numerator negative.'],
        },
        {
          id: 'pq-6-d',
          kind: 'written',
          prompt: 'Explain what the estimated median of 45.7% tells the teacher about overall class performance.',
          marks: 2,
          modelAnswer: 'Roughly half of the 40 candidates scored at or below 45.7% and half scored at or above it, showing that a 50% pass mark was missed by slightly over half the class.',
          markingPoints: ['Explains 50/50 split around 45.7%', 'Connects to mock performance context'],
          hints: ['Think of what 50th percentile means.', 'Compare 45.7% with a 50% pass mark.'],
        },
      ],
    },
    {
      id: 'pq-7',
      topic: 'Quartiles and IQR from an ogive',
      tier: '🟡 WAEC level',
      context: 'Experimental Farm',
      title: 'Q7. Cocoa Seedling Heights',
      scenario: 'Heights (cm) of 48 cocoa seedlings: 5–10 (6), 10–15 (12), 15–20 (16), 20–25 (10), 25–30 (4).',
      dataset: q7Ds,
      suggestedToolRoute: '/explore/reading-ogives',
      parts: [
        {
          id: 'pq-7-a',
          kind: 'graph-reading',
          prompt: 'Estimate the lower quartile Q₁ (cm) at position N/4 = 12.',
          marks: 2,
          minorDivision: 0.5,
          expectedNumeric: q7Sum.q1.value,
          hints: ['CF at 10 cm is 6; CF at 15 cm is 18.', '10 + ((12 − 6)/12) × 5.'],
          trace: q7Sum.q1,
        },
        {
          id: 'pq-7-b',
          kind: 'graph-reading',
          prompt: 'Estimate the upper quartile Q₃ (cm) at position 3N/4 = 36.',
          marks: 2,
          minorDivision: 0.5,
          expectedNumeric: q7Sum.q3.value,
          hints: ['CF at 20 cm is 34; CF at 25 cm is 44.', '20 + ((36 − 34)/10) × 5.'],
          trace: q7Sum.q3,
        },
        {
          id: 'pq-7-c',
          kind: 'numeric',
          prompt: 'Calculate the interquartile range (IQR = Q₃ − Q₁) in cm.',
          marks: 2,
          expectedNumeric: q7Sum.iqr.value,
          hints: ['Subtract Q₁ from Q₃.', '21 − 12.5 = 8.5 cm.'],
          trace: q7Sum.iqr,
        },
        {
          id: 'pq-7-d',
          kind: 'written',
          prompt: 'What does this IQR tell the agronomist about the middle half of the seedlings?',
          marks: 2,
          modelAnswer: 'The middle 50% of cocoa seedlings have heights lying between 12.5 cm and 21.0 cm, a spread of 8.5 cm, showing moderate uniformity without distortion from extreme short or tall plants.',
          markingPoints: ['States middle 50% lies between Q₁ and Q₃', 'Quotes 8.5 cm spread'],
          hints: ['Remember what Q₁ to Q₃ spans.', 'Quote Q₁, Q₃ and IQR in cm.'],
        },
      ],
    },
    {
      id: 'pq-8',
      topic: 'Raw data statistics (method stated)',
      tier: '🟡 WAEC level',
      context: 'Food Stall',
      title: 'Q8. Daily Lunch Customers',
      scenario: `A food vendor logs customer counts for 12 days: ${q8Raw.join(', ')}. Use the halves-exclusive quartile method and population standard deviation.`,
      dataset: q8Ds,
      suggestedToolRoute: '/calculate/raw-calculator',
      parts: [
        {
          id: 'pq-8-a',
          kind: 'numeric',
          prompt: 'Find the exact mean number of customers per day.',
          marks: 2,
          expectedNumeric: q8Sum.mean.value,
          hints: ['Add all 12 counts.', 'Divide 332 by 12.'],
          trace: q8Sum.mean,
        },
        {
          id: 'pq-8-b',
          kind: 'numeric',
          prompt: 'Find Q₁ using the median-of-halves (halves-exclusive) method.',
          marks: 2,
          expectedNumeric: q8Sum.q1.value,
          hints: ['Lower 6 values: 18, 20, 22, 24, 24, 26.', 'Average of 22 and 24.'],
          trace: q8Sum.q1,
        },
        {
          id: 'pq-8-c',
          kind: 'numeric',
          prompt: 'Find the exact IQR (Q₃ − Q₁).',
          marks: 2,
          expectedNumeric: q8Sum.iqr.value,
          hints: ['Upper 6 values: 28, 30, 31, 33, 36, 40 -> Q₃ = 32.', '32 − 23 = 9.'],
          trace: q8Sum.iqr,
        },
        {
          id: 'pq-8-d',
          kind: 'numeric',
          prompt: 'Compute the population standard deviation (to 2 decimal places).',
          marks: 2,
          expectedNumeric: q8Sum.sd.value ?? 0,
          hints: ['Compute deviations from 27.67.', 'Square, average over 12, and take square root.'],
          trace: q8Sum.sd,
        },
      ],
    },
    {
      id: 'pq-9',
      topic: 'Grouped data statistics',
      tier: '🟡 WAEC level',
      context: 'Provisions Shop',
      title: 'Q9. Daily Shop Turnover',
      scenario: 'Daily turnover (₦000) over 40 trading days: 10–20 (5), 20–30 (10), 30–40 (15), 40–50 (7), 50–60 (3).',
      dataset: q9Ds,
      suggestedToolRoute: '/calculate/grouped-calculator',
      parts: [
        {
          id: 'pq-9-a',
          kind: 'numeric',
          prompt: 'Estimate the grouped mean daily turnover (in ₦000).',
          marks: 2,
          expectedNumeric: q9Sum.mean.value,
          hints: ['Midpoints are 15, 25, 35, 45, 55.', 'Divide Σfx by 40.'],
          trace: q9Sum.mean,
        },
        {
          id: 'pq-9-b',
          kind: 'numeric',
          prompt: 'Estimate the grouped mode (in ₦000).',
          marks: 2,
          expectedNumeric: typeof q9Sum.mode.value === 'number' ? q9Sum.mode.value : 0,
          hints: ['Modal class is 30–40 (f₁ = 15, f₀ = 10, f₂ = 7).', '30 + (5 / (5 + 8)) × 10.'],
          trace: q9Sum.mode,
        },
        {
          id: 'pq-9-c',
          kind: 'mcq',
          prompt: 'Why must all statistics calculated from this table be labelled "estimated"?',
          marks: 2,
          options: [
            'Because individual daily amounts inside each ₦10,000 band are unknown, so we assume midpoints or uniform spread.',
            'Because 40 days is too small a sample.',
            'Because naira figures always contain decimals.',
            'Because the calculator rounds to 2 decimal places.',
          ],
          correctIndices: [0],
          hints: ['Once values are grouped, exact individual values are hidden.'],
        },
        {
          id: 'pq-9-d',
          kind: 'written',
          prompt: 'Explain whether the mean or the mode better describes a typical day’s turnover if one weekend had ₦58,000.',
          marks: 2,
          modelAnswer: 'Here mean (₦33.25k) and mode (₦33.85k) are close, though the median/mode resist single high-turnover days better than the mean.',
          markingPoints: ['Quotes computed values', 'Comments on sensitivity to extreme days'],
          hints: ['Compare mean and mode.', 'Mention outlier resistance.'],
        },
      ],
    },
    {
      id: 'pq-10',
      topic: 'Comparing two distributions',
      tier: '🟣 Challenge',
      context: 'Bus Routes',
      title: 'Q10. Comparing Bus Route A and Route B',
      scenario: `Commute times (min, n = 10 each): Route A: ${FIXTURE_R1.values!.join(', ')}. Route B: ${FIXTURE_C1.values!.join(', ')}. Use halves-exclusive quartiles and population SD.`,
      dataset: { ...FIXTURE_R1, name: 'Route A' },
      secondaryDataset: { ...FIXTURE_C1, name: 'Route B' },
      suggestedToolRoute: '/compare/distribution-comparison',
      parts: [
        {
          id: 'pq-10-a',
          kind: 'numeric',
          prompt: 'By how many minutes is Route B’s median higher than Route A’s median?',
          marks: 2,
          expectedNumeric: q10SumB.median.value - q10SumA.median.value,
          hints: ['Median A = 23.5, Median B = 25.5.', 'Subtract 23.5 from 25.5.'],
        },
        {
          id: 'pq-10-b',
          kind: 'numeric',
          prompt: 'Calculate the difference in IQR between Route A and Route B.',
          marks: 2,
          expectedNumeric: q10SumA.iqr.value - q10SumB.iqr.value,
          hints: ['IQR A = 12, IQR B = 5.', '12 − 5 = 7 min.'],
        },
        {
          id: 'pq-10-c',
          kind: 'mcq',
          prompt: 'Which route is more consistent, and what evidence proves it?',
          marks: 2,
          options: [
            'Route B is more consistent because both its IQR (5 vs 12) and population SD (3.04 vs 8.42) are smaller.',
            'Route A is more consistent because its minimum time (12 min) is lower.',
            'Both are equally consistent because n = 10.',
            'Route A is more consistent because its mean is lower.',
          ],
          correctIndices: [0],
          hints: ['Consistency depends on spread (IQR and SD), not minimum or mean.'],
        },
        {
          id: 'pq-10-d',
          kind: 'written',
          prompt: 'A student needs to arrive reliably within a tight 30-minute window. Recommend a route with full numerical justification.',
          marks: 3,
          modelAnswer: 'Recommend Route B: although its median (25.5 min) is 2 min slower than Route A (23.5 min), Route B is far more consistent (IQR 5 min, SD 3.04 min, max 30 min) whereas Route A reaches 35 and 40 min.',
          markingPoints: ['States choice Route B', 'Compares central tendency (25.5 vs 23.5)', 'Compares spread/max (IQR 5 vs 12, SD 3.04 vs 8.42, max 30 vs 40)'],
          hints: ['Look at the maximum of Route A (40 min).', 'Balance average speed vs reliability.'],
        },
      ],
    },
  ];
}

export const PRESET_QUESTIONS: PracticeQuestion[] = buildPresetQuestions();

const NIGERIAN_CONTEXTS = [
  { ctx: 'Market Trade', varName: 'Basket mass', unit: 'kg' },
  { ctx: 'School Mock', varName: 'Maths score', unit: '%' },
  { ctx: 'Clinic Queue', varName: 'Wait time', unit: 'min' },
  { ctx: 'Dispatch Logistics', varName: 'Delivery time', unit: 'min' },
  { ctx: 'Cocoa Farm', varName: 'Seedling height', unit: 'cm' },
  { ctx: 'Provisions Store', varName: 'Daily sales', unit: '₦000' },
  { ctx: 'Bus Commute', varName: 'Journey time', unit: 'min' },
  { ctx: 'Mobile Data', varName: 'Weekly usage', unit: 'GB' },
  { ctx: 'Rainfall Station', varName: 'Rainfall', unit: 'mm' },
  { ctx: 'Sports Trials', varName: 'Jump distance', unit: 'cm' },
  { ctx: 'Library Loans', varName: 'Books borrowed', unit: 'books' },
  { ctx: 'Tailoring Workshop', varName: 'Fabric cut', unit: 'm' },
  { ctx: 'Bakery Output', varName: 'Loaves sold', unit: 'loaves' },
  { ctx: 'Solar Microgrid', varName: 'Daily yield', unit: 'kWh' },
  { ctx: 'Water Borehole', varName: 'Tank fill time', unit: 'min' },
  { ctx: 'Cassava Harvest', varName: 'Tuber weight', unit: 'kg' },
  { ctx: 'Exam Typing', varName: 'Completion time', unit: 'min' },
  { ctx: 'Poultry Farm', varName: 'Egg trays', unit: 'trays' },
  { ctx: 'Transport Fare', varName: 'Daily spend', unit: '₦' },
  { ctx: 'Study Hours', varName: 'Weekly hours', unit: 'hrs' },
];

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateQuestionByTopic(topicIndex: number, seed: number): PracticeQuestion {
  const rand = rng(seed + topicIndex * 997);
  const ctxInfo = NIGERIAN_CONTEXTS[(Math.abs(seed) + topicIndex) % NIGERIAN_CONTEXTS.length];
  const width = [5, 10, 20][Math.floor(rand() * 3)];
  const numClasses = 5 + Math.floor(rand() * 3); // 5..7
  const N = (10 + Math.floor(rand() * 20)) * 4; // multiple of 4 in [40..116]
  const start = Math.floor(rand() * 4) * 10;

  // Generate unimodal positive frequencies summing to N
  const peak = Math.floor(numClasses / 2);
  const weights = Array.from({ length: numClasses }, (_, i) => Math.max(1, numClasses - Math.abs(i - peak) + Math.floor(rand() * 3)));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const freqs = weights.map((w) => Math.max(1, Math.floor((w / wSum) * N)));
  let diff = N - freqs.reduce((a, b) => a + b, 0);
  let ptr = peak;
  while (diff !== 0) {
    if (diff > 0) {
      freqs[ptr % numClasses] += 1;
      diff--;
    } else if (freqs[ptr % numClasses] > 2) {
      freqs[ptr % numClasses] -= 1;
      diff++;
    }
    ptr++;
  }

  const classes: ClassRow[] = freqs.map((f, i) => ({
    id: `gen-q-${seed}-${i}`,
    lowerLimit: start + i * width,
    upperLimit: start + (i + 1) * width,
    frequency: f,
  }));

  const ds: Dataset = {
    id: `gen-ds-${topicIndex}-${seed}`,
    name: `${ctxInfo.ctx} (Seed ${seed})`,
    description: `Generated ${ctxInfo.varName} dataset (${ctxInfo.unit}).`,
    kind: 'grouped',
    variableName: ctxInfo.varName,
    unit: ctxInfo.unit,
    context: ctxInfo.ctx,
    origin: 'generated',
    boundaryRule: 'lower-inclusive',
    classes,
    createdAt: NOW,
    updatedAt: NOW,
  };

  const sum = groupedSummary(classes, 'population')!;
  const tbl = buildFrequencyTable(classes);
  const presetTemplate = PRESET_QUESTIONS[topicIndex % PRESET_QUESTIONS.length];

  return {
    id: `gen-q-${topicIndex}-${seed}`,
    topic: presetTemplate.topic,
    tier: presetTemplate.tier,
    context: ctxInfo.ctx,
    title: `Generated: ${ctxInfo.ctx} (${presetTemplate.topic})`,
    scenario: `In a ${ctxInfo.ctx.toLowerCase()} study, N = ${N} observations of ${ctxInfo.varName.toLowerCase()} (${ctxInfo.unit}) are grouped into ${numClasses} classes starting at ${start} with class width ${width}: ${classes.map((c) => `${c.lowerLimit}–${c.upperLimit} (${c.frequency})`).join(', ')}.`,
    dataset: ds,
    suggestedToolRoute: presetTemplate.suggestedToolRoute,
    seed,
    parts: [
      {
        id: `gq-${seed}-a`,
        kind: 'numeric',
        prompt: `Calculate the less-than cumulative frequency at the end of class 3 (${classes[2].upperLimit} ${ctxInfo.unit}).`,
        marks: 2,
        expectedNumeric: tbl.value.rows[2].lessThanCF,
        hints: ['Add frequencies 1, 2 and 3.', `${freqs[0]} + ${freqs[1]} + ${freqs[2]}`, `Check total = ${N}.`],
        trace: tbl,
      },
      {
        id: `gq-${seed}-b`,
        kind: 'numeric',
        prompt: `Estimate the grouped mean (${ctxInfo.unit}).`,
        marks: 2,
        expectedNumeric: sum.mean.value,
        hints: ['Find each midpoint (L+U)/2.', 'Compute Σfx.', `Divide Σfx by ${N}.`],
        trace: sum.mean,
      },
      {
        id: `gq-${seed}-c`,
        kind: 'graph-reading',
        prompt: `Estimate the median (${ctxInfo.unit}).`,
        marks: 3,
        minorDivision: width / 10,
        expectedNumeric: sum.median.value,
        hints: [`Median position is N/2 = ${N / 2}.`, 'Locate the first class with CF >= N/2.', 'Interpolate with L + ((P - CF_before)/f) * h.'],
        trace: sum.median,
      },
      {
        id: `gq-${seed}-d`,
        kind: 'numeric',
        prompt: `Calculate the interquartile range Q₃ − Q₁ (${ctxInfo.unit}).`,
        marks: 2,
        expectedNumeric: sum.iqr.value,
        hints: [`Find Q₁ at ${N / 4} and Q₃ at ${(3 * N) / 4}.`, 'Subtract Q₁ from Q₃.', 'Label your answer estimated.'],
        trace: sum.iqr,
      },
    ],
  };
}
