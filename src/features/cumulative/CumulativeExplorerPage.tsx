import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable, groupRawData } from '../../engine/frequency';
import { buildGraphModel } from '../../engine/graphModels';
import { ogiveIntersection } from '../../engine/cumulative';
import type { Dataset, GraphModel } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { Button } from '../../components/ui/Primitives';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';

const OGIVE_STEPS: StepItem[] = [
  { title: '1. Find true class boundaries', description: 'Close any integer gap g between classes by ±g/2.' },
  { title: '2. Build running cumulative totals', description: 'Add class frequencies row by row from first class to last.' },
  { title: '3. Anchor less-than ogive at (L₁, 0)', description: 'Start with zero cumulative frequency at the first lower boundary.' },
  { title: '4. Plot (upper boundary, CF) coordinates', description: 'Each cumulative total applies at the top edge of its class.' },
  { title: '5. Plot more-than ogive at (lower boundary, ≥CF)', description: 'Start from (L₁, N) and step down to (Uₖ, 0).' },
  { title: '6. Connect plotted points', description: 'Straight segments match linear interpolation; smooth mode models hand-drawn curves.' },
  { title: '7. Inspect intersection at N/2', description: 'Less-than and more-than ogives cross directly at (median, N/2).' },
];

export function CumulativeExplorerPage({ initialMode = 'less-than' }: { initialMode?: 'less-than' | 'more-than' | 'combined' }) {
  const { datasets, activeId, createDataset } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { getCustom, updateCustom } = useGraphStore();

  const [viewMode, setViewMode] = useState<'less-than' | 'more-than' | 'combined' | 'cumulative-bars'>(initialMode);
  const [selectedRowIdx, setSelectedRowIdx] = useState<number>(0);
  const [runningStep, setRunningStep] = useState(0);
  const [showConstructionPlayer, setShowConstructionPlayer] = useState(false);
  const [constructionStage, setConstructionStage] = useState(6);

  const smoothOgive = getCustom('less-than-ogive').smoothOgive;

  const groupedTable = useMemo(() => {
    if (!active || active.kind !== 'grouped') return null;
    return buildFrequencyTable(active.classes ?? []).value;
  }, [active]);

  const discreteSteps = useMemo(() => {
    if (!active || active.kind !== 'discrete') return null;
    const sorted = [...(active.valueFrequencies ?? [])].sort((a, b) => a.value - b.value);
    let cf = 0;
    return sorted.map((r) => {
      cf += r.frequency;
      return { value: r.value, frequency: r.frequency, cf };
    });
  }, [active]);

  const graphModel: GraphModel | null = useMemo(() => {
    if (!active) return null;
    if (active.kind === 'grouped' && groupedTable) {
      if (viewMode === 'cumulative-bars') {
        const bars = groupedTable.rows.map((r, i) => ({
          id: `cum-bar-${i}`,
          x1: r.lowerBoundary,
          x2: r.upperBoundary,
          y: r.lessThanCF,
          label: r.label,
          value: r.lessThanCF,
          colourIndex: 2,
        }));
        return {
          type: 'histogram',
          title: `${active.name} — Cumulative Frequency Bars (Not an ogive)`,
          xAxis: {
            min: groupedTable.rows[0]?.lowerBoundary ?? 0,
            max: groupedTable.rows[groupedTable.rows.length - 1]?.upperBoundary ?? 50,
            majorStep: groupedTable.rows[0]?.width ?? 10,
            minorDivisions: 5,
            label: `${active.variableName} (Teaching view — not an ogive)`,
            auto: true,
          },
          yAxis: {
            min: 0,
            max: Math.max(10, groupedTable.totalFrequency),
            majorStep: Math.max(1, Math.ceil(groupedTable.totalFrequency / 8)),
            minorDivisions: 5,
            label: 'Cumulative frequency',
            auto: true,
          },
          bars,
          notes: ['Teaching comparison view: bars show cumulative height per class. An ogive plots points at upper boundaries instead.'],
          warnings: [],
          tableRows: groupedTable.rows.map((r) => ({
            label: r.label,
            values: { Class: r.label, Frequency: r.frequency, 'Less-than CF': r.lessThanCF },
          })),
        };
      }
      const gType =
        viewMode === 'less-than'
          ? 'less-than-ogive'
          : viewMode === 'more-than'
            ? 'more-than-ogive'
            : 'combined-ogive';
      return buildGraphModel(gType, active, { smoothOgive });
    }

    if (active.kind === 'discrete' && discreteSteps && discreteSteps.length > 0) {
      const pts = discreteSteps.flatMap((row, i) => {
        const nextX = discreteSteps[i + 1]?.value ?? row.value + 1;
        return [
          { id: `st-${i}-a`, x: row.value, y: row.cf, seriesIndex: 0, label: `(${row.value}, ${row.cf})` },
          { id: `st-${i}-b`, x: nextX, y: row.cf, seriesIndex: 0 },
        ];
      });
      const minX = discreteSteps[0].value - 1;
      const maxX = discreteSteps[discreteSteps.length - 1].value + 1;
      const maxY = discreteSteps[discreteSteps.length - 1].cf;
      return {
        type: 'line-graph',
        title: `${active.name} — Cumulative Step Graph (Discrete)`,
        xAxis: { min: minX, max: maxX, majorStep: 1, minorDivisions: 1, label: active.variableName, auto: true },
        yAxis: { min: 0, max: Math.max(5, maxY), majorStep: Math.max(1, Math.ceil(maxY / 6)), minorDivisions: 5, label: 'Cumulative frequency', auto: true },
        polylines: [{ id: 'step-poly', points: [{ id: 'st-0', x: minX, y: 0, seriesIndex: 0 }, ...pts], seriesIndex: 0, label: 'Discrete step CF' }],
        points: discreteSteps.map((d, i) => ({ id: `dp-${i}`, x: d.value, y: d.cf, seriesIndex: 0, label: `(${d.value}, ${d.cf})` })),
        notes: ['Discrete data uses horizontal steps because cumulative frequency only jumps at exact whole values (not a continuous ogive).'],
        warnings: [],
        tableRows: discreteSteps.map((d) => ({ label: String(d.value), values: { Value: d.value, Frequency: d.frequency, CF: d.cf } })),
      };
    }
    return null;
  }, [active, groupedTable, viewMode, smoothOgive, discreteSteps]);

  const handleGroupRawShortcut = () => {
    if (!active || active.kind !== 'raw' || !active.values?.length) return;
    const min = Math.floor(Math.min(...active.values));
    const max = Math.ceil(Math.max(...active.values));
    const span = Math.max(5, max - min);
    const width = Math.max(1, Math.ceil(span / 5));
    const res = groupRawData(active.values, min, width, 6, active.boundaryRule);
    const now = new Date().toISOString();
    const grouped: Dataset = {
      id: `grp-${Date.now()}`,
      name: `${active.name} (Grouped)`,
      description: `Grouped copy created from ${active.name}.`,
      kind: 'grouped',
      variableName: active.variableName,
      unit: active.unit,
      origin: 'user',
      linkedRawId: active.id,
      boundaryRule: active.boundaryRule,
      classes: res.classes.filter((c, i) => c.frequency > 0 || i < 5),
      createdAt: now,
      updatedAt: now,
    };
    createDataset(grouped);
  };

  const runningTotalSteps: StepItem[] = useMemo(() => {
    if (!groupedTable) return [];
    return groupedTable.rows.map((r, idx) => {
      const terms = groupedTable.rows.slice(0, idx + 1).map((x) => x.frequency).join(' + ');
      return {
        title: `Row ${idx + 1}: ${r.label} (upper boundary ${formatNumber(r.upperBoundary, 2)})`,
        description: `Less-than CF = ${terms} = ${r.lessThanCF}. More-than CF (≥ ${formatNumber(r.lowerBoundary, 2)}) = ${r.moreThanCF}.`,
      };
    });
  }, [groupedTable]);

  const inter = active?.kind === 'grouped' ? ogiveIntersection(active.classes ?? []) : null;

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">
            {initialMode === 'combined' ? 'Ogive Laboratory' : 'Cumulative Frequency Explorer'}
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Click any table row to inspect how the running total builds, or switch between less-than, more-than and combined ogives.
          </p>
        </div>

        {active?.kind === 'grouped' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ['less-than', 'Less-Than Ogive'],
              ['more-than', 'More-Than Ogive'],
              ['combined', 'Combined Ogives'],
              ['cumulative-bars', 'Cumulative Bars (Teaching)'],
            ] as const).map(([m, label]) => (
              <Button
                key={m}
                size="sm"
                variant={viewMode === m ? 'primary' : 'secondary'}
                onClick={() => setViewMode(m)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {active?.kind === 'raw' && (
        <div
          className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}
        >
          <div className="text-xs">
            <strong>{active.name}</strong> is ungrouped raw data. Cumulative ogives require grouped intervals.
          </div>
          <Button size="sm" variant="primary" onClick={handleGroupRawShortcut}>
            <Layers className="w-3.5 h-3.5" />
            <span>Group This Data</span>
          </Button>
        </div>
      )}

      {active?.kind === 'grouped' && groupedTable && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={smoothOgive}
                onChange={(e) => {
                  updateCustom('less-than-ogive', { smoothOgive: e.target.checked });
                  updateCustom('more-than-ogive', { smoothOgive: e.target.checked });
                  updateCustom('combined-ogive', { smoothOgive: e.target.checked });
                }}
              />
              <span>Hand-drawn style (smooth monotone curve)</span>
            </label>
            <Button
              size="sm"
              variant={showConstructionPlayer ? 'primary' : 'secondary'}
              onClick={() => setShowConstructionPlayer((v) => !v)}
            >
              {showConstructionPlayer ? 'Hide 7-Step Ogive Builder' : 'Animate 7-Step Ogive Construction'}
            </Button>
          </div>

          {showConstructionPlayer && (
            <StepPlayer steps={OGIVE_STEPS} stepIndex={constructionStage} onStepChange={setConstructionStage} compact />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-3">
              <StepPlayer
                steps={runningTotalSteps}
                stepIndex={runningStep}
                onStepChange={(idx) => {
                  setRunningStep(idx);
                  setSelectedRowIdx(idx);
                }}
                compact
              />

              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                      <th className="p-2 text-left">Class</th>
                      <th className="p-2 text-right">Bounds</th>
                      <th className="p-2 text-right">f</th>
                      <th className="p-2 text-right">&lt; CF</th>
                      <th className="p-2 text-right">&gt; CF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedTable.rows.map((r, idx) => {
                      const highlighted = idx <= selectedRowIdx;
                      const isSel = idx === selectedRowIdx;
                      return (
                        <tr
                          key={r.id}
                          onClick={() => {
                            setSelectedRowIdx(idx);
                            setRunningStep(idx);
                          }}
                          className="border-t font-mono-data cursor-pointer"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: isSel
                              ? 'var(--status-info-bg)'
                              : highlighted
                                ? 'var(--bg-surface-muted)'
                                : 'transparent',
                          }}
                        >
                          <td className="p-2 font-semibold">{r.label}</td>
                          <td className="p-2 text-right">{formatNumber(r.lowerBoundary, 1)}–{formatNumber(r.upperBoundary, 1)}</td>
                          <td className="p-2 text-right">{r.frequency}</td>
                          <td className="p-2 text-right font-bold" style={{ color: isSel ? 'var(--accent-primary)' : undefined }}>
                            {r.lessThanCF}
                          </td>
                          <td className="p-2 text-right">{r.moreThanCF}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {groupedTable.rows[selectedRowIdx] && (
                <div className="rounded-lg border p-3 text-xs" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
                  <div className="font-bold">Row {selectedRowIdx + 1} Running Sum Breakdown</div>
                  <p className="mt-1 font-mono-data">
                    {groupedTable.rows.slice(0, selectedRowIdx + 1).map((r) => r.frequency).join(' + ')} ={' '}
                    <strong>{groupedTable.rows[selectedRowIdx].lessThanCF}</strong> (plotted at upper boundary{' '}
                    {formatNumber(groupedTable.rows[selectedRowIdx].upperBoundary, 2)})
                  </p>
                  {inter && viewMode === 'combined' && (
                    <p className="mt-1">
                      Combined ogive intersection: <strong>({formatNumber(inter.x, 2)}, {formatNumber(inter.y, 2)})</strong>.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 min-h-[400px]">
              {graphModel && (
                <GraphCanvas
                  model={graphModel}
                  layerKey={`cum-${active.id}-${viewMode}`}
                  revealStage={showConstructionPlayer ? Math.min(5, constructionStage + 1) : 99}
                />
              )}
            </div>
          </div>
        </>
      )}

      {active?.kind === 'discrete' && graphModel && (
        <div className="min-h-[400px]">
          <GraphCanvas model={graphModel} layerKey={`cum-disc-${active.id}`} />
        </div>
      )}
    </div>
  );
}
