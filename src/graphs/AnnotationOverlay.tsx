import { useRef, useState } from 'react';
import { useAnnotationStore } from '../state/annotationStore';
import type { AnnotationObject } from '../storage/indexedDb';

export interface CoordMapper {
  toPixel: (pt: { x: number; y: number }) => { px: number; py: number };
  toCoord: (px: number, py: number) => { x: number; y: number };
}

interface AnnotationOverlayProps {
  layerKey: string;
  width: number;
  height: number;
  mapper: CoordMapper;
}

export function AnnotationOverlay({ layerKey, width, height, mapper }: AnnotationOverlayProps) {
  const {
    activeTool,
    penColour,
    highlightColour,
    thickness,
    opacity,
    fontSize,
    arrowStyle,
    getLayer,
    addObject,
    updateObject,
    removeObject,
  } = useAnnotationStore();

  const layer = getLayer(layerKey);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draft, setDraft] = useState<AnnotationObject | null>(null);
  const [laserTrail, setLaserTrail] = useState<{ x: number; y: number; ts: number }[]>([]);
  const [dragMove, setDragMove] = useState<{ id: string; startCoord: { x: number; y: number }; orig: AnnotationObject } | null>(null);
  const [pendingTextCoord, setPendingTextCoord] = useState<{ x: number; y: number } | null>(null);
  const [textDraft, setTextDraft] = useState('');

  const isInteractive = activeTool !== 'pointer';

  const getLocalPx = (e: React.PointerEvent): { px: number; py: number } => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { px: 0, py: 0 };
    return { px: e.clientX - rect.left, py: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isInteractive) return;
    e.stopPropagation();
    const { px, py } = getLocalPx(e);
    const coord = mapper.toCoord(px, py);

    if (activeTool === 'text') {
      setPendingTextCoord(coord);
      setTextDraft('');
      return;
    }

    if (activeTool === 'eraser' || activeTool === 'select') {
      // Hit testing handled on individual objects too, but fallback here
      return;
    }

    (e.currentTarget as Element).setPointerCapture(e.pointerId);

    if (activeTool === 'laser') {
      setLaserTrail([{ x: px, y: py, ts: Date.now() }]);
      return;
    }

    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (activeTool === 'pencil' || activeTool === 'highlighter') {
      setDraft({
        id,
        tool: activeTool,
        colour: activeTool === 'highlighter' ? highlightColour : penColour,
        thickness: activeTool === 'highlighter' ? Math.max(10, thickness * 4) : thickness,
        opacity: activeTool === 'highlighter' ? 0.35 : opacity,
        points: [coord],
      });
    } else {
      setDraft({
        id,
        tool: activeTool,
        colour: penColour,
        thickness,
        opacity,
        x1: coord.x,
        y1: coord.y,
        x2: coord.x,
        y2: coord.y,
        arrowStyle,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const { px, py } = getLocalPx(e);
    if (activeTool === 'laser' && e.buttons > 0) {
      const now = Date.now();
      setLaserTrail((prev) => [...prev.filter((p) => now - p.ts < 850), { x: px, y: py, ts: now }]);
      return;
    }

    const coord = mapper.toCoord(px, py);

    if (dragMove) {
      const dx = coord.x - dragMove.startCoord.x;
      const dy = coord.y - dragMove.startCoord.y;
      const orig = dragMove.orig;
      if (orig.points) {
        updateObject(layerKey, dragMove.id, {
          points: orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
        });
      } else if (orig.x1 !== undefined && orig.y1 !== undefined) {
        updateObject(layerKey, dragMove.id, {
          x1: orig.x1 + dx,
          y1: orig.y1 + dy,
          x2: orig.x2 !== undefined ? orig.x2 + dx : undefined,
          y2: orig.y2 !== undefined ? orig.y2 + dy : undefined,
        });
      }
      return;
    }

    if (!draft) return;
    if (draft.tool === 'pencil' || draft.tool === 'highlighter') {
      setDraft({ ...draft, points: [...(draft.points ?? []), coord] });
    } else {
      setDraft({ ...draft, x2: coord.x, y2: coord.y });
    }
  };

  const handlePointerUp = () => {
    if (activeTool === 'laser') {
      window.setTimeout(() => setLaserTrail([]), 850);
      return;
    }
    if (dragMove) {
      setDragMove(null);
      return;
    }
    if (draft) {
      addObject(layerKey, draft);
      setDraft(null);
    }
  };

  const renderObject = (obj: AnnotationObject) => {
    const commonPointerProps = {
      style: { cursor: activeTool === 'eraser' ? 'crosshair' : activeTool === 'select' ? 'move' : 'inherit' },
      onPointerDown: (e: React.PointerEvent) => {
        if (activeTool === 'eraser') {
          e.stopPropagation();
          removeObject(layerKey, obj.id);
        } else if (activeTool === 'select') {
          e.stopPropagation();
          const { px, py } = getLocalPx(e);
          setDragMove({ id: obj.id, startCoord: mapper.toCoord(px, py), orig: structuredClone(obj) });
        }
      },
    };

    if ((obj.tool === 'pencil' || obj.tool === 'highlighter') && obj.points && obj.points.length > 0) {
      const d = obj.points
        .map((pt, i) => {
          const { px, py } = mapper.toPixel(pt);
          return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
        })
        .join(' ');
      return (
        <path
          key={obj.id}
          d={d}
          fill="none"
          stroke={obj.colour}
          strokeWidth={obj.thickness}
          strokeOpacity={obj.opacity}
          strokeLinecap="round"
          strokeLinejoin="round"
          {...commonPointerProps}
        />
      );
    }

    if (obj.x1 === undefined || obj.y1 === undefined) return null;
    const p1 = mapper.toPixel({ x: obj.x1, y: obj.y1 });
    const p2 = mapper.toPixel({ x: obj.x2 ?? obj.x1, y: obj.y2 ?? obj.y1 });

    if (obj.tool === 'text') {
      return (
        <text
          key={obj.id}
          x={p1.px}
          y={p1.py}
          fill={obj.colour}
          fillOpacity={obj.opacity}
          fontSize={obj.fontSize ?? 14}
          fontWeight={600}
          {...commonPointerProps}
        >
          {obj.text}
        </text>
      );
    }

    if (obj.tool === 'line' || obj.tool === 'arrow') {
      const angle = Math.atan2(p2.py - p1.py, p2.px - p1.px);
      const headLen = 10 + obj.thickness;
      const a1 = angle - Math.PI / 6;
      const a2 = angle + Math.PI / 6;
      return (
        <g key={obj.id} {...commonPointerProps}>
          <line
            x1={p1.px}
            y1={p1.py}
            x2={p2.px}
            y2={p2.py}
            stroke={obj.colour}
            strokeWidth={obj.thickness}
            strokeOpacity={obj.opacity}
            strokeLinecap="round"
          />
          {obj.tool === 'arrow' && (
            <path
              d={`M ${p2.px - headLen * Math.cos(a1)} ${p2.py - headLen * Math.sin(a1)} L ${p2.px} ${p2.py} L ${p2.px - headLen * Math.cos(a2)} ${p2.py - headLen * Math.sin(a2)}`}
              fill="none"
              stroke={obj.colour}
              strokeWidth={obj.thickness}
              strokeOpacity={obj.opacity}
              strokeLinecap="round"
            />
          )}
        </g>
      );
    }

    if (obj.tool === 'rect') {
      const x = Math.min(p1.px, p2.px);
      const y = Math.min(p1.py, p2.py);
      const w = Math.abs(p2.px - p1.px);
      const h = Math.abs(p2.py - p1.py);
      return (
        <rect
          key={obj.id}
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke={obj.colour}
          strokeWidth={obj.thickness}
          strokeOpacity={obj.opacity}
          {...commonPointerProps}
        />
      );
    }

    if (obj.tool === 'circle') {
      const r = Math.hypot(p2.px - p1.px, p2.py - p1.py);
      return (
        <circle
          key={obj.id}
          cx={p1.px}
          cy={p1.py}
          r={r}
          fill="none"
          stroke={obj.colour}
          strokeWidth={obj.thickness}
          strokeOpacity={obj.opacity}
          {...commonPointerProps}
        />
      );
    }

    if (obj.tool === 'ellipse') {
      const rx = Math.abs(p2.px - p1.px);
      const ry = Math.abs(p2.py - p1.py);
      return (
        <ellipse
          key={obj.id}
          cx={p1.px}
          cy={p1.py}
          rx={rx}
          ry={ry}
          fill="none"
          stroke={obj.colour}
          strokeWidth={obj.thickness}
          strokeOpacity={obj.opacity}
          {...commonPointerProps}
        />
      );
    }

    return null;
  };

  return (
    <>
      <svg
        ref={svgRef}
        data-annotation-svg="true"
        width={width}
        height={height}
        className="absolute inset-0"
        style={{
          pointerEvents: isInteractive ? 'auto' : 'none',
          touchAction: isInteractive ? 'none' : 'auto',
          zIndex: 10,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {layer.visible && layer.objects.map(renderObject)}
        {draft && renderObject(draft)}
        {laserTrail.length > 1 && (
          <polyline
            fill="none"
            stroke="#ef4444"
            strokeWidth={4}
            strokeLinecap="round"
            strokeOpacity={0.8}
            points={laserTrail.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        )}
      </svg>

      {pendingTextCoord && (
        <div
          className="absolute z-20 rounded-md border p-2 flex items-center gap-1.5"
          style={{
            left: Math.min(Math.max(8, mapper.toPixel(pendingTextCoord).px), Math.max(8, width - 220)),
            top: Math.min(Math.max(8, mapper.toPixel(pendingTextCoord).py), Math.max(8, height - 60)),
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <input
            type="text"
            autoFocus
            value={textDraft}
            placeholder="Annotation text…"
            onChange={(e) => setTextDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && textDraft.trim()) {
                addObject(layerKey, {
                  id: `ann-${Date.now()}`,
                  tool: 'text',
                  colour: penColour,
                  thickness,
                  opacity,
                  fontSize,
                  x1: pendingTextCoord.x,
                  y1: pendingTextCoord.y,
                  text: textDraft.trim(),
                });
                setPendingTextCoord(null);
              } else if (e.key === 'Escape') {
                setPendingTextCoord(null);
              }
            }}
            className="rounded border px-2 py-1 text-xs w-36"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (textDraft.trim()) {
                addObject(layerKey, {
                  id: `ann-${Date.now()}`,
                  tool: 'text',
                  colour: penColour,
                  thickness,
                  opacity,
                  fontSize,
                  x1: pendingTextCoord.x,
                  y1: pendingTextCoord.y,
                  text: textDraft.trim(),
                });
              }
              setPendingTextCoord(null);
            }}
            className="px-2 py-1 rounded text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
          >
            Add
          </button>
        </div>
      )}
    </>
  );
}
