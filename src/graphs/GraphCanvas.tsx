import { useEffect, useMemo, useRef, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { arc as d3Arc, curveMonotoneX, line as d3Line } from 'd3-shape';
import {
  Download,
  Eye,
  Maximize2,
  Minimize2,
  PenTool,
  Printer,
  RotateCcw,
  Table,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatNumber } from '../engine/format';
import { generateTicks } from '../engine/graphModels';
import type { GraphModel, GraphPoint } from '../engine/types';
import { useGraphStore } from '../state/graphStore';
import { useSettingsStore } from '../state/settingsStore';
import { useUiStore } from '../state/uiStore';
import { Button } from '../components/ui/Primitives';
import { AnnotationOverlay, type CoordMapper } from './AnnotationOverlay';
import { AnnotationToolbar } from './AnnotationToolbar';
import { exportSvgAsPng, exportSvgElement } from './exportGraph';

const SERIES_COLOURS = [
  'var(--graph-series-1)',
  'var(--graph-series-2)',
  'var(--graph-series-3)',
  'var(--graph-series-4)',
  'var(--graph-series-5)',
  'var(--graph-series-6)',
];

interface GraphCanvasProps {
  model: GraphModel;
  layerKey?: string;
  revealStage?: number; // For StepPlayer construction animation (0..5)
  onEditPoint?: (editableIndex: number, newValue: number, newX?: number) => void;
  minHeight?: number;
  enableAnnotations?: boolean;
}

export function GraphCanvas({
  model,
  layerKey = 'default-graph',
  revealStage = 99,
  onEditPoint,
  minHeight = 360,
  enableAnnotations = true,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState({ width: 640, height: 420 });
  const [hoverPx, setHoverPx] = useState<{ px: number; py: number } | null>(null);
  const [panStart, setPanStart] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [draggingMarker, setDraggingMarker] = useState<{ editableIndex: number; label: string } | null>(null);
  const [showAnnotBar, setShowAnnotBar] = useState(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const {
    view,
    setView,
    resetView,
    selectedId,
    setSelectedId,
    showDataTable,
    setShowDataTable,
    getCustom,
  } = useGraphStore();
  const custom = getCustom(model.type);

  const { decimalPlaces, graphTextScale, curtainClosed, setCurtainClosed } = useSettingsStore();
  const { expandedWorkspace, setExpandedWorkspace } = useUiStore();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        const h = Math.max(minHeight, Math.floor(entry.contentRect.height));
        setSize({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [minHeight]);

  // Keyboard shortcuts for zoom/fullscreen/reset (disabled while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '+' || e.key === '=') {
        setView({ zoom: Math.min(5, view.zoom * 1.2) });
      } else if (e.key === '-') {
        setView({ zoom: Math.max(0.5, view.zoom / 1.2) });
      } else if (e.key === '0') {
        resetView();
      } else if (e.key.toLowerCase() === 'f') {
        handleFullscreen();
      } else if (e.key === 'Escape' && expandedWorkspace) {
        setExpandedWorkspace(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view.zoom, expandedWorkspace, setView, resetView, setExpandedWorkspace]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => setExpandedWorkspace(false));
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => setExpandedWorkspace(!expandedWorkspace));
    } else {
      setExpandedWorkspace(!expandedWorkspace);
    }
  };

  const margin = {
    top: 44,
    right: 28,
    bottom: 58,
    left: 66,
  };

  const plotW = Math.max(120, size.width - margin.left - margin.right);
  const plotH = Math.max(120, size.height - margin.top - margin.bottom);

  // Compute zoomed/panned domain (view transform only, never alters data/axis settings)
  const xSpan = model.xAxis.max - model.xAxis.min;
  const ySpan = model.yAxis.max - model.yAxis.min;
  const visXSpan = xSpan / view.zoom;
  const visYSpan = ySpan / view.zoom;
  const xDomMin = model.xAxis.min + (xSpan - visXSpan) / 2 - view.panX * (visXSpan / plotW);
  const xDomMax = xDomMin + visXSpan;
  const yDomMin = model.yAxis.min + (ySpan - visYSpan) / 2 + view.panY * (visYSpan / plotH);
  const yDomMax = yDomMin + visYSpan;

  const xScale = useMemo(
    () => scaleLinear().domain([xDomMin, xDomMax]).range([margin.left, margin.left + plotW]),
    [xDomMin, xDomMax, margin.left, plotW],
  );
  const yScale = useMemo(
    () => scaleLinear().domain([yDomMin, yDomMax]).range([margin.top + plotH, margin.top]),
    [yDomMin, yDomMax, margin.top, plotH],
  );

  const coordMapper: CoordMapper = useMemo(
    () => ({
      toPixel: (pt) => ({ px: xScale(pt.x), py: yScale(pt.y) }),
      toCoord: (px, py) => ({ x: xScale.invert(px), y: yScale.invert(py) }),
    }),
    [xScale, yScale],
  );

  const xTicks = useMemo(
    () =>
      model.isCategoricalX
        ? (model.xCategories ?? []).map((_, i) => i + 0.5)
        : generateTicks(xDomMin, xDomMax, model.xAxis.majorStep),
    [model.isCategoricalX, model.xCategories, xDomMin, xDomMax, model.xAxis.majorStep],
  );
  const yTicks = useMemo(
    () => generateTicks(yDomMin, yDomMax, model.yAxis.majorStep),
    [yDomMin, yDomMax, model.yAxis.majorStep],
  );

  const fontSize = Math.round(custom.fontSize * graphTextScale * (expandedWorkspace ? 1.2 : 1));
  const strokeW = custom.lineThickness * (expandedWorkspace ? 1.2 : 1);
  const ptRadius = custom.pointSize * (expandedWorkspace ? 1.2 : 1);

  const handleWheel = (e: React.WheelEvent) => {
    if (model.type === 'pie-chart') return;
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    const nextZoom = Math.max(0.5, Math.min(8, view.zoom * factor));
    if (!rect || Math.abs(nextZoom - view.zoom) < 1e-9) {
      setView({ zoom: nextZoom });
      return;
    }
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const dataX = xScale.invert(px);
    const dataY = yScale.invert(py);
    const normX = (px - margin.left) / plotW - 0.5;
    const normY = (py - margin.top) / plotH - 0.5;
    const newVisX = xSpan / nextZoom;
    const newVisY = ySpan / nextZoom;
    const newCenterX = dataX - normX * newVisX;
    const newCenterY = dataY + normY * newVisY;
    const newPanX = ((model.xAxis.min + xSpan / 2 - newCenterX) * plotW) / newVisX;
    const newPanY = ((newCenterY - (model.yAxis.min + ySpan / 2)) * plotH) / newVisY;
    setView({ zoom: nextZoom, panX: newPanX, panY: newPanY });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (model.type === 'pie-chart') return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartZoomRef.current = view.zoom;
      setPanStart(null);
      return;
    }
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPanStart({ x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointersRef.current.size === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.max(0.5, Math.min(8, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
      setView({ zoom: nextZoom });
      return;
    }

    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    setHoverPx({ px, py });

    if (draggingMarker && onEditPoint) {
      const dataY = Math.max(0, Math.round(yScale.invert(py)));
      const dataX = xScale.invert(px);
      onEditPoint(draggingMarker.editableIndex, dataY, dataX);
      return;
    }

    if (panStart) {
      setView({
        panX: panStart.panX + (e.clientX - panStart.x),
        panY: panStart.panY + (e.clientY - panStart.y),
      });
    }
  };

  const handlePointerUp = (e?: React.PointerEvent) => {
    if (e) activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartDistRef.current = null;
    setPanStart(null);
    setDraggingMarker(null);
  };

  const hoverCoord = hoverPx
    ? { x: xScale.invert(hoverPx.px), y: yScale.invert(hoverPx.py) }
    : null;

  const isPie = model.type === 'pie-chart';

  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 no-print">
        <div className="flex flex-wrap items-center gap-1">
          {!isPie && (
            <>
              <Button size="sm" aria-label="Zoom in" onClick={() => setView({ zoom: Math.min(6, view.zoom * 1.25) })}>
                <ZoomIn className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" aria-label="Zoom out" onClick={() => setView({ zoom: Math.max(0.5, view.zoom / 1.25) })}>
                <ZoomOut className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" aria-label="Reset zoom" onClick={resetView}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant={showDataTable ? 'primary' : 'secondary'}
            onClick={() => setShowDataTable(!showDataTable)}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Table</span>
          </Button>
          {enableAnnotations && (
            <Button
              size="sm"
              variant={showAnnotBar ? 'primary' : 'secondary'}
              onClick={() => setShowAnnotBar((v) => !v)}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Annotate</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            onClick={() => {
              if (svgRef.current) exportSvgAsPng(svgRef.current, model.title || 'graph');
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (svgRef.current) exportSvgElement(svgRef.current, model.title || 'graph');
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>SVG</span>
          </Button>
          <Button size="sm" onClick={() => window.print()} aria-label="Print graph">
            <Printer className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            aria-label={expandedWorkspace ? 'Exit expanded view' : 'Expand graph'}
            onClick={() => setExpandedWorkspace(!expandedWorkspace)}
          >
            {expandedWorkspace ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
          <Button size="sm" onClick={handleFullscreen} aria-label="Full screen">
            <span>Full</span>
          </Button>
        </div>
      </div>

      {showAnnotBar && enableAnnotations && <AnnotationToolbar layerKey={layerKey} />}

      {/* Warnings & Notes */}
      {(model.warnings.length > 0 || model.notes.length > 0) && (
        <div className="space-y-1 text-xs">
          {model.warnings.map((w, i) => (
            <div
              key={`warn-${i}`}
              className="rounded border px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--status-warning-bg)',
                borderColor: 'var(--status-warning)',
                color: 'var(--status-warning)',
              }}
            >
              {w}
            </div>
          ))}
          {model.notes.map((n, i) => (
            <div key={`note-${i}`} style={{ color: 'var(--text-muted)' }}>
              {n}
            </div>
          ))}
        </div>
      )}

      {/* Main SVG Canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[340px] rounded-lg border overflow-hidden select-none"
        style={{
          backgroundColor: custom.bgColourOverride || 'var(--graph-bg)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <svg
          ref={svgRef}
          width={size.width}
          height={size.height}
          role="img"
          aria-label={model.title}
          style={{ touchAction: 'none', display: 'block' }}
          onWheel={handleWheel}
          onDoubleClick={resetView}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoverPx(null);
            setPanStart(null);
          }}
        >
          <defs>
            <clipPath id={`plot-clip-${layerKey}`}>
              <rect x={margin.left} y={margin.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {/* Title */}
          <text
            x={size.width / 2}
            y={24}
            textAnchor="middle"
            fontSize={fontSize + 3}
            fontWeight={700}
            fill="var(--graph-text)"
          >
            {custom.titleOverride || model.title}
          </text>

          {isPie && model.sectors ? (
            <g transform={`translate(${size.width / 2}, ${size.height / 2 + 8})`}>
              {(() => {
                const radius = Math.max(46, Math.min(plotW, plotH) * 0.34);
                const arcGen = d3Arc<unknown, { startAngle: number; endAngle: number }>()
                  .innerRadius(0)
                  .outerRadius(radius);

                // Compute leader positions and separate overlapping labels on each side
                const items = model.sectors.map((sec, idx) => {
                  const sRad = (sec.startAngle * Math.PI) / 180;
                  const eRad = (sec.endAngle * Math.PI) / 180;
                  const midRad = (sRad + eRad) / 2;
                  const outerX = Math.sin(midRad) * radius * 0.96;
                  const outerY = -Math.cos(midRad) * radius * 0.96;
                  const elbowX = Math.sin(midRad) * (radius * 1.16);
                  const elbowY = -Math.cos(midRad) * (radius * 1.16);
                  const rightSide = Math.sin(midRad) >= 0;
                  return {
                    sec,
                    idx,
                    d: arcGen({ startAngle: sRad, endAngle: eRad }) ?? '',
                    outerX,
                    outerY,
                    elbowX,
                    elbowY,
                    rightSide,
                    anchorX: elbowX + (rightSide ? 18 : -18),
                    anchorY: elbowY,
                  };
                });

                const minGap = Math.max(15, fontSize + 4);
                const adjustSide = (sideItems: typeof items) => {
                  const sorted = [...sideItems].sort((a, b) => a.anchorY - b.anchorY);
                  for (let i = 1; i < sorted.length; i++) {
                    if (sorted[i].anchorY - sorted[i - 1].anchorY < minGap) {
                      sorted[i].anchorY = sorted[i - 1].anchorY + minGap;
                    }
                  }
                  const maxAllowed = radius * 1.25;
                  if (sorted.length > 0 && sorted[sorted.length - 1].anchorY > maxAllowed) {
                    const overflow = sorted[sorted.length - 1].anchorY - maxAllowed;
                    for (const it of sorted) it.anchorY -= Math.min(overflow, it.anchorY + radius * 1.25);
                  }
                };
                adjustSide(items.filter((it) => it.rightSide));
                adjustSide(items.filter((it) => !it.rightSide));

                return items.map(({ sec, idx, d, outerX, outerY, elbowX, anchorX, anchorY, rightSide }) => {
                  const isSel = selectedId === `pie-${idx}`;
                  return (
                    <g
                      key={sec.label}
                      onClick={() => setSelectedId(`pie-${idx}`)}
                      className="cursor-pointer"
                    >
                      <path
                        d={d}
                        fill={SERIES_COLOURS[sec.colourIndex]}
                        fillOpacity={isSel ? 1 : 0.88}
                        stroke="var(--graph-bg)"
                        strokeWidth={isSel ? 3 : 1.5}
                      />
                      <polyline
                        fill="none"
                        stroke="var(--graph-axis)"
                        strokeWidth={1}
                        points={`${outerX},${outerY} ${elbowX},${anchorY} ${anchorX},${anchorY}`}
                      />
                      <text
                        x={anchorX + (rightSide ? 4 : -4)}
                        y={anchorY + 4}
                        textAnchor={rightSide ? 'start' : 'end'}
                        fontSize={Math.max(10, fontSize - 1)}
                        fill="var(--graph-text)"
                      >
                        {sec.label} ({formatNumber(sec.percentage, 1)}% · {formatNumber(sec.angle, 0)}°)
                      </text>
                    </g>
                  );
                });
              })()}
            </g>
          ) : (
            <>
              {/* Minor & Major Gridlines */}
              {revealStage >= 1 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {custom.showMinorGrid &&
                    !model.isCategoricalX &&
                    model.xAxis.minorDivisions > 1 &&
                    xTicks.slice(0, -1).map((t, i) => {
                      const subStep = (xTicks[i + 1] - t) / model.xAxis.minorDivisions;
                      return Array.from({ length: model.xAxis.minorDivisions - 1 }, (_, m) => {
                        const xPos = xScale(t + (m + 1) * subStep);
                        return (
                          <line
                            key={`xmin-${i}-${m}`}
                            x1={xPos}
                            y1={margin.top}
                            x2={xPos}
                            y2={margin.top + plotH}
                            stroke="var(--graph-grid-minor)"
                            strokeWidth={0.75}
                          />
                        );
                      });
                    })}

                  {custom.showMinorGrid &&
                    model.yAxis.minorDivisions > 1 &&
                    yTicks.slice(0, -1).map((t, i) => {
                      const subStep = (yTicks[i + 1] - t) / model.yAxis.minorDivisions;
                      return Array.from({ length: model.yAxis.minorDivisions - 1 }, (_, m) => {
                        const yPos = yScale(t + (m + 1) * subStep);
                        return (
                          <line
                            key={`ymin-${i}-${m}`}
                            x1={margin.left}
                            y1={yPos}
                            x2={margin.left + plotW}
                            y2={yPos}
                            stroke="var(--graph-grid-minor)"
                            strokeWidth={0.75}
                          />
                        );
                      });
                    })}

                  {custom.showMajorGrid &&
                    xTicks.map((t) => (
                      <line
                        key={`xmaj-${t}`}
                        x1={xScale(t)}
                        y1={margin.top}
                        x2={xScale(t)}
                        y2={margin.top + plotH}
                        stroke="var(--graph-grid-major)"
                        strokeWidth={1}
                      />
                    ))}

                  {custom.showMajorGrid &&
                    yTicks.map((t) => (
                      <line
                        key={`ymaj-${t}`}
                        x1={margin.left}
                        y1={yScale(t)}
                        x2={margin.left + plotW}
                        y2={yScale(t)}
                        stroke="var(--graph-grid-major)"
                        strokeWidth={1}
                      />
                    ))}
                </g>
              )}

              {/* Shaded regions (e.g. IQR shading) */}
              {revealStage >= 4 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(model.shadedRegions ?? []).map((reg) => {
                    const rx1 = xScale(reg.x1);
                    const rx2 = xScale(reg.x2);
                    const ry1 = yScale(reg.y2);
                    const ry2 = yScale(reg.y1);
                    return (
                      <g key={reg.id}>
                        <rect
                          x={Math.min(rx1, rx2)}
                          y={Math.min(ry1, ry2)}
                          width={Math.abs(rx2 - rx1)}
                          height={Math.abs(ry2 - ry1)}
                          fill={SERIES_COLOURS[reg.colourIndex]}
                          fillOpacity={0.14}
                        />
                        {reg.label && (
                          <text
                            x={(rx1 + rx2) / 2}
                            y={Math.max(ry1, ry2) - 8}
                            textAnchor="middle"
                            fontSize={fontSize}
                            fontWeight={600}
                            fill="var(--graph-text)"
                          >
                            {reg.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Bars */}
              {revealStage >= 4 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(model.bars ?? []).map((bar) => {
                    const bx1 = xScale(bar.x1);
                    const bx2 = xScale(bar.x2);
                    const byTop = yScale(bar.y);
                    const byZero = yScale(Math.max(yDomMin, 0));
                    const isSel = selectedId === bar.id;
                    return (
                      <g key={bar.id}>
                        <rect
                          x={Math.min(bx1, bx2)}
                          y={Math.min(byTop, byZero)}
                          width={Math.max(2, Math.abs(bx2 - bx1))}
                          height={Math.max(1, Math.abs(byZero - byTop))}
                          fill={custom.seriesColourOverride || SERIES_COLOURS[bar.colourIndex]}
                          fillOpacity={isSel ? 0.95 : 0.78}
                          stroke="var(--graph-axis)"
                          strokeWidth={isSel ? 2.5 : 1}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(bar.id);
                          }}
                        />
                        {onEditPoint && bar.editableIndex !== undefined && (
                          <rect
                            x={Math.min(bx1, bx2)}
                            y={byTop - 5}
                            width={Math.max(4, Math.abs(bx2 - bx1))}
                            height={10}
                            fill="transparent"
                            className="cursor-ns-resize"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setDraggingMarker({ editableIndex: bar.editableIndex!, label: bar.label });
                            }}
                          />
                        )}
                        {custom.showDataLabels && (
                          <text
                            x={(bx1 + bx2) / 2}
                            y={byTop - 6}
                            textAnchor="middle"
                            fontSize={Math.max(10, fontSize - 1)}
                            fill="var(--graph-text)"
                          >
                            {formatNumber(bar.value, decimalPlaces)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Polylines */}
              {revealStage >= 4 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(model.polylines ?? []).map((poly) => {
                    const lineGen = d3Line<GraphPoint>()
                      .x((p) => xScale(p.x))
                      .y((p) => yScale(p.y));
                    if (poly.smooth) lineGen.curve(curveMonotoneX);
                    const d = lineGen(poly.points) ?? '';
                    return (
                      <path
                        key={poly.id}
                        d={d}
                        fill="none"
                        stroke={custom.seriesColourOverride || SERIES_COLOURS[poly.seriesIndex % 6]}
                        strokeWidth={strokeW}
                        strokeDasharray={poly.dashed ? '6 4' : undefined}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
              )}

              {/* Points */}
              {revealStage >= 3 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(model.points ?? []).map((pt) => {
                    const cx = xScale(pt.x);
                    const cy = yScale(pt.y);
                    const isSel = selectedId === pt.id;
                    return (
                      <g key={pt.id}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSel ? ptRadius + 2.5 : pt.radius ?? ptRadius}
                          fill={SERIES_COLOURS[pt.seriesIndex % 6]}
                          stroke="var(--graph-bg)"
                          strokeWidth={1.5}
                          className={onEditPoint && pt.editableIndex !== undefined ? 'cursor-grab' : 'cursor-pointer'}
                          onPointerDown={(e) => {
                            if (onEditPoint && pt.editableIndex !== undefined) {
                              e.stopPropagation();
                              setDraggingMarker({ editableIndex: pt.editableIndex, label: pt.label ?? '' });
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(pt.id);
                          }}
                        />
                        {custom.showDataLabels && pt.label && (
                          <text x={cx} y={cy - ptRadius - 4} textAnchor="middle" fontSize={10} fill="var(--graph-text)">
                            {pt.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Box Plots */}
              {revealStage >= 4 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(model.boxPlots ?? []).map((bp) => {
                    const cy = yScale(bp.yCenter);
                    const halfH = (bp.height * plotH) / 2;
                    const xMin = xScale(bp.min);
                    const xQ1 = xScale(bp.q1);
                    const xMed = xScale(bp.median);
                    const xQ3 = xScale(bp.q3);
                    const xMax = xScale(bp.max);
                    const col = SERIES_COLOURS[bp.colourIndex % 6];

                    return (
                      <g key={bp.id}>
                        <line x1={xMin} y1={cy} x2={xQ1} y2={cy} stroke={col} strokeWidth={strokeW} />
                        <line x1={xQ3} y1={cy} x2={xMax} y2={cy} stroke={col} strokeWidth={strokeW} />
                        <line x1={xMin} y1={cy - halfH * 0.45} x2={xMin} y2={cy + halfH * 0.45} stroke={col} strokeWidth={strokeW} />
                        <line x1={xMax} y1={cy - halfH * 0.45} x2={xMax} y2={cy + halfH * 0.45} stroke={col} strokeWidth={strokeW} />
                        <rect
                          x={xQ1}
                          y={cy - halfH}
                          width={Math.max(2, xQ3 - xQ1)}
                          height={halfH * 2}
                          fill={col}
                          fillOpacity={0.22}
                          stroke={col}
                          strokeWidth={strokeW}
                        />
                        <line x1={xMed} y1={cy - halfH} x2={xMed} y2={cy + halfH} stroke="var(--graph-series-4)" strokeWidth={strokeW + 1} />
                        <text x={xQ1} y={cy + halfH + 16} textAnchor="middle" fontSize={11} fill="var(--graph-text)">
                          Q₁ {formatNumber(bp.q1, decimalPlaces)}
                        </text>
                        <text x={xMed} y={cy - halfH - 8} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--graph-text)">
                          Med {formatNumber(bp.median, decimalPlaces)}
                        </text>
                        <text x={xQ3} y={cy + halfH + 16} textAnchor="middle" fontSize={11} fill="var(--graph-text)">
                          Q₃ {formatNumber(bp.q3, decimalPlaces)}
                        </text>
                        {(bp.outliers ?? []).map((ov, oi) => (
                          <circle
                            key={`out-${oi}`}
                            cx={xScale(ov)}
                            cy={cy}
                            r={4.5}
                            fill="var(--status-error)"
                            stroke="var(--graph-bg)"
                            strokeWidth={1}
                          />
                        ))}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Guides & Non-overlapping Labels (greedy collision avoidance + leader line) */}
              {revealStage >= 4 && (
                <g clipPath={`url(#plot-clip-${layerKey})`}>
                  {(() => {
                    const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
                    return (model.guides ?? []).map((g) => {
                      const gx1 = xScale(g.x1);
                      const gy1 = yScale(g.y1);
                      const gx2 = xScale(g.x2);
                      const gy2 = yScale(g.y2);
                      const boxW = Math.min(92, Math.max(66, (g.label?.length ?? 6) * 6.4 + 12));
                      const boxH = 16;
                      const prefX = Math.min(
                        margin.left + plotW - boxW / 2 - 4,
                        Math.max(margin.left + boxW / 2 + 4, (gx1 + gx2) / 2),
                      );
                      const isVert = Math.abs(gx1 - gx2) < 2;
                      const prefYBase = isVert
                        ? Math.max(margin.top + 16, Math.min(margin.top + plotH - 12, (gy1 + gy2) / 2))
                        : Math.max(margin.top + 16, Math.min(margin.top + plotH - 12, gy2 - 10));

                      let labelX = prefX;
                      let labelY = prefYBase;
                      const offsets = [0, -20, 20, -40, 40, -60, 60];
                      for (const dy of offsets) {
                        for (const dx of [0, 32, -32]) {
                          const cx = Math.min(margin.left + plotW - boxW / 2 - 4, Math.max(margin.left + boxW / 2 + 4, prefX + dx));
                          const cy = Math.min(margin.top + plotH - 8, Math.max(margin.top + 16, prefYBase + dy));
                          const cand = { x1: cx - boxW / 2 - 2, y1: cy - boxH + 1, x2: cx + boxW / 2 + 2, y2: cy + 5 };
                          const collides = placedBoxes.some(
                            (b) => !(cand.x2 < b.x1 || cand.x1 > b.x2 || cand.y2 < b.y1 || cand.y1 > b.y2),
                          );
                          if (!collides) {
                            labelX = cx;
                            labelY = cy;
                            placedBoxes.push(cand);
                            return (
                              <g key={g.id}>
                                <line
                                  x1={gx1}
                                  y1={gy1}
                                  x2={gx2}
                                  y2={gy2}
                                  stroke={SERIES_COLOURS[g.colourIndex % 6]}
                                  strokeWidth={2}
                                  strokeDasharray={g.dashed ? '5 4' : undefined}
                                />
                                {g.label && (
                                  <g>
                                    {(Math.abs(labelX - prefX) > 10 || Math.abs(labelY - prefYBase) > 16) && (
                                      <line
                                        x1={(gx1 + gx2) / 2}
                                        y1={(gy1 + gy2) / 2}
                                        x2={labelX}
                                        y2={labelY - 5}
                                        stroke={SERIES_COLOURS[g.colourIndex % 6]}
                                        strokeWidth={0.9}
                                        strokeOpacity={0.7}
                                      />
                                    )}
                                    <rect
                                      x={labelX - boxW / 2}
                                      y={labelY - 12}
                                      width={boxW}
                                      height={boxH}
                                      rx={3}
                                      fill="var(--graph-bg)"
                                      fillOpacity={0.92}
                                      stroke={SERIES_COLOURS[g.colourIndex % 6]}
                                      strokeWidth={0.9}
                                    />
                                    <text
                                      x={labelX}
                                      y={labelY}
                                      textAnchor="middle"
                                      fontSize={10}
                                      fontWeight={600}
                                      fill="var(--graph-text)"
                                    >
                                      {g.label}
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          }
                        }
                      }

                      placedBoxes.push({ x1: labelX - boxW / 2, y1: labelY - boxH, x2: labelX + boxW / 2, y2: labelY + 4 });
                      return (
                        <g key={g.id}>
                          <line
                            x1={gx1}
                            y1={gy1}
                            x2={gx2}
                            y2={gy2}
                            stroke={SERIES_COLOURS[g.colourIndex % 6]}
                            strokeWidth={2}
                            strokeDasharray={g.dashed ? '5 4' : undefined}
                          />
                          {g.label && (
                            <g>
                              <rect
                                x={labelX - boxW / 2}
                                y={labelY - 12}
                                width={boxW}
                                height={boxH}
                                rx={3}
                                fill="var(--graph-bg)"
                                fillOpacity={0.92}
                                stroke={SERIES_COLOURS[g.colourIndex % 6]}
                                strokeWidth={0.9}
                              />
                              <text
                                x={labelX}
                                y={labelY}
                                textAnchor="middle"
                                fontSize={10}
                                fontWeight={600}
                                fill="var(--graph-text)"
                              >
                                {g.label}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    });
                  })()}
                </g>
              )}

              {/* Axes & Tick Labels */}
              {revealStage >= 1 && (
                <g>
                  <line
                    x1={margin.left}
                    y1={margin.top + plotH}
                    x2={margin.left + plotW}
                    y2={margin.top + plotH}
                    stroke="var(--graph-axis)"
                    strokeWidth={1.5}
                  />
                  {model.type !== 'box-plot' && (
                    <line
                      x1={margin.left}
                      y1={margin.top}
                      x2={margin.left}
                      y2={margin.top + plotH}
                      stroke="var(--graph-axis)"
                      strokeWidth={1.5}
                    />
                  )}

                  {xTicks.map((t, idx) => {
                    const px = xScale(t);
                    if (px < margin.left - 1 || px > margin.left + plotW + 1) return null;
                    const textLabel = model.isCategoricalX
                      ? model.xCategories?.[idx] ?? String(t)
                      : formatNumber(t, 2);
                    return (
                      <g key={`xt-${idx}`}>
                        <line x1={px} y1={margin.top + plotH} x2={px} y2={margin.top + plotH + 5} stroke="var(--graph-axis)" />
                        <text
                          x={px}
                          y={margin.top + plotH + 19}
                          textAnchor="middle"
                          fontSize={fontSize}
                          fill="var(--graph-text)"
                        >
                          {textLabel}
                        </text>
                      </g>
                    );
                  })}

                  {model.type !== 'box-plot' &&
                    yTicks.map((t, idx) => {
                      const py = yScale(t);
                      if (py < margin.top - 1 || py > margin.top + plotH + 1) return null;
                      return (
                        <g key={`yt-${idx}`}>
                          <line x1={margin.left - 5} y1={py} x2={margin.left} y2={py} stroke="var(--graph-axis)" />
                          <text
                            x={margin.left - 9}
                            y={py + 4}
                            textAnchor="end"
                            fontSize={fontSize}
                            fill="var(--graph-text)"
                          >
                            {formatNumber(t, 2)}
                          </text>
                        </g>
                      );
                    })}

                  {/* Axis Labels */}
                  {revealStage >= 2 && (
                    <>
                      <text
                        x={margin.left + plotW / 2}
                        y={size.height - 12}
                        textAnchor="middle"
                        fontSize={fontSize + 1}
                        fontWeight={600}
                        fill="var(--graph-text)"
                      >
                        {custom.xAxis.label || model.xAxis.label}
                      </text>
                      {model.yAxis.label && (
                        <text
                          transform={`translate(18, ${margin.top + plotH / 2}) rotate(-90)`}
                          textAnchor="middle"
                          fontSize={fontSize + 1}
                          fontWeight={600}
                          fill="var(--graph-text)"
                        >
                          {custom.yAxis.label || model.yAxis.label}
                        </text>
                      )}
                    </>
                  )}
                </g>
              )}

              {/* Hover Crosshair & Readout */}
              {hoverPx &&
                hoverCoord &&
                hoverPx.px >= margin.left &&
                hoverPx.px <= margin.left + plotW &&
                hoverPx.py >= margin.top &&
                hoverPx.py <= margin.top + plotH && (
                  <g pointerEvents="none">
                    <line
                      x1={hoverPx.px}
                      y1={margin.top}
                      x2={hoverPx.px}
                      y2={margin.top + plotH}
                      stroke="var(--text-muted)"
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                    <line
                      x1={margin.left}
                      y1={hoverPx.py}
                      x2={margin.left + plotW}
                      y2={hoverPx.py}
                      stroke="var(--text-muted)"
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                    <rect
                      x={Math.min(hoverPx.px + 8, size.width - 135)}
                      y={Math.max(margin.top + 4, hoverPx.py - 26)}
                      width={126}
                      height={20}
                      rx={4}
                      fill="var(--bg-surface)"
                      stroke="var(--border-hairline)"
                    />
                    <text
                      x={Math.min(hoverPx.px + 14, size.width - 129)}
                      y={Math.max(margin.top + 18, hoverPx.py - 12)}
                      fontSize={11}
                      fill="var(--text-primary)"
                    >
                      ({formatNumber(hoverCoord.x, decimalPlaces)}, {formatNumber(hoverCoord.y, decimalPlaces)})
                    </text>
                  </g>
                )}

              {/* Legend */}
              {custom.showLegend && model.polylines && model.polylines.length > 0 && (
                <g transform={`translate(${margin.left + 10}, ${margin.top + 10})`}>
                  {model.polylines.map((poly, i) => (
                    <g key={poly.id} transform={`translate(${i * 145}, 0)`}>
                      <line
                        x1={0}
                        y1={6}
                        x2={20}
                        y2={6}
                        stroke={SERIES_COLOURS[poly.seriesIndex % 6]}
                        strokeWidth={3}
                        strokeDasharray={poly.dashed ? '5 3' : undefined}
                      />
                      <text x={25} y={10} fontSize={11} fill="var(--graph-text)">
                        {poly.label}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </>
          )}
        </svg>

        {/* Annotation Layer */}
        {enableAnnotations && !isPie && (
          <AnnotationOverlay
            layerKey={layerKey}
            width={size.width}
            height={size.height}
            mapper={coordMapper}
          />
        )}

        {/* Teacher's Curtain */}
        {curtainClosed && (
          <div
            className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center"
            style={{ backgroundColor: 'var(--bg-surface-muted)' }}
          >
            <p className="text-base font-semibold">Graph Curtain Closed</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Prepared graph is hidden until the teacher reveals it.
            </p>
            <Button className="mt-3" variant="primary" onClick={() => setCurtainClosed(false)}>
              <Eye className="w-4 h-4" /> Reveal Graph
            </Button>
          </div>
        )}
      </div>

      {/* Selected bar/point status */}
      {selectedId && (
        <div className="text-xs px-2.5 py-1.5 rounded border" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
          Selected element: <span className="font-mono-data font-semibold">{selectedId}</span>
        </div>
      )}

      {/* Accessible Data Table Alternative */}
      {showDataTable && model.tableRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border max-h-52" style={{ borderColor: 'var(--border-hairline)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                {Object.keys(model.tableRows[0].values).map((col) => (
                  <th key={col} className="p-2 text-left font-semibold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {model.tableRows.map((r, i) => (
                <tr key={i} className="border-t font-mono-data" style={{ borderColor: 'var(--border-subtle)' }}>
                  {Object.values(r.values).map((val, vi) => (
                    <td key={vi} className="p-2">
                      {String(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
