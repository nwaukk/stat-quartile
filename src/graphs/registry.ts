import type { GraphTypeId } from '../engine/types';

export interface GraphMeta {
  id: GraphTypeId;
  label: string;
  purpose: string;
  dataRequired: string;
  whenToUse: string;
  construction: string[];
  components: string[];
  realLifeUse: string;
  commonMistakes: string;
}

export const GRAPH_REGISTRY: GraphMeta[] = [
  {
    id: 'bar-chart',
    label: 'Bar Chart',
    purpose: 'Compare frequencies or quantities across distinct categories or discrete values using separated bars.',
    dataRequired: 'Categorical data or discrete numerical values (up to 30 distinct values).',
    whenToUse: 'Use when items fall into separate groups (e.g. favourite subjects, months, shoe sizes).',
    construction: [
      'Draw horizontal and vertical axes; start the frequency axis at zero.',
      'Space bars evenly with clear gaps between them.',
      'Make every bar the same width and height proportional to frequency.',
    ],
    components: ['Title', 'Category axis', 'Zero-based frequency axis', 'Equal-width separated bars'],
    realLifeUse: 'Comparing monthly shop sales in naira or the number of pupils in each school house.',
    commonMistakes: 'Starting the vertical axis above zero (exaggerates differences) or drawing bars touching like a histogram.',
  },
  {
    id: 'histogram',
    label: 'Histogram',
    purpose: 'Display the frequency distribution of continuous grouped data where bar area is proportional to frequency.',
    dataRequired: 'Grouped continuous class intervals with class boundaries.',
    whenToUse: 'Use for continuous measurements grouped into classes (scores, heights, waiting times).',
    construction: [
      'Convert class limits to continuous class boundaries.',
      'If class widths are equal, plot frequency on the vertical axis; if widths differ, plot frequency density (f ÷ width).',
      'Draw adjacent rectangles from lower boundary to upper boundary with no gaps.',
    ],
    components: ['Continuous boundary axis', 'Frequency or frequency density axis', 'Adjacent rectangles'],
    realLifeUse: 'Examining the distribution of WAEC mock scores or clinic waiting times.',
    commonMistakes: 'Leaving gaps between bars, plotting class midpoints as edges, or using raw frequency instead of frequency density when class widths differ.',
  },
  {
    id: 'pie-chart',
    label: 'Pie Chart',
    purpose: 'Show how a total frequency is divided into proportional parts of a 360° circle.',
    dataRequired: 'Categorical, discrete or grouped frequencies with positive total N.',
    whenToUse: 'Use when showing percentage share or proportion out of the whole.',
    construction: [
      'Calculate total frequency N = Σf.',
      'Compute each sector angle: (f ÷ N) × 360°.',
      'Measure sectors cleanly with a protractor and label categories and percentages.',
    ],
    components: ['Circle sectors', 'Sector angles', 'Percentage labels and legend'],
    realLifeUse: 'Breaking down weekly household expenditure across food, transport, data and rent.',
    commonMistakes: 'Using percentages directly as degrees instead of multiplying by 3.6, or rounding angles silently so they no longer match the data.',
  },
  {
    id: 'line-graph',
    label: 'Line Graph',
    purpose: 'Track trends and changes over ordered categories (such as time) or paired measurements.',
    dataRequired: 'Ordered categories (e.g. months) or paired (x, y) data.',
    whenToUse: 'Use when the horizontal sequence is meaningful and consecutive points show a trend.',
    construction: [
      'Place ordered time or x-values along the horizontal axis.',
      'Plot each coordinate point carefully.',
      'Join consecutive points with straight line segments.',
    ],
    components: ['Ordered horizontal axis', 'Plotted points', 'Connecting line segments'],
    realLifeUse: 'Tracking monthly rainfall in Ibadan or daily maximum temperatures across a week.',
    commonMistakes: 'Using a line graph for unordered categories such as favourite fruits.',
  },
  {
    id: 'frequency-polygon',
    label: 'Frequency Polygon',
    purpose: 'Show the shape and peak of a frequency distribution by joining class midpoints.',
    dataRequired: 'Grouped or discrete frequency data.',
    whenToUse: 'Use when visualising distribution shape or overlaying two distributions on one grid.',
    construction: [
      'Find the midpoint of each class: (lower boundary + upper boundary) ÷ 2.',
      'Plot (midpoint, frequency) — or frequency density when class widths differ.',
      'Close the polygon to zero one class width before the first midpoint and one class width after the last.',
    ],
    components: ['Midpoint vertices', 'Zero-frequency closing endpoints', 'Straight connecting segments'],
    realLifeUse: 'Comparing test score distributions between two classes on the same axes.',
    commonMistakes: 'Plotting at class limits instead of midpoints, or forgetting to close the polygon down to the horizontal axis.',
  },
  {
    id: 'less-than-ogive',
    label: 'Less-Than Ogive',
    purpose: 'Plot cumulative totals below each upper class boundary to read medians, quartiles and percentiles.',
    dataRequired: 'Grouped class intervals with cumulative frequencies.',
    whenToUse: 'Use to estimate medians, quartiles, IQR and the count or percentage below any threshold.',
    construction: [
      'Compute less-than cumulative frequency (running total).',
      'Anchor at (first lower boundary, 0).',
      'Plot (upper boundary, less-than CF) for each class and connect smoothly or with straight segments.',
    ],
    components: ['Upper boundary coordinates', 'Cumulative frequency axis', 'Ascending S-curve'],
    realLifeUse: 'Finding the pass mark exceeded by the top 25% of candidates in a mock exam.',
    commonMistakes: 'Plotting against midpoints or lower boundaries instead of upper boundaries, or plotting ordinary frequency instead of cumulative frequency.',
  },
  {
    id: 'more-than-ogive',
    label: 'More-Than Ogive',
    purpose: 'Plot cumulative totals equal to or exceeding each lower class boundary.',
    dataRequired: 'Grouped class intervals with more-than cumulative frequencies.',
    whenToUse: 'Use when questions ask how many observations are at least a given value, or combine with less-than to find the median.',
    construction: [
      'Compute more-than cumulative frequencies starting from total N down to the last class frequency.',
      'Plot (lower boundary, more-than CF) for every class.',
      'End at (last upper boundary, 0).',
    ],
    components: ['Lower boundary coordinates', 'Descending cumulative curve', 'End anchor at zero'],
    realLifeUse: 'Determining how many dispatch deliveries took 30 minutes or longer.',
    commonMistakes: 'Plotting against upper boundaries instead of lower boundaries or confusing ascending and descending totals.',
  },
  {
    id: 'combined-ogive',
    label: 'Combined Ogives',
    purpose: 'Plot less-than and more-than ogives together so their intersection reveals the median.',
    dataRequired: 'Grouped continuous or integer-gap class intervals.',
    whenToUse: 'Use to verify the median visually at the intersection (median, N/2).',
    construction: [
      'Draw the less-than ogive from (L₁, 0) up to (Uₖ, N).',
      'Draw the more-than ogive from (L₁, N) down to (Uₖ, 0) on the same axes.',
      'Read the horizontal coordinate where the two curves cross.',
    ],
    components: ['Less-than curve', 'More-than curve', 'Intersection guide at N/2'],
    realLifeUse: 'Teaching why the median divides total frequency into two equal halves.',
    commonMistakes: 'Using different vertical scales for the two curves or shifting one curve by half a class width.',
  },
  {
    id: 'box-plot',
    label: 'Box-and-Whisker Plot',
    purpose: 'Summarise centre, middle-50% spread (IQR), range and skewness from five key numbers.',
    dataRequired: 'Raw, discrete or grouped numerical dataset.',
    whenToUse: 'Use to inspect spread and skewness quickly or compare multiple distributions side by side.',
    construction: [
      'Compute minimum, Q₁, median (Q₂), Q₃ and maximum.',
      'Draw a box from Q₁ to Q₃ with a vertical line inside at the median.',
      'Extend whiskers from Q₁ down to minimum and from Q₃ up to maximum.',
    ],
    components: ['Lower whisker (Min)', 'Box (Q₁ to Q₃)', 'Median line (Q₂)', 'Upper whisker (Max)'],
    realLifeUse: 'Comparing journey time consistency across two transport routes.',
    commonMistakes: 'Treating the median line as the mean, or assuming grouped box plots are exact rather than estimated.',
  },
  {
    id: 'scatter-graph',
    label: 'Scatter Graph',
    purpose: 'Visualise the relationship between two paired numerical measurements.',
    dataRequired: 'Paired (x, y) data.',
    whenToUse: 'Use to check whether two variables increase together, decrease together, or show no pattern.',
    construction: [
      'Choose sensible scales for both the x and y axes.',
      'Plot each (x, y) observation as an independent marker.',
      'Do not connect points sequentially like a line graph.',
    ],
    components: ['Independent numerical axes', 'Individual coordinate markers'],
    realLifeUse: 'Inspecting study hours against mathematics test scores.',
    commonMistakes: 'Connecting scattered points in order, or swapping x and y coordinates inconsistently.',
  },
];

export function getGraphMeta(id: GraphTypeId): GraphMeta {
  return GRAPH_REGISTRY.find((g) => g.id === id) ?? GRAPH_REGISTRY[0];
}
