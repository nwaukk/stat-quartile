import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus, Trash2 } from 'lucide-react';
import { AnnotationOverlay, type CoordMapper } from '../../graphs/AnnotationOverlay';
import { AnnotationToolbar } from '../../graphs/AnnotationToolbar';
import { useAnnotationStore } from '../../state/annotationStore';
import { getDb, type StoredWhiteboardPage } from '../../storage/indexedDb';
import { Button } from '../../components/ui/Primitives';
import { useUiStore } from '../../state/uiStore';

const DEFAULT_PAGE: StoredWhiteboardPage = {
  id: 'wb-1',
  title: 'Page 1',
  order: 0,
  updatedAt: new Date().toISOString(),
};

export function WhiteboardPage() {
  const [pages, setPages] = useState<StoredWhiteboardPage[]>([DEFAULT_PAGE]);
  const [pageIdx, setPageIdx] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: 480 });
  const { getLayer, clearLayer } = useAnnotationStore();
  const { pushToast } = useUiStore();

  useEffect(() => {
    void (async () => {
      const db = await getDb();
      if (!db) return;
      const saved = (await db.getAll('whiteboardPages'))
        .filter((p) => p.order >= 0)
        .sort((a, b) => a.order - b.order);
      if (saved.length > 0) {
        setPages(saved);
      } else {
        await db.put('whiteboardPages', DEFAULT_PAGE);
      }
    })();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setSize({
          width: Math.max(280, Math.floor(entry.contentRect.width)),
          height: Math.max(360, Math.floor(entry.contentRect.height)),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const currentPage = pages[pageIdx] ?? pages[0] ?? DEFAULT_PAGE;
  const layerKey = `whiteboard:${currentPage.id}`;
  const layer = getLayer(layerKey);

  // Normalised (0..1) coordinate mapper
  const mapper: CoordMapper = useMemo(
    () => ({
      toPixel: (pt) => ({ px: pt.x * size.width, py: pt.y * size.height }),
      toCoord: (px, py) => ({
        x: size.width > 0 ? px / size.width : 0,
        y: size.height > 0 ? py / size.height : 0,
      }),
    }),
    [size],
  );

  const handleAddPage = async () => {
    const nextOrder = pages.length;
    const next: StoredWhiteboardPage = {
      id: `wb-${Date.now()}`,
      title: `Page ${nextOrder + 1}`,
      order: nextOrder,
      updatedAt: new Date().toISOString(),
    };
    const updated = [...pages, next];
    setPages(updated);
    setPageIdx(updated.length - 1);
    const db = await getDb();
    if (db) await db.put('whiteboardPages', next);
  };

  const handleDeletePage = async () => {
    if (pages.length <= 1) {
      clearLayer(layerKey);
      return;
    }
    const target = currentPage;
    clearLayer(layerKey);
    const remaining = pages.filter((p) => p.id !== target.id);
    setPages(remaining);
    setPageIdx(Math.max(0, pageIdx - 1));
    const db = await getDb();
    if (db) await db.delete('whiteboardPages', target.id);
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = size.width * 2;
    canvas.height = size.height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(2, 2);
    const cs = getComputedStyle(document.documentElement);
    ctx.fillStyle = cs.getPropertyValue('--graph-bg').trim() || '#ffffff';
    ctx.fillRect(0, 0, size.width, size.height);

    // Draw background grid if enabled
    if (showGrid) {
      ctx.strokeStyle = cs.getPropertyValue('--graph-grid-minor').trim() || '#e2e8f0';
      ctx.lineWidth = 1;
      for (let x = 0; x <= size.width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size.height);
        ctx.stroke();
      }
      for (let y = 0; y <= size.height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size.width, y);
        ctx.stroke();
      }
    }

    const svg = containerRef.current?.querySelector('svg[data-annotation-svg]') as SVGSVGElement | null;
    if (svg) {
      const xml = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => {
        ctx.drawImage(img, 0, 0, size.width, size.height);
        URL.revokeObjectURL(url);
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `${currentPage.title.replace(/\W+/g, '_')}.png`;
        link.click();
        pushToast('Whiteboard page exported as PNG.', 'success');
      };
      img.src = url;
    } else {
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${currentPage.title.replace(/\W+/g, '_')}.png`;
      link.click();
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-3 h-full flex flex-col max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Teaching Whiteboard</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Multi-page classroom board saved automatically on this device ({layer.objects.length} marks on {currentPage.title}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" disabled={pageIdx <= 0} onClick={() => setPageIdx((i) => Math.max(0, i - 1))}>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <span className="text-xs font-mono-data px-1.5">
            Page {pageIdx + 1} / {pages.length}
          </span>
          <Button size="sm" disabled={pageIdx >= pages.length - 1} onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}>
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
          <Button size="sm" variant="primary" onClick={() => void handleAddPage()}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Page</span>
          </Button>
          <Button size="sm" onClick={() => setShowGrid((g) => !g)}>
            {showGrid ? 'Hide Grid' : 'Show Grid'}
          </Button>
          <Button size="sm" onClick={handleExportPng}>
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </Button>
          <Button size="sm" variant="danger" onClick={() => void handleDeletePage()}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <AnnotationToolbar layerKey={layerKey} />

      <div
        ref={containerRef}
        className="relative flex-1 min-h-[420px] rounded-xl border overflow-hidden"
        style={{ backgroundColor: 'var(--graph-bg)', borderColor: 'var(--border-hairline)' }}
      >
        <svg
          data-whiteboard-grid
          width={size.width}
          height={size.height}
          className="absolute inset-0 pointer-events-none"
        >
          {showGrid && (
            <>
              {Array.from({ length: Math.ceil(size.width / 32) }, (_, i) => (
                <line
                  key={`vx-${i}`}
                  x1={i * 32}
                  y1={0}
                  x2={i * 32}
                  y2={size.height}
                  stroke="var(--graph-grid-minor)"
                  strokeWidth={1}
                />
              ))}
              {Array.from({ length: Math.ceil(size.height / 32) }, (_, j) => (
                <line
                  key={`vy-${j}`}
                  x1={0}
                  y1={j * 32}
                  x2={size.width}
                  y2={j * 32}
                  stroke="var(--graph-grid-minor)"
                  strokeWidth={1}
                />
              ))}
            </>
          )}
        </svg>

        <AnnotationOverlay layerKey={layerKey} width={size.width} height={size.height} mapper={mapper} />
      </div>
    </div>
  );
}
