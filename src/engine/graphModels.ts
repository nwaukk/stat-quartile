import { ogiveIntersection, ogivePoints } from './cumulative';
import { FLOAT_TOLERANCE, formatNumber } from './format';
import { buildFrequencyTable } from './frequency';
import { groupedSummary } from './groupedStats';
import { rawSummary } from './rawStats';
import { niceStepSeries } from './scaleAssess';
import { traced } from './trace';
import type {
  AxisConfig,
  CalcStep,
  Dataset,
  DatasetKind,
  GraphBar,
  GraphBoxPlotItem,
  GraphModel,
  GraphPoint,
  GraphTypeId,
  PieChartResult,
  PieSector,
  QuartileMethod,
  Traced,
} from './types';

export interface GraphCompatibility {
  compatible: boolean;
  reason?: string;
  recommended?: GraphTypeId;
  note?: string;
}

export function checkGraphCompatibility(type: GraphTypeId, dataset: Dataset): GraphCompatibility {
  const k: DatasetKind = dataset.kind;

  switch (type) {
    case 'bar-chart':
      if (k === 'raw') {
        const distinct = new Set(dataset.values ?? []).size;
        if (distinct <= 30 && distinct > 0) {
          return { compatible: true, note: `Counts of ${distinct} distinct values.` };
        }
        return {
          compatible: false,
          reason: 'Raw data has more than 30 distinct values or is empty; group it first or use a histogram.',
          recommended: 'histogram',
        };
      }
      if (k === 'discrete' || k === 'categorical') return { compatible: true };
      if (k === 'grouped') {
        return {
          compatible: false,
          reason: 'Bar charts are for discrete or categorical data. Use a histogram for grouped continuous intervals.',
          recommended: 'histogram',
        };
      }
      return {
        compatible: false,
        reason: 'Paired (x, y) data is best shown on a scatter graph or line graph.',
        recommended: 'scatter-graph',
      };

    case 'histogram':
      if (k === 'grouped') return { compatible: true };
      if (k === 'raw') {
        return {
          compatible: false,
          reason: 'Group this raw dataset into class intervals first to draw a histogram.',
          recommended: 'bar-chart',
        };
      }
      if (k === 'discrete') {
        return {
          compatible: false,
          reason: 'Discrete values have gaps between them; use a bar chart instead of a histogram.',
          recommended: 'bar-chart',
        };
      }
      return {
        compatible: false,
        reason: 'Histograms require grouped numerical intervals.',
        recommended: k === 'categorical' ? 'bar-chart' : 'scatter-graph',
      };

    case 'pie-chart':
      if (k === 'discrete' || k === 'grouped' || k === 'categorical') return { compatible: true };
      if (k === 'raw') {
        return {
          compatible: false,
          reason: 'Group raw data or tally distinct values first before making a pie chart.',
          recommended: 'bar-chart',
        };
      }
      return {
        compatible: false,
        reason: 'Pie charts show parts of a whole frequency total, not paired (x, y) coordinates.',
        recommended: 'scatter-graph',
      };

    case 'line-graph':
      if (k === 'paired' || k === 'categorical') return { compatible: true };
      return {
        compatible: false,
        reason: 'Line graphs require paired (x, y) data or ordered categories (such as months).',
        recommended: k === 'grouped' ? 'frequency-polygon' : 'bar-chart',
      };

    case 'frequency-polygon':
      if (k === 'grouped' || k === 'discrete') return { compatible: true };
      if (k === 'raw') {
        return {
          compatible: false,
          reason: 'Group raw data into class intervals first to plot a frequency polygon.',
          recommended: 'box-plot',
        };
      }
      return {
        compatible: false,
        reason: 'Frequency polygons require grouped or discrete frequency distributions.',
        recommended: k === 'categorical' ? 'bar-chart' : 'line-graph',
      };

    case 'less-than-ogive':
    case 'more-than-ogive':
    case 'combined-ogive':
      if (k === 'grouped') return { compatible: true };
      if (k === 'discrete') {
        return {
          compatible: false,
          reason: 'Discrete data jumps at whole values, so use a cumulative step graph instead of a continuous ogive.',
          recommended: 'bar-chart',
        };
      }
      if (k === 'raw') {
        return {
          compatible: false,
          reason: 'Group raw data into class intervals first to construct an ogive.',
          recommended: 'box-plot',
        };
      }
      return {
        compatible: false,
        reason: 'Ogives require grouped numerical class intervals.',
        recommended: k === 'categorical' ? 'bar-chart' : 'line-graph',
      };

    case 'box-plot':
      if (k === 'raw' || k === 'discrete' || k === 'grouped') return { compatible: true };
      return {
        compatible: false,
        reason: 'Box plots require numerical data with quartiles (raw, discrete or grouped).',
        recommended: k === 'categorical' ? 'bar-chart' : 'scatter-graph',
      };

    case 'scatter-graph':
      if (k === 'paired') return { compatible: true };
      return {
        compatible: false,
        reason: 'Scatter graphs require paired (x, y) measurements.',
        recommended: k === 'grouped' ? 'histogram' : 'bar-chart',
      };
  }
}

