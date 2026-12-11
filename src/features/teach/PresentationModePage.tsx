import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { buildGraphModel, checkGraphCompatibility } from '../../engine/graphModels';
import { groupedSummary } from '../../engine/groupedStats';
import type { GraphGuide, GraphShadedRegion, GraphTypeId } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useSettingsStore } from '../../state/settingsStore';

export function PresentationModePage() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { activeGraphType } = useGraphStore();
  const { theme, setTheme, decimalPlaces, quartileMethod, spreadMode } = useSettingsStore();

  const [showQ1, setShowQ1] = useState(true);
  const [showMed, setShowMed] = useState(true);
  const [showQ3, setShowQ3] = useState(true);
  const [showIqr, setShowIqr] = useState(true);
  const [stepIdx, setStepIdx] = useState(5);
  const [playing, setPlaying] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);

  // Remember previous theme and use high-contrast automatically on classroom projector if light
  useEffect(() => {
    const prevTheme = theme;
    if (theme === 'light') {
      setTheme('high-contrast');
    }
    return () => {
      if (prevTheme === 'light') {
        setTheme('light');
      }
    };
  }, []);

  // Auto-hide cursor after 3s of inactivity
  useEffect(() => {
    let timer = window.setTimeout(() => setCursorHidden(true), 3000);
    const wake = () => {
      setCursorHidden(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCursorHidden(true), 3000);
    };
    window.addEventListener('pointermove', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
    };
  }, []);

  // Auto-play steps
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setStepIdx((s) => (s >= 5 ? 0 : s + 1));
    }, 1500);
    return () => window.clearInterval(t);
  }, [playing]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        navigate(-1);
      } else if (k === 'q' || k === 'm') {
        setShowMed((v) => !v);
      } else if (e.key === '1') {
        setShowQ1((v) => !v);
      } else if (e.key === '2') {
        setShowMed((v) => !v);
      } else if (e.key === '3') {
        setShowQ3((v) => !v);
      } else if (k === 'i') {
        setShowIqr((v) => !v);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        setStepIdx((s) => Math.min(5, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((s) => Math.max(1, s - 1));
      } else if (k === 'f') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          rootRef.current?.requestFullscreen?.().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const compat = active ? checkGraphCompatibility(activeGraphType, active) : { compatible: false };
  const effectiveType: GraphTypeId = compat.compatible ? activeGraphType : (compat.recommended ?? 'histogram');

  const model = useMemo(() => {
    if (!active) return null;
    const base = buildGraphModel(effectiveType, active, { quartileMethod });
    if (
      active.kind === 'grouped' &&
      (effectiveType === 'less-than-ogive' || effectiveType === 'combined-ogive')
    ) {
      const tbl = buildFrequencyTable(active.classes ?? []).value;
      const sum = groupedSummary(active.classes ?? [], spreadMode);
      if (sum && tbl.rows.length > 0) {
        const minX = tbl.rows[0].lowerBoundary;
        const N = tbl.totalFrequency;
        const guides: GraphGuide[] = [...(base.guides ?? [])];
        const shadedRegions: GraphShadedRegion[] = [];
        if (showQ1) {
          guides.push({ id: 'pm-q1', x1: sum.q1.value, y1: 0, x2: sum.q1.value, y2: N * 0.25, colourIndex: 2, dashed: true, label: `Q₁ ≈ ${formatNumber(sum.q1.value, decimalPlaces)}` });
        }
        if (showMed) {
          guides.push({ id: 'pm-med', x1: sum.median.value, y1: 0, x2: sum.median.value, y2: N * 0.5, colourIndex: 3, dashed: true, label: `Med ≈ ${formatNumber(sum.median.value, decimalPlaces)}` });
        }
        if (showQ3) {
          guides.push({ id: 'pm-q3', x1: sum.q3.value, y1: 0, x2: sum.q3.value, y2: N * 0.75, colourIndex: 4, dashed: true, label: `Q₃ ≈ ${formatNumber(sum.q3.value, decimalPlaces)}` });
        }
        if (showIqr) {
          shadedRegions.push({ id: 'pm-iqr', x1: sum.q1.value, x2: sum.q3.value, y1: 0, y2: N, colourIndex: 2, label: `IQR ≈ ${formatNumber(sum.iqr.value, decimalPlaces)}` });
        }
        void minX;
        return { ...base, guides, shadedRegions };
      }
    }
    return base;
  }, [active, effectiveType, quartileMethod, spreadMode, showQ1, showMed, showQ3, showIqr, decimalPlaces]);

  return (
    <div
      ref={rootRef}
      className="h-full w-full flex flex-col p-4 gap-3"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        cursor: cursorHidden ? 'none' : 'default',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-display font-bold text-base sm:text-lg">
          {active?.name ?? 'Presentation Mode'} — {effectiveType}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={showQ1 ? 'primary' : 'secondary'} onClick={() => setShowQ1((v) => !v)}>1: Q₁</Button>
          <Button size="sm" variant={showMed ? 'primary' : 'secondary'} onClick={() => setShowMed((v) => !v)}>2/Q: Median</Button>
          <Button size="sm" variant={showQ3 ? 'primary' : 'secondary'} onClick={() => setShowQ3((v) => !v)}>3: Q₃</Button>
          <Button size="sm" variant={showIqr ? 'primary' : 'secondary'} onClick={() => setShowIqr((v) => !v)}>I: IQR</Button>
          <Button size="sm" onClick={() => setStepIdx((s) => Math.max(1, s - 1))}><ChevronLeft className="w-3.5 h-3.5" /></Button>
          <Button size="sm" onClick={() => setPlaying((p) => !p)}>{playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}</Button>
          <Button size="sm" onClick={() => setStepIdx((s) => Math.min(5, s + 1))}><ChevronRight className="w-3.5 h-3.5" /></Button>
          <Button size="sm" onClick={() => rootRef.current?.requestFullscreen?.().catch(() => {})}>
            <Maximize2 className="w-3.5 h-3.5" />
          </Button>
          <Button size="sm" variant="danger" onClick={() => navigate(-1)}>
            <X className="w-3.5 h-3.5" />
            <span>Exit (Esc)</span>
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {model && <GraphCanvas model={model} layerKey={`pres-${active?.id}-${effectiveType}`} revealStage={stepIdx} minHeight={460} />}
      </div>
    </div>
  );
}
