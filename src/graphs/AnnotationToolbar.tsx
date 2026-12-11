import {
  ArrowUpRight,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  Highlighter,
  Minus,
  MousePointer,
  Move,
  Pencil,
  Redo2,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { useAnnotationStore, type AnnotationTool } from '../state/annotationStore';

const TOOLS: { id: AnnotationTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pointer', label: 'Interact', icon: MousePointer },
  { id: 'select', label: 'Move', icon: Move },
  { id: 'pencil', label: 'Pencil', icon: Pencil },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { id: 'rect', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'laser', label: 'Laser', icon: Sparkles },
];

const COLOURS = ['#d55e00', '#0072b2', '#009e73', '#e69f00', '#cc79a7', '#0f172a'];

export function AnnotationToolbar({ layerKey, compact = false }: { layerKey: string; compact?: boolean }) {
  const {
    activeTool,
    setTool,
    penColour,
    highlightColour,
    thickness,
    opacity,
    setOption,
    getLayer,
    undoLayer,
    redoLayer,
    clearLayer,
    toggleLayerVisibility,
  } = useAnnotationStore();

  const layer = getLayer(layerKey);

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs no-print"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex flex-wrap items-center gap-1">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              title={t.label}
              aria-label={t.label}
              onClick={() => setTool(t.id)}
              className="flex items-center gap-1 rounded px-2 py-1.5 min-h-[34px] cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface-muted)',
                color: active ? 'var(--accent-primary-fg)' : 'var(--text-primary)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {!compact && <span className="hidden xl:inline">{t.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="h-5 w-px mx-0.5" style={{ backgroundColor: 'var(--border-subtle)' }} />

      {/* Colours */}
      <div className="flex items-center gap-1">
        {COLOURS.map((c) => {
          const selected =
            (activeTool === 'highlighter' ? highlightColour : penColour) === c;
          return (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              onClick={() =>
                activeTool === 'highlighter'
                  ? setOption({ highlightColour: c })
                  : setOption({ penColour: c })
              }
              className="w-5 h-5 rounded-full border-2 cursor-pointer"
              style={{
                backgroundColor: c,
                borderColor: selected ? 'var(--text-primary)' : 'transparent',
              }}
            />
          );
        })}
      </div>

      {/* Thickness & Opacity */}
      <label className="flex items-center gap-1 ml-1">
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Size</span>
        <input
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={thickness}
          onChange={(e) => setOption({ thickness: Number(e.target.value) })}
          className="w-14"
        />
      </label>

      <label className="flex items-center gap-1">
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Alpha</span>
        <input
          type="range"
          min={0.2}
          max={1}
          step={0.1}
          value={opacity}
          onChange={(e) => setOption({ opacity: Number(e.target.value) })}
          className="w-12"
        />
      </label>

      <div className="flex items-center gap-1 ml-auto">
        <button
          type="button"
          aria-label="Undo annotation"
          disabled={layer.past.length === 0}
          onClick={() => undoLayer(layerKey)}
          className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Redo annotation"
          disabled={layer.future.length === 0}
          onClick={() => redoLayer(layerKey)}
          className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label={layer.visible ? 'Hide annotations' : 'Show annotations'}
          onClick={() => toggleLayerVisibility(layerKey)}
          className="p-1.5 rounded border cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          aria-label="Clear annotations"
          onClick={() => clearLayer(layerKey)}
          className="p-1.5 rounded border cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)', color: 'var(--status-error)' }}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