export function generateTicks(min: number, max: number, majorStep?: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const step = majorStep && majorStep > 0 ? majorStep : niceStepSeries(max - min, 8);
  const ticks: number[] = [];
  const startIdx = Math.ceil((min - FLOAT_TOLERANCE) / step);
  const endIdx = Math.floor((max + FLOAT_TOLERANCE) / step);
  for (let i = startIdx; i <= endIdx && ticks.length < 100; i++) {
    const val = Number((i * step).toFixed(10));
    ticks.push(Object.is(val, -0) ? 0 : val);
  }
  return ticks;
}

export function pieSectors(
  items: { label: string; frequency: number }[],
): Traced<PieChartResult> {
  const totalFrequency = items.reduce((s, it) => s + Math.max(0, it.frequency), 0);
  if (totalFrequency <= 0 || items.length === 0) {
    return traced(
      { sectors: [], totalFrequency: 0, roundedSum: 0, sumMismatch: false },
      [{ label: 'Empty pie data', formula: '\\theta = \\frac{f}{N} \\times 360^\\circ', value: 0 }],
      'exact',
    );
  }

  let runningAngle = 0;
  let roundedSum = 0;
  const sectors: PieSector[] = items.map((it, idx) => {
    const proportion = it.frequency / totalFrequency;
    const percentage = proportion * 100;
    const angle = proportion * 360;
    const roundedAngle = Math.round(angle * 10) / 10;
    roundedSum += Math.round(angle);
    const startAngle = runningAngle;
    const endAngle = runningAngle + angle;
    runningAngle = endAngle;
    return {
      label: it.label,
      frequency: it.frequency,
      proportion,
      percentage,
      angle,
      roundedAngle,
      startAngle,
      endAngle,
      colourIndex: idx % 6,
    };
  });

  const sumMismatch = Math.abs(roundedSum - 360) > 0;
  const steps: CalcStep[] = [
    {
      label: 'Calculate total frequency N',
      formula: 'N = \\sum f',
      value: totalFrequency,
    },
    {
      label: 'Calculate sector angle for each slice',
      formula: '\\theta_i = \\frac{f_i}{N} \\times 360^\\circ',
      substituted: sectors.map((s) => `${s.label}: ${formatNumber(s.angle, 1)}°`).join('; '),
      value: `${formatNumber(runningAngle, 1)}°`,
      note: sumMismatch ? `Note: rounded whole-degree angles sum to ${roundedSum}° instead of 360° due to rounding.` : undefined,
    },
  ];

  return traced({ sectors, totalFrequency, roundedSum, sumMismatch }, steps, 'exact');
}

export interface GraphBuildOptions {
  title?: string;
  xLabel?: string;
  yLabel?: string;
  xAxisOverride?: Partial<AxisConfig>;
  yAxisOverride?: Partial<AxisConfig>;
  histogramUseDensity?: boolean;
  smoothOgive?: boolean;
  showOutliers?: boolean;
  quartileMethod?: QuartileMethod;
  barWidthRatio?: number;
}

