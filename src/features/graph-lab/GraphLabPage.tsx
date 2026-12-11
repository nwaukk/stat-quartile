import { useMemo, useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { buildGraphModel, checkGraphCompatibility } from '../../engine/graphModels';
import type { GraphTypeId } from '../../engine/types';
import { GRAPH_REGISTRY, getGraphMeta } from '../../graphs/registry';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { Button } from '../../components/ui/Primitives';
import { StepPlayer, type StepItem } from '../../components/ui/StepPlayer';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useSettingsStore } from '../../state/settingsStore';

const CONSTRUCTION_STAGES: StepItem[] = [
  { title: '1. Draw Axes & Gridlines', description: 'Set up horizontal and vertical axes with sensible uniform intervals.' },
  { title: '2. Label Axes with Units', description: 'Add clear variable names, units and graph title.' },
  { title: '3. Locate Coordinates / Intervals', description: 'Place key data coordinates or continuous class boundaries along the grid.' },
  { title: '4. Plot Bars, Curves or Box', description: 'Draw the bars, connecting segments, curve or five-number summary.' },
  { title: '5. Final Checks', description: 'Verify zero baseline (where required), labels, legend and scale coverage.' },
];

export function GraphLabPage() {
  const { datasets, activeId, updateActiveDataset } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { activeGraphType, setActiveGraphType, getCustom, updateCustom } = useGraphStore();
  const { quartileMethod } = useSettingsStore();

  const [stepByStep, setStepByStep] = useState(false);
  const [stageIdx, setStageIdx] = useState(4);

  const compat = useMemo(
    () => (active ? checkGraphCompatibility(activeGraphType, active) : { compatible: false }),
    [activeGraphType, active],
  );

  const effectiveType: GraphTypeId = compat.compatible
    ? activeGraphType
    : (compat.recommended ?? 'bar-chart');

  const custom = getCustom(effectiveType);

  const model = useMemo(() => {
    if (!active) return null;
    return buildGraphModel(effectiveType, active, {
      title: custom.titleOverride || undefined,
      xLabel: custom.xAxis.label || undefined,
      yLabel: custom.yAxis.label || undefined,
      xAxisOverride: custom.xAxis,
      yAxisOverride: custom.yAxis,
      histogramUseDensity: custom.histogramUseDensity,
      smoothOgive: custom.smoothOgive,
      showOutliers: custom.showOutliers,
      quartileMethod,
      barWidthRatio: custom.barWidthRatio,
    });
  }, [active, effectiveType, custom, quartileMethod]);

  const meta = getGraphMeta(effectiveType);

  const handleEditPoint = (editableIndex: number, newValue: number, newX?: number) => {
    if (!active) return;
    updateActiveDataset((ds) => {
      if (ds.kind === 'grouped' && ds.classes) {
        return {
          ...ds,
          classes: ds.classes.map((c, idx) => (idx === editableIndex ? { ...c, frequency: Math.max(0, newValue) } : c)),
        };
      }
      if (ds.kind === 'categorical' && ds.categories) {
        return {
          ...ds,
          categories: ds.categories.map((c, idx) => (idx === editableIndex ? { ...c, frequency: Math.max(0, newValue) } : c)),
        };
      }
      if (ds.kind === 'discrete' && ds.valueFrequencies) {
        const sorted = [...ds.valueFrequencies].sort((a, b) => a.value - b.value);
        const target = sorted[editableIndex];
        if (!target) return ds;
        return {
          ...ds,
          valueFrequencies: ds.valueFrequencies.map((r) =>
            r.value === target.value ? { ...r, frequency: Math.max(0, newValue) } : r,
          ),
        };
      }
      if (ds.kind === 'paired' && ds.pairs) {
        return {
          ...ds,
          pairs: ds.pairs.map((p, idx) =>
            idx === editableIndex
              ? { x: newX !== undefined ? Math.round(newX * 10) / 10 : p.x, y: newValue }
              : p,
          ),
        };
      }
      return ds;
    });
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 h-full flex flex-col max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Graph Construction Lab</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Switch between all 10 statistical graph types, drag plotted markers/bars directly to edit frequencies, or animate construction.
          </p>
        </div>
        <Button
          size="sm"
          variant={stepByStep ? 'primary' : 'secondary'}
          onClick={() => {
            setStepByStep((v) => !v);
            setStageIdx(0);
          }}
        >
          <PlayCircle className="w-3.5 h-3.5" />
          <span>{stepByStep ? 'Exit Step Construction' : 'Build Step by Step'}</span>
        </Button>
      </div>

      {/* Graph Type Selector */}
      <div className="flex flex-wrap gap-1.5">
        {GRAPH_REGISTRY.map((g) => {
          const check = active ? checkGraphCompatibility(g.id, active) : { compatible: false };
          const selected = activeGraphType === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGraphType(g.id)}
              className="rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-opacity"
              style={{
                borderColor: selected ? 'var(--accent-primary)' : 'var(--border-hairline)',
                backgroundColor: selected ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: selected ? 'var(--accent-primary-fg)' : check.compatible ? 'var(--text-primary)' : 'var(--text-muted)',
                opacity: check.compatible || selected ? 1 : 0.65,
              }}
            >
              {g.label}
              {!check.compatible && ' (incompatible)'}
            </button>
          );
        })}
      </div>

      {!compat.compatible && compat.reason && (
        <div
          className="rounded-lg border p-3 text-xs flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            borderColor: 'var(--status-warning)',
            color: 'var(--status-warning)',
          }}
        >
          <div>
            <strong>{getGraphMeta(activeGraphType).label} is disabled for this {active?.kind} dataset:</strong>{' '}
            {compat.reason}
          </div>
          {compat.recommended && (
            <Button size="sm" variant="primary" onClick={() => setActiveGraphType(compat.recommended!)}>
              Switch to {getGraphMeta(compat.recommended).label}
            </Button>
          )}
        </div>
      )}

      {/* Specific toggles for histogram/ogive/box-plot */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {effectiveType === 'histogram' && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={custom.histogramUseDensity}
              onChange={(e) => updateCustom('histogram', { histogramUseDensity: e.target.checked })}
            />
            <span>Force frequency density mode</span>
          </label>
        )}
        {(effectiveType === 'less-than-ogive' || effectiveType === 'more-than-ogive' || effectiveType === 'combined-ogive') && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={custom.smoothOgive}
              onChange={(e) => updateCustom(effectiveType, { smoothOgive: e.target.checked })}
            />
            <span>Hand-drawn style (smooth monotone curve)</span>
          </label>
        )}
        {effectiveType === 'box-plot' && active?.kind === 'raw' && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={custom.showOutliers}
              onChange={(e) => updateCustom('box-plot', { showOutliers: e.target.checked })}
            />
            <span>Show 1.5 × IQR outliers separately</span>
          </label>
        )}
      </div>

      {stepByStep && (
        <StepPlayer
          steps={CONSTRUCTION_STAGES}
          stepIndex={stageIdx}
          onStepChange={setStageIdx}
          compact
        />
      )}

      <div className="flex-1 min-h-[380px]">
        {model && (
          <GraphCanvas
            model={model}
            layerKey={`graph-lab-${active?.id ?? 'none'}-${effectiveType}`}
            revealStage={stepByStep ? stageIdx + 1 : 99}
            onEditPoint={handleEditPoint}
          />
        )}
      </div>

      <div
        className="rounded-lg border p-3 text-xs grid grid-cols-1 md:grid-cols-3 gap-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <span className="font-semibold">Purpose: </span>
          <span style={{ color: 'var(--text-secondary)' }}>{meta.purpose}</span>
        </div>
        <div>
          <span className="font-semibold">When to use: </span>
          <span style={{ color: 'var(--text-secondary)' }}>{meta.whenToUse}</span>
        </div>
        <div>
          <span className="font-semibold">Common mistake: </span>
          <span style={{ color: 'var(--text-secondary)' }}>{meta.commonMistakes}</span>
        </div>
      </div>
    </div>
  );
}
