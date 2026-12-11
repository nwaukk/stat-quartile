export type ModuleStatus = 'Working' | 'Planned';

export type ModuleGroup =
  | 'Home'
  | 'Learn'
  | 'Explore'
  | 'Calculate'
  | 'Compare'
  | 'Teach'
  | 'Practise'
  | 'Library'
  | 'System';

export interface AppModule {
  id: string;
  title: string;
  group: ModuleGroup;
  level: 'Foundation' | 'Standard' | 'WAEC' | 'Tool' | 'System';
  status: ModuleStatus;
  purpose: string;
  route: string;
  iconName: string;
}

export const MODULE_REGISTER: AppModule[] = [
  // Home
  {
    id: 'dashboard',
    title: 'Dashboard',
    group: 'Home',
    level: 'Tool',
    status: 'Working',
    purpose: 'Overview of your learning path, recent modules, bookmarks and active dataset.',
    route: '/',
    iconName: 'LayoutDashboard',
  },
  {
    id: 'learning-path',
    title: 'Learning Path',
    group: 'Home',
    level: 'Tool',
    status: 'Working',
    purpose: 'Structured progression across Foundation, Standard and WAEC-level statistics lessons.',
    route: '/learning-path',
    iconName: 'Route',
  },

  // Learn
  {
    id: 'intro-statistics',
    title: 'Introduction to Statistics',
    group: 'Learn',
    level: 'Foundation',
    status: 'Working',
    purpose: 'Explore qualitative vs quantitative data, discrete vs continuous variables, and sampling.',
    route: '/learn/intro-statistics',
    iconName: 'BookOpen',
  },
  {
    id: 'data-and-frequency',
    title: 'Data & Frequency Distributions',
    group: 'Learn',
    level: 'Foundation',
    status: 'Working',
    purpose: 'Sort raw data, tally observations and group numbers into clean frequency tables.',
    route: '/learn/data-and-frequency',
    iconName: 'Table2',
  },
  {
    id: 'understanding-graphs',
    title: 'Understanding Statistical Graphs',
    group: 'Learn',
    level: 'Foundation',
    status: 'Working',
    purpose: 'Compare all graph types, when to use each one, and how to avoid common plotting errors.',
    route: '/learn/understanding-graphs',
    iconName: 'BarChart3',
  },
  {
    id: 'level-2-lessons',
    title: 'Level 2: Standard Lessons',
    group: 'Learn',
    level: 'Standard',
    status: 'Working',
    purpose: 'Master scales, ogives, quartiles, IQR and grouped calculations with guided tasks.',
    route: '/learn/level-2-lessons',
    iconName: 'GraduationCap',
  },
  {
    id: 'level-3-lessons',
    title: 'Level 3: WAEC & Challenge',
    group: 'Learn',
    level: 'WAEC',
    status: 'Working',
    purpose: 'Compare distributions, judge skewness, interpret box plots and evaluate statistical claims.',
    route: '/learn/level-3-lessons',
    iconName: 'Award',
  },

  // Explore
  {
    id: 'scale-lab',
    title: 'Graph Scale Laboratory',
    group: 'Explore',
    level: 'Standard',
    status: 'Working',
    purpose: 'Test axis scales on graph paper, see animated construction and tackle scale challenges.',
    route: '/explore/scale-lab',
    iconName: 'Grid3x3',
  },
  {
    id: 'graph-lab',
    title: 'Graph Construction Lab',
    group: 'Explore',
    level: 'Tool',
    status: 'Working',
    purpose: 'Build interactive bar charts, histograms, pie charts, line graphs, polygons and scatter plots.',
    route: '/explore/graph-lab',
    iconName: 'LineChart',
  },
  {
    id: 'cumulative-explorer',
    title: 'Cumulative Frequency Explorer',
    group: 'Explore',
    level: 'Standard',
    status: 'Working',
    purpose: 'See running totals build row by row and compare less-than, more-than and combined ogives.',
    route: '/explore/cumulative-explorer',
    iconName: 'TrendingUp',
  },
  {
    id: 'ogive-lab',
    title: 'Ogive Laboratory',
    group: 'Explore',
    level: 'Standard',
    status: 'Working',
    purpose: 'Step through ogive construction with unequal class widths, smooth mode and boundary rules.',
    route: '/explore/ogive-lab',
    iconName: 'Activity',
  },
  {
    id: 'reading-ogives',
    title: 'Reading Ogives & Percentiles',
    group: 'Explore',
    level: 'Standard',
    status: 'Working',
    purpose: 'Read median, Q1, Q3, IQR and percentiles on an ogive with automated Bowley skewness notes.',
    route: '/explore/reading-ogives',
    iconName: 'Crosshair',
  },

  // Calculate
  {
    id: 'raw-calculator',
    title: 'Raw Data Calculator',
    group: 'Calculate',
    level: 'Tool',
    status: 'Working',
    purpose: 'Compute exact mean, median, mode, quartiles, IQR, variance and SD with step-by-step KaTeX traces.',
    route: '/calculate/raw-calculator',
    iconName: 'Calculator',
  },
  {
    id: 'grouped-calculator',
    title: 'Grouped Data Calculator',
    group: 'Calculate',
    level: 'Tool',
    status: 'Working',
    purpose: 'Calculate estimated grouped averages, quartiles, mode and spread with highlighted table cells.',
    route: '/calculate/grouped-calculator',
    iconName: 'Sigma',
  },

  // Compare
  {
    id: 'box-plot-explorer',
    title: 'Box-and-Whisker Explorer',
    group: 'Compare',
    level: 'WAEC',
    status: 'Working',
    purpose: 'Construct box plots from the five-number summary, test quartile methods and inspect outliers.',
    route: '/compare/box-plot-explorer',
    iconName: 'AlignHorizontalDistributeCenter',
  },
  {
    id: 'distribution-comparison',
    title: 'Distribution Comparison Lab',
    group: 'Compare',
    level: 'WAEC',
    status: 'Working',
    purpose: 'Compare two datasets side by side using cumulative percentages, polygons, box plots and commentary.',
    route: '/compare/distribution-comparison',
    iconName: 'GitCompareArrows',
  },

  // Teach
  {
    id: 'teaching-board',
    title: 'Teaching Whiteboard',
    group: 'Teach',
    level: 'Tool',
    status: 'Working',
    purpose: 'Multi-page classroom whiteboard with pen, highlighter, shapes, text and PNG export.',
    route: '/teach/teaching-board',
    iconName: 'PenTool',
  },
  {
    id: 'pdf-library',
    title: 'PDF Workspace & Split Screen',
    group: 'Teach',
    level: 'Tool',
    status: 'Working',
    purpose: 'Open past papers or worksheets locally, annotate pages and work side by side with any graph.',
    route: '/teach/pdf-library',
    iconName: 'FileText',
  },
  {
    id: 'teacher-workspace',
    title: "Teacher's Workspace",
    group: 'Teach',
    level: 'Tool',
    status: 'Working',
    purpose: 'Prepare demonstrations, mask answers globally, use a graph curtain and generate practice sets.',
    route: '/teach/teacher-workspace',
    iconName: 'Presentation',
  },
  {
    id: 'presentation-mode',
    title: 'Presentation Mode',
    group: 'Teach',
    level: 'Tool',
    status: 'Working',
    purpose: 'Full-screen classroom projection mode with high contrast, keyboard shortcuts and auto-hiding cursor.',
    route: '/teach/presentation-mode',
    iconName: 'MonitorPlay',
  },

  // Practise
  {
    id: 'practice-questions',
    title: 'Practice Question Bank',
    group: 'Practise',
    level: 'WAEC',
    status: 'Working',
    purpose: 'Solve scenario-based Nigerian-context questions with hints, automatic marking and revision tracking.',
    route: '/practise/practice-questions',
    iconName: 'ClipboardCheck',
  },
  {
    id: 'construction-challenge',
    title: 'Graph Construction Challenge',
    group: 'Practise',
    level: 'Standard',
    status: 'Working',
    purpose: 'Choose scales, label axes, plot snapped coordinates on graph paper and interpret the finished chart.',
    route: '/practise/construction-challenge',
    iconName: 'Compass',
  },
  {
    id: 'find-the-mistake',
    title: 'Find the Mistake Lab',
    group: 'Practise',
    level: 'Standard',
    status: 'Working',
    purpose: 'Spot twelve classic statistical and graphing errors injected live into real calculations.',
    route: '/practise/find-the-mistake',
    iconName: 'SearchCheck',
  },

  // Library
  {
    id: 'datasets',
    title: 'Datasets & Importer',
    group: 'Library',
    level: 'Tool',
    status: 'Working',
    purpose: 'Browse Nigerian sample datasets, generate seeded distributions, or import CSV and spreadsheet data.',
    route: '/library/datasets',
    iconName: 'Database',
  },
  {
    id: 'formula-reference',
    title: 'Formula Reference',
    group: 'Library',
    level: 'Tool',
    status: 'Working',
    purpose: 'Searchable statistical formulas with symbol meanings and live worked examples from the engine.',
    route: '/library/formula-reference',
    iconName: 'FunctionSquare',
  },
  {
    id: 'glossary',
    title: 'Statistical Glossary',
    group: 'Library',
    level: 'Tool',
    status: 'Working',
    purpose: 'Over 60 plain-language statistical definitions, examples and cross-references.',
    route: '/library/glossary',
    iconName: 'BookMarked',
  },
  {
    id: 'saved-work',
    title: 'Saved Work & Reports',
    group: 'Library',
    level: 'Tool',
    status: 'Working',
    purpose: 'Build print-ready teaching reports and export or restore complete JSON workspace backups.',
    route: '/library/saved-work',
    iconName: 'FolderArchive',
  },

  // System
  {
    id: 'settings',
    title: 'Settings & Themes',
    group: 'System',
    level: 'System',
    status: 'Working',
    purpose: 'Configure themes, display sizes, layout presets, quartile conventions and rounding precision.',
    route: '/system/settings',
    iconName: 'SlidersHorizontal',
  },
  {
    id: 'diagnostics',
    title: 'Diagnostics & Self-Test',
    group: 'System',
    level: 'System',
    status: 'Working',
    purpose: 'Inspect viewport metrics, storage health, automated mathematical Self-Tests and Teacher Guide.',
    route: '/system/diagnostics',
    iconName: 'Stethoscope',
  },
];

export const MODULE_GROUPS: ModuleGroup[] = [
  'Home',
  'Learn',
  'Explore',
  'Calculate',
  'Compare',
  'Teach',
  'Practise',
  'Library',
  'System',
];

export function getModuleById(id: string): AppModule | undefined {
  return MODULE_REGISTER.find((m) => m.id === id);
}

export function getModuleByRoute(pathname: string): AppModule | undefined {
  return MODULE_REGISTER.find((m) => m.route === pathname);
}