function makeAxis(
  dataMin: number,
  dataMax: number,
  label: string,
  forceZero = false,
  override?: Partial<AxisConfig>,
): AxisConfig {
  const safeMin = forceZero && dataMin >= 0 ? 0 : dataMin;
  const rawSpan = Math.max(1e-6, dataMax - safeMin);
  const defaultStep = niceStepSeries(rawSpan, 6);
  const autoMin = forceZero && dataMin >= 0 ? 0 : Math.floor(safeMin / defaultStep) * defaultStep;
  let autoMax = Math.ceil(dataMax / defaultStep) * defaultStep;
  if (autoMax <= autoMin) autoMax = autoMin + defaultStep;

  return {
    min: override && override.auto === false && override.min !== undefined ? override.min : autoMin,
    max: override && override.auto === false && override.max !== undefined ? override.max : autoMax,
    majorStep: override && override.majorStep && override.majorStep > 0 ? override.majorStep : defaultStep,
    minorDivisions: override?.minorDivisions && override.minorDivisions >= 1 ? override.minorDivisions : 5,
    label: override?.label ?? label,
    auto: override?.auto ?? true,
  };
}

export function buildGraphModel(
  type: GraphTypeId,
  dataset: Dataset,
  options: GraphBuildOptions = {},
): GraphModel {
  const title = options.title || dataset.name;
  const varLabel = dataset.unit ? `${dataset.variableName} (${dataset.unit})` : dataset.variableName;

  if (type === 'bar-chart') {
    let items: { label: string; value: number; editableIndex?: number }[] = [];
    if (dataset.kind === 'categorical') {
      items = (dataset.categories ?? []).map((c, idx) => ({ label: c.label, value: c.frequency, editableIndex: idx }));
    } else if (dataset.kind === 'discrete') {
      items = [...(dataset.valueFrequencies ?? [])]
        .sort((a, b) => a.value - b.value)
        .map((r, idx) => ({ label: String(r.value), value: r.frequency, editableIndex: idx }));
    } else if (dataset.kind === 'raw') {
      const counts = new Map<number, number>();
      for (const v of dataset.values ?? []) counts.set(v, (counts.get(v) ?? 0) + 1);
      items = [...counts.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([val, freq]) => ({ label: String(val), value: freq }));
    }

    const maxY = Math.max(1, ...items.map((it) => it.value));
    const yAxis = makeAxis(0, maxY, options.yLabel ?? 'Frequency', true, options.yAxisOverride);
    const warnings: string[] = [];
    if (yAxis.min > 0) {
      warnings.push('Bars should start at zero, otherwise the differences look bigger than they are.');
    }

    const ratio = Math.max(0.3, Math.min(0.85, options.barWidthRatio ?? 0.65));
    const bars: GraphBar[] = items.map((it, idx) => ({
      id: `bar-${idx}`,
      x1: idx + (1 - ratio) / 2,
      x2: idx + 1 - (1 - ratio) / 2,
      y: it.value,
      label: it.label,
      value: it.value,
      colourIndex: 0,
      editableIndex: it.editableIndex,
    }));

    return {
      type,
      title,
      xAxis: {
        min: 0,
        max: Math.max(1, items.length),
        majorStep: 1,
        minorDivisions: 1,
        label: options.xLabel ?? varLabel,
        auto: true,
      },
      yAxis,
      isCategoricalX: true,
      xCategories: items.map((i) => i.label),
      bars,
      notes: ['Separated bars show distinct categories or discrete values.'],
      warnings,
      tableRows: items.map((it) => ({
        label: it.label,
        values: { Category: it.label, Frequency: it.value },
      })),
    };
  }

  if (type === 'histogram') {
    const table = buildFrequencyTable(dataset.classes ?? []).value;
    const rows = table.rows;
    const useDensity = table.hasUnequalWidths || Boolean(options.histogramUseDensity);
    const heights = rows.map((r) => (useDensity ? r.frequencyDensity : r.frequency));
    const maxY = Math.max(1, ...heights);
    const minX = rows.length > 0 ? rows[0].lowerBoundary : 0;
    const maxX = rows.length > 0 ? rows[rows.length - 1].upperBoundary : 10;

    const xAxis = makeAxis(minX, maxX, options.xLabel ?? varLabel, false, options.xAxisOverride);
    const yAxis = makeAxis(
      0,
      maxY,
      options.yLabel ?? (useDensity ? 'Frequency density (f / h)' : 'Frequency'),
      true,
      options.yAxisOverride,
    );

    const bars: GraphBar[] = rows.map((r, idx) => ({
      id: `hist-${idx}`,
      x1: r.lowerBoundary,
      x2: r.upperBoundary,
      y: useDensity ? r.frequencyDensity : r.frequency,
      label: r.label,
      value: useDensity ? r.frequencyDensity : r.frequency,
      colourIndex: 0,
      editableIndex: idx,
      meta: { frequency: r.frequency, width: r.width, density: r.frequencyDensity },
    }));

    const notes: string[] = ['Adjacent bars with no gaps represent continuous class boundaries.'];
    if (table.hasUnequalWidths) {
      notes.push('Unequal class widths detected: bar height shows frequency density (f / width) so bar area is proportional to frequency.');
    }

    return {
      type,
      title,
      xAxis,
      yAxis,
      bars,
      notes,
      warnings: yAxis.min > 0 ? ['Vertical axis does not start at zero; bar heights may look distorted.'] : [],
      tableRows: rows.map((r) => ({
        label: r.label,
        values: {
          Class: r.label,
          Boundaries: `${formatNumber(r.lowerBoundary, 2)}–${formatNumber(r.upperBoundary, 2)}`,
          Width: formatNumber(r.width, 2),
          Frequency: r.frequency,
          Density: formatNumber(r.frequencyDensity, 3),
        },
      })),
    };
  }

  if (type === 'pie-chart') {
    let items: { label: string; frequency: number }[] = [];
    if (dataset.kind === 'grouped') {
      items = (dataset.classes ?? []).map((c) => ({ label: `${c.lowerLimit}–${c.upperLimit}`, frequency: c.frequency }));
    } else if (dataset.kind === 'discrete') {
      items = (dataset.valueFrequencies ?? []).map((r) => ({ label: String(r.value), frequency: r.frequency }));
    } else if (dataset.kind === 'categorical') {
      items = (dataset.categories ?? []).map((c) => ({ label: c.label, frequency: c.frequency }));
    }
    const pie = pieSectors(items).value;
    const warnings: string[] = [];
    if (pie.sumMismatch) {
      warnings.push(`Rounded whole-degree angles sum to ${pie.roundedSum}° instead of 360° (exact angles sum to 360°).`);
    }

    return {
      type,
      title,
      xAxis: { min: 0, max: 1, majorStep: 1, minorDivisions: 1, label: '', auto: true },
      yAxis: { min: 0, max: 1, majorStep: 1, minorDivisions: 1, label: '', auto: true },
      sectors: pie.sectors,
      notes: [`Total N = ${pie.totalFrequency}. Sector angle = (f / N) × 360°.`],
      warnings,
      tableRows: pie.sectors.map((s) => ({
        label: s.label,
        values: {
          Category: s.label,
          Frequency: s.frequency,
          Percent: `${formatNumber(s.percentage, 1)}%`,
          Angle: `${formatNumber(s.angle, 1)}°`,
        },
      })),
    };
  }

  if (type === 'frequency-polygon') {
    if (dataset.kind === 'discrete') {
      const sorted = [...(dataset.valueFrequencies ?? [])].sort((a, b) => a.value - b.value);
      const step = sorted.length > 1 ? sorted[1].value - sorted[0].value : 1;
      const pts: GraphPoint[] = [];
      if (sorted.length > 0) {
        pts.push({ id: 'poly-start', x: sorted[0].value - step, y: 0, seriesIndex: 0, label: 'Closing point' });
        sorted.forEach((r, idx) =>
          pts.push({ id: `poly-${idx}`, x: r.value, y: r.frequency, seriesIndex: 0, editableIndex: idx, label: `(${r.value}, ${r.frequency})` }),
        );
        pts.push({ id: 'poly-end', x: sorted[sorted.length - 1].value + step, y: 0, seriesIndex: 0, label: 'Closing point' });
      }
      const minX = pts.length > 0 ? pts[0].x : 0;
      const maxX = pts.length > 0 ? pts[pts.length - 1].x : 10;
      const maxY = Math.max(1, ...pts.map((p) => p.y));
      return {
        type,
        title,
        xAxis: makeAxis(minX, maxX, options.xLabel ?? varLabel, false, options.xAxisOverride),
        yAxis: makeAxis(0, maxY, options.yLabel ?? 'Frequency', true, options.yAxisOverride),
        polylines: [{ id: 'poly-line', points: pts, seriesIndex: 0, label: 'Frequency polygon' }],
        points: pts,
        notes: ['Closed to the horizontal axis at one step before the first value and one step after the last.'],
        warnings: [],
        tableRows: pts.map((p, i) => ({ label: String(i + 1), values: { x: p.x, y: p.y } })),
      };
    }

    const table = buildFrequencyTable(dataset.classes ?? []).value;
    const rows = table.rows;
    const useDensity = table.hasUnequalWidths;
    const pts: GraphPoint[] = [];
    if (rows.length > 0) {
      const firstW = rows[0].width;
      const lastW = rows[rows.length - 1].width;
      pts.push({
        id: 'poly-start',
        x: rows[0].midpoint - firstW,
        y: 0,
        seriesIndex: 0,
        label: `(${formatNumber(rows[0].midpoint - firstW, 2)}, 0)`,
      });
      rows.forEach((r, idx) => {
        const y = useDensity ? r.frequencyDensity : r.frequency;
        pts.push({
          id: `poly-${idx}`,
          x: r.midpoint,
          y,
          seriesIndex: 0,
          editableIndex: idx,
          label: `(${formatNumber(r.midpoint, 2)}, ${formatNumber(y, 2)})`,
        });
      });
      pts.push({
        id: 'poly-end',
        x: rows[rows.length - 1].midpoint + lastW,
        y: 0,
        seriesIndex: 0,
        label: `(${formatNumber(rows[rows.length - 1].midpoint + lastW, 2)}, 0)`,
      });
    }
    const minX = pts.length > 0 ? pts[0].x : 0;
    const maxX = pts.length > 0 ? pts[pts.length - 1].x : 10;
    const maxY = Math.max(1, ...pts.map((p) => p.y));

    const notes = ['Plotted at class midpoints and closed with zero-frequency endpoints.'];
    if (useDensity) {
      notes.push('Class widths differ, so frequency density (f / h) is plotted.');
    }

    return {
      type,
      title,
      xAxis: makeAxis(minX, maxX, options.xLabel ?? `${varLabel} (Midpoints)`, false, options.xAxisOverride),
      yAxis: makeAxis(0, maxY, options.yLabel ?? (useDensity ? 'Frequency density' : 'Frequency'), true, options.yAxisOverride),
      polylines: [{ id: 'poly-line', points: pts, seriesIndex: 0, label: 'Frequency polygon' }],
      points: pts,
      notes,
      warnings: [],
      tableRows: pts.map((p, i) => ({
        label: String(i + 1),
        values: { Midpoint: formatNumber(p.x, 2), [useDensity ? 'Density' : 'Frequency']: formatNumber(p.y, 2) },
      })),
    };
  }

  if (type === 'line-graph') {
    if (dataset.kind === 'categorical') {
      const cats = dataset.categories ?? [];
      const pts: GraphPoint[] = cats.map((c, idx) => ({
        id: `line-${idx}`,
        x: idx + 0.5,
        y: c.frequency,
        seriesIndex: 0,
        editableIndex: idx,
        label: `${c.label}: ${c.frequency}`,
      }));
      const maxY = Math.max(1, ...cats.map((c) => c.frequency));
      return {
        type,
        title,
        xAxis: {
          min: 0,
          max: Math.max(1, cats.length),
          majorStep: 1,
          minorDivisions: 1,
          label: options.xLabel ?? varLabel,
          auto: true,
        },
        yAxis: makeAxis(0, maxY, options.yLabel ?? 'Value', true, options.yAxisOverride),
        isCategoricalX: true,
        xCategories: cats.map((c) => c.label),
        polylines: [{ id: 'line-series', points: pts, seriesIndex: 0, label: dataset.variableName }],
        points: pts,
        notes: ['Ordered categories connected sequentially.'],
        warnings: [],
        tableRows: cats.map((c) => ({ label: c.label, values: { Category: c.label, Value: c.frequency } })),
      };
    }

    const pairs = [...(dataset.pairs ?? [])].sort((a, b) => a.x - b.x);
    const pts: GraphPoint[] = pairs.map((p, idx) => ({
      id: `line-${idx}`,
      x: p.x,
      y: p.y,
      seriesIndex: 0,
      editableIndex: idx,
      label: `(${formatNumber(p.x, 2)}, ${formatNumber(p.y, 2)})`,
    }));
    const xs = pairs.map((p) => p.x);
    const ys = pairs.map((p) => p.y);
    return {
      type,
      title,
      xAxis: makeAxis(xs.length ? Math.min(...xs) : 0, xs.length ? Math.max(...xs) : 10, options.xLabel ?? 'x', false, options.xAxisOverride),
      yAxis: makeAxis(ys.length ? Math.min(...ys) : 0, ys.length ? Math.max(...ys) : 10, options.yLabel ?? 'y', false, options.yAxisOverride),
      polylines: [{ id: 'line-series', points: pts, seriesIndex: 0, label: dataset.variableName }],
      points: pts,
      notes: ['Paired coordinates joined in order of x.'],
      warnings: [],
      tableRows: pairs.map((p, i) => ({ label: String(i + 1), values: { x: p.x, y: p.y } })),
    };
  }

  if (type === 'scatter-graph') {
    const pairs = dataset.pairs ?? [];
    const pts: GraphPoint[] = pairs.map((p, idx) => ({
      id: `scat-${idx}`,
      x: p.x,
      y: p.y,
      seriesIndex: 0,
      editableIndex: idx,
      label: `(${formatNumber(p.x, 2)}, ${formatNumber(p.y, 2)})`,
    }));
    const xs = pairs.map((p) => p.x);
    const ys = pairs.map((p) => p.y);
    return {
      type,
      title,
      xAxis: makeAxis(xs.length ? Math.min(...xs) : 0, xs.length ? Math.max(...xs) : 10, options.xLabel ?? 'x', false, options.xAxisOverride),
      yAxis: makeAxis(ys.length ? Math.min(...ys) : 0, ys.length ? Math.max(...ys) : 10, options.yLabel ?? 'y', false, options.yAxisOverride),
      points: pts,
      notes: ['Individual (x, y) pairs plotted without a connecting line.'],
      warnings: [],
      tableRows: pairs.map((p, i) => ({ label: String(i + 1), values: { x: p.x, y: p.y } })),
    };
  }

  if (type === 'less-than-ogive' || type === 'more-than-ogive' || type === 'combined-ogive') {
    const classes = dataset.classes ?? [];
    const table = buildFrequencyTable(classes).value;
    const ltPts = ogivePoints(classes, 'less-than').value.map((p, idx) => ({
      id: `lt-${idx}`,
      x: p.x,
      y: p.y,
      seriesIndex: 0,
      label: p.label,
    }));
    const mtPts = ogivePoints(classes, 'more-than').value.map((p, idx) => ({
      id: `mt-${idx}`,
      x: p.x,
      y: p.y,
      seriesIndex: 1,
      label: p.label,
    }));

    const allPts =
      type === 'less-than-ogive' ? ltPts : type === 'more-than-ogive' ? mtPts : [...ltPts, ...mtPts];
    const minX = allPts.length > 0 ? Math.min(...allPts.map((p) => p.x)) : 0;
    const maxX = allPts.length > 0 ? Math.max(...allPts.map((p) => p.x)) : 10;
    const maxY = Math.max(1, table.totalFrequency);

    const polylines = [];
    if (type === 'less-than-ogive' || type === 'combined-ogive') {
      polylines.push({
        id: 'lt-ogive',
        points: ltPts,
        seriesIndex: 0,
        label: 'Less-than ogive',
        smooth: Boolean(options.smoothOgive),
      });
    }
    if (type === 'more-than-ogive' || type === 'combined-ogive') {
      polylines.push({
        id: 'mt-ogive',
        points: mtPts,
        seriesIndex: 1,
        label: 'More-than ogive',
        dashed: type === 'combined-ogive',
        smooth: Boolean(options.smoothOgive),
      });
    }

    const guides = [];
    const notes: string[] = [];
    if (options.smoothOgive) {
      notes.push('Hand-drawn style (smooth monotone curve): values read visually from a smooth curve can differ slightly from straight-line formula calculations.');
    } else {
      notes.push('Straight-line interpolation mode (matches grouped percentile formulas exactly).');
    }

    if (type === 'combined-ogive') {
      const inter = ogiveIntersection(classes);
      if (inter) {
        guides.push(
          {
            id: 'inter-v',
            x1: inter.x,
            y1: 0,
            x2: inter.x,
            y2: inter.y,
            colourIndex: 2,
            dashed: true,
            label: `Median ≈ ${formatNumber(inter.x, 2)}`,
          },
          {
            id: 'inter-h',
            x1: minX,
            y1: inter.y,
            x2: inter.x,
            y2: inter.y,
            colourIndex: 2,
            dashed: true,
          },
        );
        notes.push(`Ogives intersect at (${formatNumber(inter.x, 2)}, ${formatNumber(inter.y, 2)}), where x estimates the median.`);
      }
    }

    const tableRows =
      type === 'more-than-ogive'
        ? mtPts.map((p, i) => ({ label: String(i + 1), values: { Boundary: formatNumber(p.x, 2), 'More-than CF': p.y } }))
        : ltPts.map((p, i) => ({ label: String(i + 1), values: { Boundary: formatNumber(p.x, 2), 'Less-than CF': p.y } }));

    return {
      type,
      title,
      xAxis: makeAxis(minX, maxX, options.xLabel ?? `${varLabel} (Class boundaries)`, false, options.xAxisOverride),
      yAxis: makeAxis(0, maxY, options.yLabel ?? 'Cumulative frequency', true, options.yAxisOverride),
      polylines,
      points: allPts,
      guides,
      notes,
      warnings: [],
      tableRows,
    };
  }

  // box-plot
  const method = options.quartileMethod ?? 'halves-exclusive';
  let boxItem: GraphBoxPlotItem | null = null;
  if (dataset.kind === 'raw' || dataset.kind === 'discrete') {
    const expanded =
      dataset.kind === 'raw'
        ? dataset.values ?? []
        : (dataset.valueFrequencies ?? []).flatMap((r) => Array(Math.max(0, Math.round(r.frequency))).fill(r.value));
    const sum = rawSummary(expanded, method, 'population');
    if (sum) {
      const outliers = options.showOutliers && dataset.kind === 'raw' ? sum.outliers : [];
      const nonOutliers =
        outliers && outliers.length > 0
          ? sum.sortedValues.filter((v) => !outliers.includes(v))
          : sum.sortedValues;
      boxItem = {
        id: 'box-1',
        label: dataset.name,
        min: nonOutliers[0] ?? sum.min,
        q1: sum.q1.value,
        median: sum.median.value,
        q3: sum.q3.value,
        max: nonOutliers[nonOutliers.length - 1] ?? sum.max,
        outliers,
        yCenter: 0.5,
        height: 0.35,
        colourIndex: 0,
        exactness: 'exact',
      };
    }
  } else if (dataset.kind === 'grouped') {
    const sum = groupedSummary(dataset.classes ?? [], 'population');
    if (sum) {
      boxItem = {
        id: 'box-1',
        label: dataset.name,
        min: sum.minBoundary,
        q1: sum.q1.value,
        median: sum.median.value,
        q3: sum.q3.value,
        max: sum.maxBoundary,
        yCenter: 0.5,
        height: 0.35,
        colourIndex: 0,
        exactness: 'estimated',
      };
    }
  }

  const minX = boxItem ? Math.min(boxItem.min, ...(boxItem.outliers ?? [])) : 0;
  const maxX = boxItem ? Math.max(boxItem.max, ...(boxItem.outliers ?? [])) : 10;

  return {
    type: 'box-plot',
    title,
    xAxis: makeAxis(minX, maxX, options.xLabel ?? varLabel, false, options.xAxisOverride),
    yAxis: { min: 0, max: 1, majorStep: 0.5, minorDivisions: 1, label: '', auto: true },
    boxPlots: boxItem ? [boxItem] : [],
    notes: boxItem
      ? [
          boxItem.exactness === 'exact'
            ? `Exact five-number summary using ${method}.`
            : 'Estimated from grouped boundaries and interpolated quartiles (approximate).',
        ]
      : [],
    warnings: [],
    tableRows: boxItem
      ? [
          {
            label: dataset.name,
            values: {
              Min: formatNumber(boxItem.min, 2),
              Q1: formatNumber(boxItem.q1, 2),
              Median: formatNumber(boxItem.median, 2),
              Q3: formatNumber(boxItem.q3, 2),
              Max: formatNumber(boxItem.max, 2),
              IQR: formatNumber(boxItem.q3 - boxItem.q1, 2),
            },
          },
        ]
      : [],
  };
}
