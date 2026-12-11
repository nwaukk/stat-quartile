import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Layers } from 'lucide-react';
import { compareDistributions, extractComparisonMetrics } from '../../engine/compare';
import { ogivePoints, valueAtX } from '../../engine/cumulative';
import { FIXTURE_C1, FIXTURE_R1 } from '../../engine/fixtures';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable, groupRawData } from '../../engine/frequency';
import { buildGraphModel, generateTicks } from '../../engine/graphModels';
import type { Dataset, GraphBoxPlotItem, GraphModel, GraphPolyline } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useSettingsStore } from '../../state/settingsStore';

type ViewKind = 'box-plots' | 'ogives' | 'polygons' | 'histograms';

export function DistributionComparisonPage() {
  const { datasets, createDataset, loadFixtureIntoStore } = useDatasetStore();
  const { decimalPlaces, quartileMethod, spreadMode, showAnswers } = useSettingsStore();

  const numerical = useMemo(
    () => datasets.filter((d) => d.kind === 'raw' || d.kind === 'grouped'),
    [datasets],
  );

  const [idA, setIdA] = useState<string>(() => numerical[0]?.id ?? FIXTURE_R1.id);
  const [idB, setIdB] = useState<string>(() => numerical[1]?.id ?? numerical[0]?.id ?? FIXTURE_C1.id);
  const [viewKind, setViewKind] = useState<ViewKind>('box-plots');
  const [cumPct, setCumPct] = useState(false);
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [xCompare, setXCompare] = useState<number>(30);

  // Ensure Fixture R1 & C1 are quickly loadable for comparison
  const dsA = numerical.find((d) => d.id === idA) ?? numerical[0];
  const dsB = numerical.find((d) => d.id === idB) ?? numerical[1] ?? numerical[0];

  const metA = useMemo(
    () => (dsA ? extractComparisonMetrics(dsA, quartileMethod, spreadMode) : null),
    [dsA, quartileMethod, spreadMode],
  );
  const metB = useMemo(
    () => (dsB ? extractComparisonMetrics(dsB, quartileMethod, spreadMode) : null),
    [dsB, quartileMethod, spreadMode],
  );

  const differingTotals = Boolean(metA && metB && metA.count !== metB.count);
  useEffect(() => {
    if (differingTotals) setCumPct(true);
  }, [differingTotals]);

  const mixedPair = Boolean(dsA && dsB && dsA.kind !== dsB.kind);

  const statements = useMemo(() => {
    if (!metA || !metB) return [];
    return compareDistributions(metA, metB, decimalPlaces);
  }, [metA, metB, decimalPlaces]);

  const handleGroupMixedPair = () => {
    if (!dsA || !dsB || dsA.kind === dsB.kind) return;
    const rawDs = dsA.kind === 'raw' ? dsA : dsB;
    const grpDs = dsA.kind === 'grouped' ? dsA : dsB;
    const first = grpDs.classes?.[0];
    if (!first || !rawDs.values?.length) return;
    const w = Math.max(1, first.upperLimit - first.lowerLimit);
    const res = groupRawData(rawDs.values, first.lowerLimit, w, grpDs.classes!.length, grpDs.boundaryRule);
    const now = new Date().toISOString();
    const copy: Dataset = {
      id: `grp-match-${Date.now()}`,
      name: `${rawDs.name} (Grouped to match)`,
      description: `Grouped copy using ${grpDs.name} class intervals.`,
      kind: 'grouped',
      variableName: rawDs.variableName,
      unit: rawDs.unit,
      origin: 'user',
      linkedRawId: rawDs.id,
      boundaryRule: grpDs.boundaryRule,
      classes: res.classes,
      createdAt: now,
      updatedAt: now,
    };
    createDataset(copy);
    if (dsA.kind === 'raw') setIdA(copy.id);
    else setIdB(copy.id);
    setViewKind('ogives');
  };

  const graphModel: GraphModel | null = useMemo(() => {
    if (!dsA || !dsB || !metA || !metB) return null;

    if (viewKind === 'box-plots' || mixedPair) {
      const mA = buildGraphModel('box-plot', dsA, { quartileMethod });
      const mB = buildGraphModel('box-plot', dsB, { quartileMethod });
      const itemA: GraphBoxPlotItem | undefined = mA.boxPlots?.[0]
        ? { ...mA.boxPlots[0], id: 'cmp-box-a', yCenter: 0.68, height: 0.24, colourIndex: 0 }
        : undefined;
      const itemB: GraphBoxPlotItem | undefined = mB.boxPlots?.[0]
        ? { ...mB.boxPlots[0], id: 'cmp-box-b', yCenter: 0.28, height: 0.24, colourIndex: 1 }
        : undefined;
      const minX = Math.min(metA.min, metB.min);
      const maxX = Math.max(metA.max, metB.max);
      const step = generateTicks(minX, maxX)[1] - generateTicks(minX, maxX)[0] || 5;
      return {
        type: 'box-plot',
        title: `${dsA.name} vs ${dsB.name} — Box Plots`,
        xAxis: { min: minX - step * 0.2, max: maxX + step * 0.2, majorStep: step, minorDivisions: 5, label: dsA.variableName, auto: true },
        yAxis: { min: 0, max: 1, majorStep: 0.5, minorDivisions: 1, label: '', auto: true },
        boxPlots: [itemA, itemB].filter(Boolean) as GraphBoxPlotItem[],
        notes: [`Top box (Series 1): ${dsA.name}. Bottom box (Series 2): ${dsB.name}.`],
        warnings: [],
        tableRows: [
          { label: dsA.name, values: { Series: dsA.name, Min: metA.min, Q1: metA.q1, Med: metA.median, Q3: metA.q3, Max: metA.max } },
          { label: dsB.name, values: { Series: dsB.name, Min: metB.min, Q1: metB.q1, Med: metB.median, Q3: metB.q3, Max: metB.max } },
        ],
      };
    }

    if (dsA.kind === 'grouped' && dsB.kind === 'grouped') {
      if (viewKind === 'ogives') {
        const ltA = ogivePoints(dsA.classes ?? [], 'less-than').value;
        const ltB = ogivePoints(dsB.classes ?? [], 'less-than').value;
        const nA = Math.max(1, metA.count);
        const nB = Math.max(1, metB.count);
        const ptsA = ltA.map((p, i) => ({
          id: `oa-${i}`,
          x: p.x,
          y: cumPct ? (p.y / nA) * 100 : p.y,
          seriesIndex: 0,
        }));
        const ptsB = ltB.map((p, i) => ({
          id: `ob-${i}`,
          x: p.x,
          y: cumPct ? (p.y / nB) * 100 : p.y,
          seriesIndex: 1,
        }));
        const allX = [...ptsA, ...ptsB].map((p) => p.x);
        const maxY = cumPct ? 100 : Math.max(nA, nB);
        return {
          type: 'less-than-ogive',
          title: `${dsA.name} vs ${dsB.name} — Overlaid Ogives`,
          xAxis: { min: Math.min(...allX), max: Math.max(...allX), majorStep: 10, minorDivisions: 5, label: dsA.variableName, auto: true },
          yAxis: { min: 0, max: maxY, majorStep: cumPct ? 20 : Math.ceil(maxY / 5), minorDivisions: 5, label: cumPct ? 'Cumulative %' : 'Cumulative frequency', auto: true },
          polylines: [
            { id: 'cmp-og-a', points: ptsA, seriesIndex: 0, label: dsA.name },
            { id: 'cmp-og-b', points: ptsB, seriesIndex: 1, label: dsB.name, dashed: true },
          ] as GraphPolyline[],
          points: [...ptsA, ...ptsB],
          notes: cumPct ? ['Cumulative % normalised to 100% for unequal sample sizes.'] : ['Plotting raw cumulative frequencies.'],
          warnings: [],
          tableRows: [],
        };
      }

      if (viewKind === 'polygons') {
        const pA = buildGraphModel('frequency-polygon', dsA);
        const pB = buildGraphModel('frequency-polygon', dsB);
        const allPts = [...(pA.points ?? []), ...(pB.points ?? []).map((p) => ({ ...p, seriesIndex: 1 }))];
        return {
          type: 'frequency-polygon',
          title: `${dsA.name} vs ${dsB.name} — Frequency Polygons`,
          xAxis: {
            min: Math.min(pA.xAxis.min, pB.xAxis.min),
            max: Math.max(pA.xAxis.max, pB.xAxis.max),
            majorStep: pA.xAxis.majorStep,
            minorDivisions: 5,
            label: dsA.variableName,
            auto: true,
          },
          yAxis: {
            min: 0,
            max: Math.max(pA.yAxis.max, pB.yAxis.max),
            majorStep: Math.max(pA.yAxis.majorStep, pB.yAxis.majorStep),
            minorDivisions: 5,
            label: pA.yAxis.label,
            auto: true,
          },
          polylines: [
            { id: 'cp-a', points: pA.points ?? [], seriesIndex: 0, label: dsA.name },
            { id: 'cp-b', points: (pB.points ?? []).map((p) => ({ ...p, seriesIndex: 1 })), seriesIndex: 1, label: dsB.name, dashed: true },
          ],
          points: allPts,
          notes: ['Dashed curve shows Dataset B overlaid on the same axes.'],
          warnings: [],
          tableRows: [],
        };
      }
    }

    return buildGraphModel('histogram', dsA);
  }, [dsA, dsB, metA, metB, viewKind, mixedPair, cumPct, quartileMethod]);

  const valA = dsA?.kind === 'grouped' ? valueAtX(dsA.classes ?? [], xCompare) : null;
  const valB = dsB?.kind === 'grouped' ? valueAtX(dsB.classes ?? [], xCompare) : null;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Distribution Comparison Lab</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Compare central tendency, spread, consistency and Bowley skewness side by side.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            onClick={() => {
              loadFixtureIntoStore(FIXTURE_R1);
              loadFixtureIntoStore(FIXTURE_C1);
              setIdA(FIXTURE_R1.id);
              setIdB(FIXTURE_C1.id);
              setViewKind('box-plots');
            }}
          >
            Load R1 vs C1 Pair
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const tmp = idA;
              setIdA(idB);
              setIdB(tmp);
            }}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Swap A ↔ B</span>
          </Button>
        </div>
      </div>

      {/* Dataset Selectors */}
      <div
        className="rounded-xl border p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <label className="space-y-1">
          <span className="font-bold">Dataset A</span>
          <select
            value={dsA?.id ?? ''}
            onChange={(e) => setIdA(e.target.value)}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          >
            {numerical.map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.kind})</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-bold">Dataset B</span>
          <select
            value={dsB?.id ?? ''}
            onChange={(e) => setIdB(e.target.value)}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          >
            {numerical.map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.kind})</option>
            ))}
          </select>
        </label>
        <div className="space-y-1">
          <span className="font-bold block">Comparison View</span>
          <div className="flex flex-wrap gap-1">
            {([
              ['box-plots', 'Box Plots'],
              ['ogives', 'Overlaid Ogives'],
              ['polygons', 'Polygons'],
              ['histograms', 'Side-by-Side Histograms'],
            ] as [ViewKind, string][]).map(([k, label]) => (
              <Button
                key={k}
                size="sm"
                variant={viewKind === k ? 'primary' : 'secondary'}
                disabled={k !== 'box-plots' && (dsA?.kind !== 'grouped' || dsB?.kind !== 'grouped')}
                onClick={() => setViewKind(k)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {mixedPair && (
        <div
          className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}
        >
          <div>
            <strong>Mixed pair ({dsA?.kind} vs {dsB?.kind}):</strong> Overlaid ogives, polygons and histograms are disabled until the raw dataset is grouped into the same intervals. Box plot comparison remains available!
          </div>
          <Button size="sm" variant="primary" onClick={handleGroupMixedPair}>
            <Layers className="w-3.5 h-3.5" />
            <span>Group Raw Dataset Using Other&apos;s Classes</span>
          </Button>
        </div>
      )}

      {dsA?.kind === 'grouped' && dsB?.kind === 'grouped' && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={cumPct} onChange={(e) => setCumPct(e.target.checked)} />
            <span>Plot Cumulative Percentage (0–100%{differingTotals ? ' · auto-enabled because N differs' : ''})</span>
          </label>
        </div>
      )}

      {/* Charts */}
      {viewKind === 'histograms' && dsA?.kind === 'grouped' && dsB?.kind === 'grouped' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="min-h-[360px]">
            <GraphCanvas model={buildGraphModel('histogram', dsA)} layerKey={`cmp-ha-${dsA.id}`} />
          </div>
          <div className="min-h-[360px]">
            <GraphCanvas model={buildGraphModel('histogram', dsB)} layerKey={`cmp-hb-${dsB.id}`} />
          </div>
        </div>
      ) : (
        graphModel && (
          <div className="min-h-[380px]">
            <GraphCanvas model={graphModel} layerKey={`cmp-main-${dsA?.id}-${dsB?.id}-${viewKind}`} />
          </div>
        )
      )}

      {/* Side-by-Side Table + Statements */}
      {metA && metB && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 overflow-x-auto rounded-xl border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-2.5 text-left">Measure</th>
                  <th className="p-2.5 text-right">{metA.name} ({metA.exactness})</th>
                  <th className="p-2.5 text-right">{metB.name} ({metB.exactness})</th>
                  <th className="p-2.5 text-right">Difference (A − B)</th>
                </tr>
              </thead>
              <tbody>
                {showAnswers ? (
                  [
                    ['Mean', metA.mean, metB.mean],
                    ['Median', metA.median, metB.median],
                    ['Q₁', metA.q1, metB.q1],
                    ['Q₃', metA.q3, metB.q3],
                    ['IQR', metA.iqr, metB.iqr],
                    ['Range', metA.range, metB.range],
                    ['Std Dev', metA.sd ?? 0, metB.sd ?? 0],
                    ['Bowley Skew', metA.bowley ?? 0, metB.bowley ?? 0],
                  ].map(([name, a, b]) => (
                    <tr key={String(name)} className="border-t font-mono-data" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="p-2.5 font-sans font-semibold">{name}</td>
                      <td className="p-2.5 text-right">{formatNumber(Number(a), name === 'Bowley Skew' ? 4 : decimalPlaces)}</td>
                      <td className="p-2.5 text-right">{formatNumber(Number(b), name === 'Bowley Skew' ? 4 : decimalPlaces)}</td>
                      <td className="p-2.5 text-right">{formatNumber(Number(a) - Number(b), name === 'Bowley Skew' ? 4 : decimalPlaces)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="p-4 text-center" style={{ color: 'var(--status-warning)' }}>
                      Comparison metrics hidden by Teacher&apos;s Show/Hide Answers control.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="rounded-xl border p-3.5 space-y-2.5 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-sm">Automatic Evidence Statements</span>
                <div className="flex flex-wrap gap-1">
                  {['all', 'central-tendency', 'spread', 'consistency', 'shape'].map((t) => (
                    <Button key={t} size="sm" variant={topicFilter === t ? 'primary' : 'secondary'} onClick={() => setTopicFilter(t)}>
                      {t}
                    </Button>
                  ))}
                </div>
              </div>
              {showAnswers ? (
                <div className="space-y-2">
                  {statements.map((st) => {
                    const dim = topicFilter !== 'all' && topicFilter !== st.topic;
                    return (
                      <div
                        key={st.topic}
                        className="rounded-lg border p-2.5 transition-opacity"
                        style={{
                          borderColor: topicFilter === st.topic ? 'var(--accent-primary)' : 'var(--border-subtle)',
                          backgroundColor: topicFilter === st.topic ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                          opacity: dim ? 0.45 : 1,
                        }}
                      >
                        <div className="uppercase text-[10px] font-bold" style={{ color: 'var(--accent-primary)' }}>
                          {st.topic.replace('-', ' ')}
                        </div>
                        <p className="mt-0.5 leading-relaxed">{st.text}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p style={{ color: 'var(--status-warning)' }}>Statements hidden by Teacher setting.</p>
              )}
            </div>

            {dsA?.kind === 'grouped' && dsB?.kind === 'grouped' && (
              <div className="rounded-xl border p-3.5 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
                <div className="font-bold text-sm">Compare Percentage Below Threshold x (Estimated)</div>
                <div className="flex items-center gap-2">
                  <span>x =</span>
                  <input
                    type="number"
                    value={xCompare}
                    onChange={(e) => setXCompare(Number(e.target.value) || 0)}
                    className="w-24 rounded border px-2 py-1 font-mono-data"
                    style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                {valA && valB && showAnswers && (
                  <div className="grid grid-cols-2 gap-2 font-mono-data">
                    <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="font-sans" style={{ color: 'var(--text-muted)' }}>{dsA.name} &lt; {xCompare}</div>
                      <div className="font-bold">{formatNumber(valA.percentageBelow, 1)}% ({formatNumber(valA.countBelow, 1)} of {metA.count})</div>
                    </div>
                    <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="font-sans" style={{ color: 'var(--text-muted)' }}>{dsB.name} &lt; {xCompare}</div>
                      <div className="font-bold">{formatNumber(valB.percentageBelow, 1)}% ({formatNumber(valB.countBelow, 1)} of {metB.count})</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Re-export buildFrequencyTable to keep import check tidy if needed
export { buildFrequencyTable };
