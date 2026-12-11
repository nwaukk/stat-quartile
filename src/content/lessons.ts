export interface LessonCheckQuestion {
  id: string;
  context: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  whyGood: string;
  checkNext: string[];
}

export interface LessonStep {
  id: string;
  type: 'explain' | 'interactive' | 'check';
  title: string;
  body?: string;
  glossaryTerms?: string[];
  widgetId?:
    | 'classify-examples'
    | 'live-sorter'
    | 'tally-grouper'
    | 'graph-switcher'
    | 'guided-tool-task'
    | 'comparison-claims';
  toolRoute?: string;
  datasetId?: string;
  taskPrompt?: string;
  check?: LessonCheckQuestion;
}

export interface LessonDef {
  id: string;
  level: 1 | 2 | 3;
  tierLabel: '🟢 Foundation' | '🔵 Standard' | '🟡 WAEC Level' | '🟣 Challenge';
  title: string;
  objectives: string[];
  estimatedMinutes: number;
  steps: LessonStep[];
}

export const ALL_LESSONS: LessonDef[] = [
  // ================= LEVEL 1 =================
  {
    id: 'l1-intro',
    level: 1,
    tierLabel: '🟢 Foundation',
    title: '1. Introduction to Statistics & Types of Data',
    objectives: [
      'Distinguish qualitative from quantitative data.',
      'Classify quantitative variables as discrete or continuous.',
      'Differentiate primary/secondary data and population/sample.',
    ],
    estimatedMinutes: 10,
    steps: [
      {
        id: 'l1-1-s1',
        type: 'explain',
        title: 'Why Statistics Matters',
        body: 'Statistics turns scattered observations into clear evidence. Whether checking clinic waiting times in Oyo, rainfall in Ibadan, or WAEC mock scores across a school, we collect, organise, visualise and interpret data to make fair decisions.',
        glossaryTerms: ['Statistics', 'Data', 'Population', 'Sample'],
      },
      {
        id: 'l1-1-s2',
        type: 'explain',
        title: 'Qualitative vs Quantitative; Discrete vs Continuous',
        body: 'Qualitative data describes categories (such as bus routes or favourite subjects). Quantitative data consists of numbers: discrete data comes from counting (number of siblings, books read), whereas continuous data comes from measuring on a scale (height, weight, time, rainfall).',
        glossaryTerms: ['Qualitative data', 'Quantitative data', 'Discrete data', 'Continuous data'],
      },
      {
        id: 'l1-1-s3',
        type: 'interactive',
        title: 'Interactive Sorter: Classify Eight Real Variables',
        body: 'Sort each school and community variable into Discrete or Continuous (both are quantitative) and receive immediate feedback.',
        widgetId: 'classify-examples',
      },
      {
        id: 'l1-1-c1',
        type: 'check',
        title: 'Scenario Check 1: Health Clinic Survey',
        check: {
          id: 'l1-1-q1',
          context: 'Health',
          prompt: 'A nurse at an Abuja clinic records the exact number of patients arriving each hour (e.g. 14, 19, 11) and also measures each patient’s temperature (e.g. 37.4 °C). How should both variables be classified?',
          options: [
            'Patient count is discrete; temperature is continuous.',
            'Both are continuous because they are recorded over time.',
            'Patient count is qualitative; temperature is discrete.',
            'Both are discrete because the thermometer shows decimals.',
          ],
          correctIndex: 0,
          whyGood: 'You separated counting from measuring accurately.',
          checkNext: [
            'A patient count can only increase in whole people (14, 15, 16) — that makes it discrete.',
            'Temperature can take any value along a continuous scale (37.4 °C, 37.45 °C), even when rounded to one decimal place.',
          ],
        },
      },
      {
        id: 'l1-1-c2',
        type: 'check',
        title: 'Scenario Check 2: School Canteen Decision',
        check: {
          id: 'l1-1-q2',
          context: 'School',
          prompt: 'To choose snacks for 900 students, the prefect surveys 90 students picked across JSS1–SS3 instead of asking everyone. What are the 90 students called, and why is this valid?',
          options: [
            'A sample; it represents the wider school population without surveying all 900 students.',
            'A population; 90 is already a large number.',
            'Secondary data; the prefect asked students in person.',
            'Continuous data; preferences vary across classes.',
          ],
          correctIndex: 0,
          whyGood: 'You recognised how sampling works across year groups.',
          checkNext: [
            'The full 900 students form the population.',
            'Surveying a cross-section of 90 students creates a representative primary sample.',
          ],
        },
      },
      {
        id: 'l1-1-c3',
        type: 'check',
        title: 'Scenario Check 3: Market Price Records',
        check: {
          id: 'l1-1-q3',
          context: 'Markets',
          prompt: 'An economics student downloads last year’s garri price bulletin published by the National Bureau of Statistics. Why is this secondary data?',
          options: [
            'Because it was originally collected and compiled by another agency before the student used it.',
            'Because food prices change every month in naira.',
            'Because it contains grouped tables rather than raw numbers.',
            'Because two students worked on the assignment together.',
          ],
          correctIndex: 0,
          whyGood: 'You identified the source of the data accurately.',
          checkNext: [
            'Primary data is collected directly by the investigator.',
            'Using an existing report from an outside agency makes it secondary data.',
          ],
        },
      },
    ],
  },
  {
    id: 'l1-raw-data',
    level: 1,
    tierLabel: '🟢 Foundation',
    title: '2. Understanding & Organising Raw Data',
    objectives: [
      'Sort raw data into ascending and descending arrays.',
      'Spot repeated observations and verify the total count n.',
    ],
    estimatedMinutes: 8,
    steps: [
      {
        id: 'l1-2-s1',
        type: 'explain',
        title: 'From Messy Notes to an Ordered Array',
        body: 'Raw data collected in class or at a market comes in mixed order. Sorting values from smallest to largest (ascending) or largest to smallest (descending) immediately reveals the minimum, maximum, repeats and middle values.',
        glossaryTerms: ['Raw data', 'Array', 'Range'],
      },
      {
        id: 'l1-2-s2',
        type: 'interactive',
        title: 'Interactive Sorter: Type Values & Watch Repeats Highlight',
        body: 'Enter numbers below and watch them arrange in order with repeated observations highlighted and n counted live.',
        widgetId: 'live-sorter',
      },
      {
        id: 'l1-2-c1',
        type: 'check',
        title: 'Scenario Check 1: Sport Timing',
        check: {
          id: 'l1-2-q1',
          context: 'Sport',
          prompt: 'Five runners record 100 m sprint times (s): 13.4, 12.8, 13.4, 14.1, 12.9. After sorting ascending, which value sits in the middle and what does the repeat show?',
          options: [
            '13.4 s is in the middle and appears twice (the mode).',
            '12.9 s is in the middle because it came last.',
            '13.4 s is the fastest runner.',
            '14.1 s is the middle value.',
          ],
          correctIndex: 0,
          whyGood: 'You sorted the times mentally before picking the middle.',
          checkNext: [
            'Sorted order: 12.8, 12.9, 13.4, 13.4, 14.1.',
            'Position 3 is 13.4 s, and 13.4 appears more often than any other time.',
          ],
        },
      },
      {
        id: 'l1-2-c2',
        type: 'check',
        title: 'Scenario Check 2: Checking Count n',
        check: {
          id: 'l1-2-q2',
          context: 'Farm',
          prompt: 'A farmer weighs 12 yam tubers in kg, sorts them, and counts only 11 values in her sorted list. What is the safest first check?',
          options: [
            'Count repeats in the raw list to see if a repeated weight was accidentally dropped.',
            'Assume the smallest tuber was zero and skip it.',
            'Divide the total weight by 11 anyway.',
            'Group the 11 values into 10 classes.',
          ],
          correctIndex: 0,
          whyGood: 'Keeping repeats intact is a crucial data-cleaning habit.',
          checkNext: [
            'Every repeated observation is a real measurement and must stay in the sorted array.',
            'Always verify that the sorted count equals the original count n.',
          ],
        },
      },
      {
        id: 'l1-2-c3',
        type: 'check',
        title: 'Scenario Check 3: Descending Order Use',
        check: {
          id: 'l1-2-q3',
          context: 'School',
          prompt: 'When awarding prizes to the top three scorers out of 25 candidates, why might a teacher sort scores in descending order?',
          options: [
            'So the highest marks appear immediately at positions 1, 2 and 3.',
            'Because descending order changes the mean score.',
            'Because WAEC forbids ascending order.',
            'To remove students who scored below 50%.',
          ],
          correctIndex: 0,
          whyGood: 'You connected sorting direction to the practical task.',
          checkNext: [
            'Sorting never alters the values or their mean.',
            'Descending order puts the largest observations at the top for ranking.',
          ],
        },
      },
    ],
  },
  {
    id: 'l1-frequency',
    level: 1,
    tierLabel: '🟢 Foundation',
    title: '3. Frequency Distributions & Grouping',
    objectives: [
      'Group raw observations using tally marks and boundary rules.',
      'Calculate class boundaries, widths, midpoints and frequency density.',
    ],
    estimatedMinutes: 12,
    steps: [
      {
        id: 'l1-3-s1',
        type: 'explain',
        title: 'Classes, Limits, Boundaries, Width & Midpoint',
        body: 'When a dataset has many observations, grouping into class intervals makes patterns clear. Contiguous classes (10–20, 20–30) use limits as boundaries; integer classes with gap 1 (10–19, 20–29) widen by ±0.5. Under the lower-inclusive rule [a, b), a boundary value like 20 belongs to 20–30.',
        glossaryTerms: ['Frequency', 'Tally mark', 'Class boundary', 'Class width', 'Class midpoint'],
      },
      {
        id: 'l1-3-s2',
        type: 'interactive',
        title: 'Interactive Tally & Grouping Machine',
        body: 'Step through 20 raw observations one by one as each value drops into its class interval with tally marks and builds the frequency table.',
        widgetId: 'tally-grouper',
      },
      {
        id: 'l1-3-c1',
        type: 'check',
        title: 'Scenario Check 1: Boundary Placement',
        check: {
          id: 'l1-3-q1',
          context: 'School',
          prompt: 'A frequency table uses contiguous classes 10–20, 20–30, 30–40 under the lower-inclusive rule [a, b). Into which class does a score of 20 go?',
          options: [
            '20–30, because lower-inclusive includes the lower boundary 20.',
            '10–20, because 20 is written at the end of 10–20.',
            'Count 0.5 in each class.',
            'Exclude 20 because it sits on the boundary.',
          ],
          correctIndex: 0,
          whyGood: 'You applied the [a, b) lower-inclusive convention consistently.',
          checkNext: [
            'In [10, 20), values from 10 up to just below 20 belong here.',
            'Values equal to 20 enter [20, 30).',
          ],
        },
      },
      {
        id: 'l1-3-c2',
        type: 'check',
        title: 'Scenario Check 2: Integer-Gap Midpoint',
        check: {
          id: 'l1-3-q2',
          context: 'Markets',
          prompt: 'A trader records daily profit classes as 10–19 and 20–29 (in ₦000). What are the true boundaries and midpoint of 20–29?',
          options: [
            'Boundaries 19.5–29.5, width 10, midpoint 24.5.',
            'Boundaries 20–29, width 9, midpoint 24.5.',
            'Boundaries 19–30, width 11, midpoint 24.5.',
            'Boundaries 19.5–29.5, width 9, midpoint 25.',
          ],
          correctIndex: 0,
          whyGood: 'You closed the gap g = 1 using ±g/2 = ±0.5.',
          checkNext: [
            'Lower boundary = 20 − 0.5 = 19.5; upper boundary = 29 + 0.5 = 29.5.',
            'Width = 29.5 − 19.5 = 10, midpoint = (19.5 + 29.5) ÷ 2 = 24.5.',
          ],
        },
      },
      {
        id: 'l1-3-c3',
        type: 'check',
        title: 'Scenario Check 3: Frequency Density',
        check: {
          id: 'l1-3-q3',
          context: 'Transport',
          prompt: 'Class 0–10 min has frequency 12, while class 10–30 min has frequency 12. How do their frequency densities compare?',
          options: [
            '0–10 has density 1.2 per min (twice as dense), while 10–30 has density 0.6 per min.',
            'Both have the same density because both have frequency 12.',
            '10–30 is twice as dense because its width is 20.',
            'Frequency density only applies to pie charts.',
          ],
          correctIndex: 0,
          whyGood: 'You divided each frequency by its own class width.',
          checkNext: [
            'Density = frequency ÷ width.',
            '12 ÷ 10 = 1.2, whereas 12 ÷ 20 = 0.6.',
          ],
        },
      },
    ],
  },
  {
    id: 'l1-graphs',
    level: 1,
    tierLabel: '🟢 Foundation',
    title: '4. Understanding Statistical Graphs',
    objectives: [
      'Identify the right graph type for categorical, discrete, grouped and paired data.',
      'Spot common mistakes such as truncated bar axes or gaps in histograms.',
    ],
    estimatedMinutes: 12,
    steps: [
      {
        id: 'l1-4-s1',
        type: 'explain',
        title: 'Matching Data Kind to Graph Type',
        body: 'No single chart fits every dataset. Categorical shares suit pie charts and bar charts; continuous grouped intervals suit histograms, frequency polygons and ogives; paired measurements suit scatter graphs or line graphs.',
        glossaryTerms: ['Bar chart', 'Histogram', 'Pie chart', 'Ogive', 'Scatter graph'],
      },
      {
        id: 'l1-4-s2',
        type: 'interactive',
        title: 'Graph Registry Explorer & Compatibility Switcher',
        body: 'Read the purpose, data required, construction steps and common mistakes directly from the Graph Registry, and test switching graph types on live datasets.',
        widgetId: 'graph-switcher',
      },
      {
        id: 'l1-4-c1',
        type: 'check',
        title: 'Scenario Check 1: Choosing for Continuous Scores',
        check: {
          id: 'l1-4-q1',
          context: 'School',
          prompt: 'You have grouped exam scores (0–10, 10–20, …, 40–50) and want to show where scores cluster without gaps. Which graph is blocked and which is recommended?',
          options: [
            'Bar chart is inappropriate because classes are continuous; use a histogram.',
            'Histogram is blocked; use a scatter graph.',
            'Pie chart is blocked; use a line graph.',
            'Any graph gives identical meaning.',
          ],
          correctIndex: 0,
          whyGood: 'You matched continuous intervals to adjacent histogram bars.',
          checkNext: [
            'Bar charts keep gaps between discrete categories.',
            'Histograms join bars at shared class boundaries.',
          ],
        },
      },
      {
        id: 'l1-4-c2',
        type: 'check',
        title: 'Scenario Check 2: Truncated Axis',
        check: {
          id: 'l1-4-q2',
          context: 'Mobile data',
          prompt: 'A telecom advert draws a bar chart of network speeds (42 Mbps vs 44 Mbps) with the vertical axis starting at 40 instead of 0. Why is this misleading?',
          options: [
            'The second bar looks twice as tall even though 44 is only about 5% larger than 42.',
            'Bar charts cannot show Mbps values.',
            'The horizontal axis should start at 40.',
            'The pie sector angles would not add to 360°.',
          ],
          correctIndex: 0,
          whyGood: 'You spotted how a non-zero baseline exaggerates visual differences.',
          checkNext: [
            'Bar height represents magnitude from zero.',
            'Starting at 40 makes a 2-unit difference fill half the chart.',
          ],
        },
      },
      {
        id: 'l1-4-c3',
        type: 'check',
        title: 'Scenario Check 3: Ordered vs Unordered Data',
        check: {
          id: 'l1-4-q3',
          context: 'Weather',
          prompt: 'Why is a line graph appropriate for monthly rainfall in Ibadan, but unsuitable for comparing rainfall across five unrelated towns?',
          options: [
            'Months have a natural time sequence so slopes show monthly change; towns have no inherent numerical order.',
            'Towns cannot be plotted on paper.',
            'Line graphs only accept negative numbers.',
            'Bar charts cannot show months.',
          ],
          correctIndex: 0,
          whyGood: 'You checked whether connecting points conveys real continuity or order.',
          checkNext: [
            'Joining unordered towns with a line creates meaningless slopes between them.',
            'Use a bar chart for unordered categories and a line graph for ordered sequences.',
          ],
        },
      },
    ],
  },

  // ================= LEVEL 2 =================
  ...[
    { id: 'l2-scales', title: '1. Choosing Graph Scales', route: '/explore/scale-lab', ds: 'sample-exam-scores', task: 'Open Scale Lab and adjust horizontal and vertical scales until both earn the "Suitable" verdict (≥ 70% coverage, 1/2/5×10^k step).' },
    { id: 'l2-coords', title: '2. Plotting Coordinates Accurately', route: '/explore/graph-lab', ds: 'sample-temperatures', task: 'Switch to Scatter Graph or Line Graph in Graph Lab and hover across plotted points to verify each (x, y) coordinate.' },
    { id: 'l2-freq', title: '3. Creating Frequency Distributions', route: '/calculate/grouped-calculator', ds: 'sample-weights', task: 'Inspect class boundaries (g = 1 -> ±0.5) and verify midpoints and relative frequencies in the Grouped Calculator.' },
    { id: 'l2-cf', title: '4. Understanding Cumulative Frequencies', route: '/explore/cumulative-explorer', ds: 'sample-exam-scores', task: 'Click row 3 in the Cumulative Frequency Explorer table and step through the running total animation.' },
    { id: 'l2-lt-ogive', title: '5. Constructing Less-Than Ogives', route: '/explore/ogive-lab', ds: 'sample-exam-scores', task: 'Play the step-by-step construction of the less-than ogive and check the anchor point at (20, 0).' },
    { id: 'l2-mt-ogive', title: '6. Constructing More-Than Ogives', route: '/explore/ogive-lab', ds: 'sample-shop-sales', task: 'Switch to Combined Ogive view and read where the ascending and descending curves intersect.' },
    { id: 'l2-reading', title: '7. Reading & Interpreting Graphs', route: '/explore/reading-ogives', ds: 'sample-exam-scores', task: 'Use the Value Reader to inspect how many students scored below 50% and what percentage lies above.' },
    { id: 'l2-med-q', title: '8. Median & Quartiles from Ogives', route: '/explore/reading-ogives', ds: 'sample-exam-scores', task: 'Toggle Q₁, Median and Q₃ overlays and step through the 8-step median reading animation.' },
    { id: 'l2-iqr', title: '9. Interquartile Range (IQR)', route: '/explore/reading-ogives', ds: 'sample-shop-sales', task: 'Turn on IQR shading to visualise the middle 50% of trading days and read Q₃ − Q₁.' },
    { id: 'l2-raw-calc', title: '10. Mean, Median, Mode & Range', route: '/calculate/raw-calculator', ds: 'sample-test-time', task: 'Open the Raw Calculator and click Explain beside Mean, Median and Q₁ to inspect the KaTeX traces.' },
    { id: 'l2-grp-calc', title: '11. Grouped Data Calculations', route: '/calculate/grouped-calculator', ds: 'sample-weights', task: 'Compare grouped mean, grouped median and grouped mode with table row highlighting enabled.' },
  ].map((item): LessonDef => ({
    id: item.id,
    level: 2,
    tierLabel: '🔵 Standard',
    title: item.title,
    objectives: [
      `Master ${item.title.replace(/^\d+\.\s*/, '')} using live engine traces.`,
      'Apply the concept to realistic WAEC/BECE scenarios.',
    ],
    estimatedMinutes: 12,
    steps: [
      {
        id: `${item.id}-s1`,
        type: 'explain',
        title: `Concept Brief: ${item.title.replace(/^\d+\.\s*/, '')}`,
        body: `In this Standard-tier lesson you work directly with live data. Remember: every grouped calculation and ogive reading is an estimate based on straight-line interpolation across class boundaries, whereas raw-data results are exact.`,
        glossaryTerms: ['Ogive', 'Quartiles', 'Interquartile range (IQR)', 'Class boundary'],
      },
      {
        id: `${item.id}-s2`,
        type: 'interactive',
        title: 'Do This Now: Guided Tool Task',
        widgetId: 'guided-tool-task',
        toolRoute: item.route,
        datasetId: item.ds,
        taskPrompt: item.task,
      },
      {
        id: `${item.id}-c1`,
        type: 'check',
        title: 'Applied Reasoning Check',
        check: {
          id: `${item.id}-q1`,
          context: 'School',
          prompt: `When working with ${item.title.replace(/^\d+\.\s*/, '').toLowerCase()}, why do we insist on plotting or interpolating using true class boundaries instead of stated limits?`,
          options: [
            'True boundaries remove gaps between integer intervals so lengths and positions stay continuous.',
            'Class limits are always larger than boundaries.',
            'Class limits cannot be added together.',
            'Using boundaries guarantees the data has no outliers.',
          ],
          correctIndex: 0,
          whyGood: 'You connected boundary continuity to accurate interpolation and bar widths.',
          checkNext: [
            'Check whether adjacent classes already share limits (gap = 0) or have a gap like 1 (widen by ±0.5).',
          ],
        },
      },
      {
        id: `${item.id}-c2`,
        type: 'check',
        title: 'Precision & Interpretation Check',
        check: {
          id: `${item.id}-q2`,
          context: 'Markets',
          prompt: 'A student reads the median from a hand-drawn smooth ogive as 31.4, while the straight-line formula gives 31.67. What explains this small difference?',
          options: [
            'A smooth monotone curve bends slightly through the plotted points, whereas the formula uses straight segments.',
            'The formula forgot to divide by 2.',
            'The smooth curve always shifts the median by one class width.',
            'The vertical scale was inverted.',
          ],
          correctIndex: 0,
          whyGood: 'You distinguished visual curve smoothing from exact linear interpolation.',
          checkNext: [
            'Calculations use straight-line interpolation; hand-drawn curves may differ slightly.',
          ],
        },
      },
    ],
  })),

  // ================= LEVEL 3 =================
  ...[
    { id: 'l3-compare-dist', title: '1. Comparing Two Distributions', route: '/compare/distribution-comparison', ds: 'fixture-r1', task: 'Compare Fixture R1 against Fixture C1 and test how swapping A and B reverses the automatic statements.' },
    { id: 'l3-compare-ogive', title: '2. Comparing Cumulative Curves (%)', route: '/compare/distribution-comparison', ds: 'fixture-g1', task: 'Compare G1 (N = 40) against G3 (N = 50) with Cumulative Percentage turned ON so unequal totals compare fairly.' },
    { id: 'l3-percentiles', title: '3. Percentiles & Deciles', route: '/explore/reading-ogives', ds: 'sample-exam-scores', task: 'Compute the 10th, 50th and 90th percentiles and inspect the groupedPercentile formula trace.' },
    { id: 'l3-iqr-spread', title: '4. Spread & Consistency', route: '/compare/distribution-comparison', ds: 'fixture-r1', task: 'Check why consistency requires both IQR and standard deviation to agree before claiming one group is more consistent.' },
    { id: 'l3-box-plots', title: '5. Box-and-Whisker Analysis', route: '/compare/box-plot-explorer', ds: 'sample-heights', task: 'Animate the five-number box plot construction and compare halves-exclusive with position p(n+1).' },
    { id: 'l3-skewness', title: '6. Symmetry & Bowley Skewness', route: '/explore/reading-ogives', ds: 'fixture-pos-skewed', task: 'Compare the Positively Skewed, Symmetrical and Negatively Skewed fixtures and observe Bowley’s coefficient sign.' },
    { id: 'l3-density', title: '7. Frequency Density & Unequal Widths', route: '/explore/graph-lab', ds: 'sample-ages', task: 'Open the Age Outreach dataset in Graph Lab and inspect why the 48–68 class uses frequency density.' },
    { id: 'l3-variability', title: '8. Variance & Standard Deviation', route: '/calculate/raw-calculator', ds: 'fixture-r1', task: 'Switch between Population (÷ N) and Sample (÷ (N−1)) SD and read the two-pass deviation trace.' },
    { id: 'l3-adv-interp', title: '9. Advanced WAEC Interpretation', route: '/compare/distribution-comparison', ds: 'fixture-r1', task: 'Complete the Comparison Claims evaluator below by selecting only statistically supported statements.' },
    { id: 'l3-challenge', title: '10. Synthesis & Error Audit', route: '/practise/find-the-mistake', ds: 'fixture-g1', task: 'Diagnose calculation traps in the Find the Mistake Lab.' },
  ].map((item): LessonDef => ({
    id: item.id,
    level: 3,
    tierLabel: item.id === 'l3-challenge' ? '🟣 Challenge' : '🟡 WAEC Level',
    title: item.title,
    objectives: [
      `Apply WAEC-standard reasoning to ${item.title.replace(/^\d+\.\s*/, '')}.`,
      'Evaluate statistical claims strictly from computed evidence.',
    ],
    estimatedMinutes: 15,
    steps: [
      {
        id: `${item.id}-s1`,
        type: 'explain',
        title: `WAEC Analysis Guide: ${item.title.replace(/^\d+\.\s*/, '')}`,
        body: 'In WAEC and IGCSE questions, always support every comparison with exact numbers and units, state whether grouped figures are estimates, and never confuse a higher average with greater consistency.',
        glossaryTerms: ['Consistency', 'Bowley skewness', 'Standard deviation', 'Frequency density'],
      },
      {
        id: `${item.id}-s2`,
        type: 'interactive',
        title: 'Guided Comparison & Tool Investigation',
        widgetId: item.id === 'l3-adv-interp' || item.id === 'l3-compare-dist' ? 'comparison-claims' : 'guided-tool-task',
        toolRoute: item.route,
        datasetId: item.ds,
        taskPrompt: item.task,
      },
      {
        id: `${item.id}-c1`,
        type: 'check',
        title: 'WAEC-Level Check',
        check: {
          id: `${item.id}-q1`,
          context: 'Transport',
          prompt: 'Bus Route A has median 23.5 min and SD 8.42 min; Route B has median 25.5 min and SD 3.04 min (both IQR 12 vs 5). Which interpretation is sound?',
          options: [
            'Route A is faster on average (lower median 23.5 min), while Route B is more consistent (smaller IQR 5 and SD 3.04 min).',
            'Route A is more consistent because its minimum time is lower.',
            'Route B is faster because its standard deviation is smaller.',
            'Both routes are equally reliable because n = 10 for each.',
          ],
          correctIndex: 0,
          whyGood: 'You separated central tendency (speed) from spread (consistency).',
          checkNext: [
            'Lower median/mean indicates shorter typical travel time.',
            'Smaller IQR and SD together indicate predictable, consistent journey times.',
          ],
        },
      },
    ],
  })),
];
