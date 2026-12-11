export type DatasetKind = 'raw' | 'discrete' | 'grouped' | 'categorical' | 'paired';
export type BoundaryRule = 'lower-inclusive' | 'upper-inclusive';
export type QuartileMethod =
  | 'halves-exclusive'
  | 'halves-inclusive'
  | 'position-n-plus-1'
  | 'position-n-minus-1';

export type SpreadMode = 'population' | 'sample';

export interface ClassRow {
  id: string;
  lowerLimit: number;
  upperLimit: number;
  frequency: number;
}

export interface Dataset {
  id: string;
  name: string;
  description: string;
  kind: DatasetKind;
  variableName: string;
  unit?: string;
  context?: string;
  origin: 'user' | 'sample' | 'generated';
  linkedRawId?: string;
  values?: number[];
  valueFrequencies?: { value: number; frequency: number }[];
  classes?: ClassRow[];
  categories?: { label: string; frequency: number }[];
  pairs?: { x: number; y: number }[];
  boundaryRule: BoundaryRule;
  createdAt: string;
  updatedAt: string;
}

export interface CalcStep {
  label: string;
  formula: string;
  substituted?: string;
  value?: number | string;
  note?: string;
  highlightRowIndex?: number;
  highlightColumn?: string;
}

export interface Traced<T> {
  value: T;
  steps: CalcStep[];
  exactness: 'exact' | 'estimated';
}

export interface NormalisedClass {
  id: string;
  index: number;
  label: string;
  lowerLimit: number;
  upperLimit: number;
  lowerBoundary: number;
  upperBoundary: number;
  width: number;
  midpoint: number;
  frequency: number;
}

export interface FrequencyTableRow extends NormalisedClass {
  relativeFrequency: number;
  percentage: number;
  frequencyDensity: number;
  lessThanCF: number;
  moreThanCF: number;
  fx: number;
  fx2: number;
}

export interface FrequencyTableResult {
  rows: FrequencyTableRow[];
  totalFrequency: number;
  gap: number;
  hasUnequalWidths: boolean;
  sumFx: number;
  sumFx2: number;
}

export interface ValidationIssue {
  field?: string;
  row?: number;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

export interface QuartileResult {
  q1: Traced<number>;
  median: Traced<number>;
  q3: Traced<number>;
  iqr: Traced<number>;
  method: QuartileMethod;
}

export interface RawSummary {
  count: number;
  sortedValues: number[];
  sum: Traced<number>;
  mean: Traced<number>;
  median: Traced<number>;
  modes: Traced<number[] | 'no mode'>;
  range: Traced<number>;
  min: number;
  max: number;
  q1: Traced<number>;
  q2: Traced<number>;
  q3: Traced<number>;
  iqr: Traced<number>;
  variance: Traced<number | null>;
  sd: Traced<number | null>;
  spreadMode: SpreadMode;
  quartileMethod: QuartileMethod;
  bowleySkewness: Traced<number | null>;
  skewInterpretation: string;
  outliers?: number[];
}

export interface GroupedSummary {
  totalFrequency: number;
  mean: Traced<number>;
  median: Traced<number>;
  q1: Traced<number>;
  q3: Traced<number>;
  iqr: Traced<number>;
  approxRange: Traced<number>;
  minBoundary: number;
  maxBoundary: number;
  modalClassLabel: string;
  modalClassIndex: number;
  mode: Traced<number | 'not defined'>;
  variance: Traced<number | null>;
  sd: Traced<number | null>;
  spreadMode: SpreadMode;
  bowleySkewness: Traced<number | null>;
  skewInterpretation: string;
}

export interface Point2D {
  x: number;
  y: number;
  label?: string;
  classIndex?: number;
}

export interface PieSector {
  label: string;
  frequency: number;
  proportion: number;
  percentage: number;
  angle: number;
  roundedAngle: number;
  startAngle: number;
  endAngle: number;
  colourIndex: number;
}

export interface PieChartResult {
  sectors: PieSector[];
  totalFrequency: number;
  roundedSum: number;
  sumMismatch: boolean;
}

export type ScaleVerdict =
  | 'Suitable'
  | 'Fits but wasteful'
  | 'Too cramped, scale too large'
  | 'Does not fit, scale too small'
  | 'Awkward step';

export interface ScaleAssessment {
  verdict: ScaleVerdict;
  explanation: string;
  axisMin: number;
  axisMax: number;
  coverageRatio: number;
  isNiceStep: boolean;
  recommendedStart: number;
  recommendedStep: number;
}

export type GraphTypeId =
  | 'bar-chart'
  | 'histogram'
  | 'pie-chart'
  | 'line-graph'
  | 'frequency-polygon'
  | 'less-than-ogive'
  | 'more-than-ogive'
  | 'combined-ogive'
  | 'box-plot'
  | 'scatter-graph';

export interface AxisConfig {
  min: number;
  max: number;
  majorStep: number;
  minorDivisions: number;
  label: string;
  auto: boolean;
}

export interface GraphBar {
  id: string;
  x1: number;
  x2: number;
  y: number;
  label: string;
  value: number;
  colourIndex: number;
  editableIndex?: number;
  meta?: Record<string, string | number>;
}

export interface GraphPoint {
  id: string;
  x: number;
  y: number;
  label?: string;
  seriesIndex: number;
  editableIndex?: number;
  radius?: number;
}

export interface GraphPolyline {
  id: string;
  points: GraphPoint[];
  seriesIndex: number;
  label: string;
  dashed?: boolean;
  smooth?: boolean;
}

export interface GraphGuide {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  colourIndex: number;
  dashed?: boolean;
}

export interface GraphBoxPlotItem {
  id: string;
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  outliers?: number[];
  yCenter: number;
  height: number;
  colourIndex: number;
  exactness: 'exact' | 'estimated';
}

export interface GraphShadedRegion {
  id: string;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  label?: string;
  colourIndex: number;
}

export interface GraphModel {
  type: GraphTypeId;
  title: string;
  subtitle?: string;
  xAxis: AxisConfig;
  yAxis: AxisConfig;
  isCategoricalX?: boolean;
  xCategories?: string[];
  bars?: GraphBar[];
  polylines?: GraphPolyline[];
  points?: GraphPoint[];
  sectors?: PieSector[];
  guides?: GraphGuide[];
  boxPlots?: GraphBoxPlotItem[];
  shadedRegions?: GraphShadedRegion[];
  notes: string[];
  warnings: string[];
  tableRows: { label: string; values: Record<string, string | number> }[];
}
