import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns2, Download, FileUp, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { buildGraphModel, checkGraphCompatibility } from '../../engine/graphModels';
import { AnnotationOverlay, type CoordMapper } from '../../graphs/AnnotationOverlay';
import { AnnotationToolbar } from '../../graphs/AnnotationToolbar';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { Button } from '../../components/ui/Primitives';
import { useAnnotationStore } from '../../state/annotationStore';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';
import { dbDeletePdf, dbGetAllPdfs, dbSavePdf, type StoredPdfDoc } from '../../storage/indexedDb';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function hexToRgbNorm(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0.85, g: 0.37, b: 0 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function PdfWorkspacePage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { activeGraphType } = useGraphStore();
  const { quartileMethod } = useSettingsStore();
  const { getLayer } = useAnnotationStore();
  const { pushToast } = useUiStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfs, setPdfs] = useState<StoredPdfDoc[]>([]);
  const [selectedPdfId, setSelectedPdfId] = useState<string | null>(null);
  const [pdfProxy, setPdfProxy] = useState<PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [pageSize, setPageSize] = useState({ width: 600, height: 800 });
  const [splitScreen, setSplitScreen] = useState(true);
  const [pdfRatio, setPdfRatio] = useState(50);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const list = await dbGetAllPdfs();
      setPdfs(list);
      if (list.length > 0 && !selectedPdfId) {
        setSelectedPdfId(list[0].id);
      }
    })();
  }, []);

  const selectedPdf = pdfs.find((p) => p.id === selectedPdfId) ?? null;

  useEffect(() => {
    let cancelled = false;
    setErrorMsg(null);
    setPdfProxy(null);
    if (!selectedPdf) {
      setNumPages(0);
      return;
    }

    void (async () => {
      try {
        const copy = selectedPdf.bytes.slice(0);
        const task = getDocument({ data: copy });
        const doc = await task.promise;
        if (cancelled) return;
        setPdfProxy(doc);
        setNumPages(doc.numPages);
        setPageNum(1);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('password')) {
          setErrorMsg('This PDF is password-protected and cannot be opened here.');
        } else {
          setErrorMsg('This PDF appears corrupted or unreadable.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedPdf]);

  useEffect(() => {
    let cancelled = false;
    if (!pdfProxy || !canvasRef.current) return;

    void (async () => {
      try {
        const page = await pdfProxy.getPage(pageNum);
        const vp = page.getViewport({ scale });
        const dpr = window.devicePixelRatio || 1;
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.floor(vp.width * dpr);
        canvas.height = Math.floor(vp.height * dpr);
        canvas.style.width = `${Math.floor(vp.width)}px`;
        canvas.style.height = `${Math.floor(vp.height)}px`;
        setPageSize({ width: Math.floor(vp.width), height: Math.floor(vp.height) });
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      } catch {
        if (!cancelled) setErrorMsg('Unable to render this page.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfProxy, pageNum, scale]);

  const handleOpenPdfFile = async (file: File) => {
    setErrorMsg(null);
    setWarningMsg(null);
    const bytes = await file.arrayBuffer();
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (!header.startsWith('%PDF-') && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('That file is not a valid PDF document.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setWarningMsg(`Large PDF (${(file.size / (1024 * 1024)).toFixed(1)} MB) may render slower on phones.`);
    }
    const doc: StoredPdfDoc = {
      id: `pdf-${Date.now()}`,
      name: file.name,
      size: file.size,
      addedAt: new Date().toISOString(),
      bytes,
    };
    await dbSavePdf(doc);
    const updated = await dbGetAllPdfs();
    setPdfs(updated);
    setSelectedPdfId(doc.id);
    pushToast(`Loaded "${file.name}" into local PDF library.`, 'success');
  };

  const handleExportAnnotatedPdf = async () => {
    if (!selectedPdf) return;
    try {
      const pdfDoc = await PDFDocument.load(selectedPdf.bytes.slice(0));
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const docPages = pdfDoc.getPages();

      for (let i = 0; i < docPages.length; i++) {
        const key = `pdf:${selectedPdf.id}:page:${i + 1}`;
        const objects = getLayer(key).objects;
        if (objects.length === 0) continue;
        const p = docPages[i];
        const { width: pw, height: ph } = p.getSize();

        for (const obj of objects) {
          const c = hexToRgbNorm(obj.colour);
          const col = rgb(c.r, c.g, c.b);
          if ((obj.tool === 'pencil' || obj.tool === 'highlighter') && obj.points && obj.points.length > 1) {
            for (let k = 1; k < obj.points.length; k++) {
              const a = obj.points[k - 1];
              const b = obj.points[k];
              p.drawLine({
                start: { x: a.x * pw, y: (1 - a.y) * ph },
                end: { x: b.x * pw, y: (1 - b.y) * ph },
                thickness: Math.max(1, obj.thickness),
                color: col,
                opacity: obj.opacity,
              });
            }
          } else if (obj.tool === 'text' && obj.text && obj.x1 !== undefined && obj.y1 !== undefined) {
            p.drawText(obj.text, {
              x: obj.x1 * pw,
              y: (1 - obj.y1) * ph,
              size: obj.fontSize ?? 12,
              font,
              color: col,
            });
          } else if ((obj.tool === 'line' || obj.tool === 'arrow') && obj.x1 !== undefined && obj.y1 !== undefined) {
            const x1 = obj.x1 * pw;
            const y1 = (1 - obj.y1) * ph;
            const x2 = (obj.x2 ?? obj.x1) * pw;
            const y2 = (1 - (obj.y2 ?? obj.y1)) * ph;
            p.drawLine({
              start: { x: x1, y: y1 },
              end: { x: x2, y: y2 },
              thickness: Math.max(1, obj.thickness),
              color: col,
              opacity: obj.opacity,
            });
            if (obj.tool === 'arrow') {
              const angle = Math.atan2(y2 - y1, x2 - x1);
              const headLen = 8 + obj.thickness;
              for (const da of [-Math.PI / 6, Math.PI / 6]) {
                p.drawLine({
                  start: { x: x2, y: y2 },
                  end: { x: x2 - headLen * Math.cos(angle + da), y: y2 - headLen * Math.sin(angle + da) },
                  thickness: Math.max(1, obj.thickness),
                  color: col,
                  opacity: obj.opacity,
                });
              }
            }
          } else if (obj.tool === 'rect' && obj.x1 !== undefined && obj.y1 !== undefined) {
            const x1 = obj.x1 * pw;
            const y1 = (1 - obj.y1) * ph;
            const x2 = (obj.x2 ?? obj.x1) * pw;
            const y2 = (1 - (obj.y2 ?? obj.y1)) * ph;
            p.drawRectangle({
              x: Math.min(x1, x2),
              y: Math.min(y1, y2),
              width: Math.abs(x2 - x1),
              height: Math.abs(y2 - y1),
              borderColor: col,
              borderWidth: Math.max(1, obj.thickness),
            });
          } else if (obj.tool === 'circle' && obj.x1 !== undefined && obj.y1 !== undefined) {
            const cx = obj.x1 * pw;
            const cy = (1 - obj.y1) * ph;
            const dx = ((obj.x2 ?? obj.x1) - obj.x1) * pw;
            const dy = ((obj.y2 ?? obj.y1) - obj.y1) * ph;
            const r = Math.max(1, Math.hypot(dx, dy));
            p.drawCircle({
              x: cx,
              y: cy,
              size: r,
              borderColor: col,
              borderWidth: Math.max(1, obj.thickness),
            });
          } else if (obj.tool === 'ellipse' && obj.x1 !== undefined && obj.y1 !== undefined) {
            const cx = obj.x1 * pw;
            const cy = (1 - obj.y1) * ph;
            const rx = Math.max(1, Math.abs(((obj.x2 ?? obj.x1) - obj.x1) * pw));
            const ry = Math.max(1, Math.abs(((obj.y2 ?? obj.y1) - obj.y1) * ph));
            p.drawEllipse({
              x: cx,
              y: cy,
              xScale: rx,
              yScale: ry,
              borderColor: col,
              borderWidth: Math.max(1, obj.thickness),
            });
          }
        }
      }

      const outBytes = await pdfDoc.save();
      const copyBuffer = new Uint8Array(outBytes).buffer;
      const blob = new Blob([copyBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedPdf.name.replace(/\.pdf$/i, '') + '_annotated.pdf';
      a.click();
      URL.revokeObjectURL(url);
      pushToast('Annotated PDF downloaded.', 'success');
    } catch {
      pushToast('Could not embed annotations into PDF. Exporting current page as PNG instead.', 'warning');
      handleExportPagePng();
    }
  };

  const handleExportPagePng = () => {
    if (!selectedPdf || !canvasRef.current) return;
    const base = canvasRef.current;
    const out = document.createElement('canvas');
    out.width = base.width;
    out.height = base.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(base, 0, 0);
    const svg = base.parentElement?.querySelector('svg[data-annotation-svg]') as SVGSVGElement | null;
    if (svg) {
      const xml = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => {
        ctx.drawImage(img, 0, 0, out.width, out.height);
        URL.revokeObjectURL(url);
        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `${selectedPdf.name.replace(/\.pdf$/i, '')}_page_${pageNum}.png`;
        a.click();
        pushToast('Annotated page exported as PNG.', 'success');
      };
      img.src = url;
      return;
    }
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${selectedPdf.name.replace(/\.pdf$/i, '')}_page_${pageNum}.png`;
    a.click();
  };

  const layerKey = selectedPdf ? `pdf:${selectedPdf.id}:page:${pageNum}` : 'pdf:empty';
  const mapper: CoordMapper = useMemo(
    () => ({
      toPixel: (pt) => ({ px: pt.x * pageSize.width, py: pt.y * pageSize.height }),
      toCoord: (px, py) => ({
        x: pageSize.width > 0 ? px / pageSize.width : 0,
        y: pageSize.height > 0 ? py / pageSize.height : 0,
      }),
    }),
    [pageSize],
  );

  const compat = active ? checkGraphCompatibility(activeGraphType, active) : { compatible: false };
  const graphModel = active
    ? buildGraphModel(compat.compatible ? activeGraphType : (compat.recommended ?? 'histogram'), active, { quartileMethod })
    : null;

  return (
    <div className="p-4 sm:p-6 space-y-3 h-full flex flex-col max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">PDF Workspace &amp; Split Screen</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Open WAEC past papers or worksheets locally, draw page annotations and work alongside live graphs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="primary" onClick={() => fileInputRef.current?.click()}>
            <FileUp className="w-3.5 h-3.5" />
            <span>Open PDF</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleOpenPdfFile(f);
              e.target.value = '';
            }}
          />
          <Button size="sm" variant={splitScreen ? 'primary' : 'secondary'} onClick={() => setSplitScreen((s) => !s)}>
            <Columns2 className="w-3.5 h-3.5" />
            <span>{splitScreen ? 'Single View' : 'Split Graph View'}</span>
          </Button>
          {selectedPdf && (
            <>
              <Button size="sm" onClick={() => void handleExportAnnotatedPdf()}>
                <Download className="w-3.5 h-3.5" />
                <span>Export Annotated PDF</span>
              </Button>
              <Button size="sm" onClick={handleExportPagePng}>
                <Download className="w-3.5 h-3.5" />
                <span>Page PNG</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Stored PDF selector + page controls */}
      <div
        className="rounded-lg border p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPdfId ?? ''}
            onChange={(e) => setSelectedPdfId(e.target.value || null)}
            className="rounded border px-2 py-1"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          >
            {pdfs.length === 0 && <option value="">No saved PDFs yet</option>}
            {pdfs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({(p.size / 1024).toFixed(0)} KB)
              </option>
            ))}
          </select>
          {selectedPdf && (
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                await dbDeletePdf(selectedPdf.id);
                const list = await dbGetAllPdfs();
                setPdfs(list);
                setSelectedPdfId(list[0]?.id ?? null);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        {numPages > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" disabled={pageNum <= 1} onClick={() => setPageNum((p) => Math.max(1, p - 1))}>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="font-mono-data px-1">Page {pageNum} / {numPages}</span>
            <Button size="sm" disabled={pageNum >= numPages} onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
            <Button size="sm" onClick={() => setScale((s) => Math.max(0.6, s - 0.15))}><ZoomOut className="w-3.5 h-3.5" /></Button>
            <span className="font-mono-data">{Math.round(scale * 100)}%</span>
            <Button size="sm" onClick={() => setScale((s) => Math.min(2.4, s + 0.15))}><ZoomIn className="w-3.5 h-3.5" /></Button>
          </div>
        )}
      </div>

      {warningMsg && (
        <div className="rounded-lg border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--status-warning)', color: 'var(--status-warning)' }}>
          {warningMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--status-error)', color: 'var(--status-error)' }}>
          {errorMsg}
        </div>
      )}

      {selectedPdf && <AnnotationToolbar layerKey={layerKey} compact />}

      {splitScreen && selectedPdf && (
        <div className="hidden md:flex items-center gap-2 text-xs">
          <span>Split Ratio ({pdfRatio}% PDF / {100 - pdfRatio}% Graph)</span>
          <input
            type="range"
            min={30}
            max={70}
            value={pdfRatio}
            onChange={(e) => setPdfRatio(Number(e.target.value))}
          />
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3">
        <div
          className={`rounded-xl border overflow-auto p-3 flex items-start justify-center w-full ${splitScreen ? 'md:w-[var(--pdf-split-w)]' : ''}`}
          style={{
            backgroundColor: 'var(--bg-surface-muted)',
            borderColor: 'var(--border-hairline)',
            '--pdf-split-w': splitScreen ? `${pdfRatio}%` : '100%',
            minWidth: splitScreen ? '260px' : undefined,
            minHeight: '380px',
          } as React.CSSProperties}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleOpenPdfFile(f);
          }}
        >
          {selectedPdf ? (
            <div className="relative inline-block shadow">
              <canvas ref={canvasRef} className="block bg-white" />
              <AnnotationOverlay layerKey={layerKey} width={pageSize.width} height={pageSize.height} mapper={mapper} />
            </div>
          ) : (
            <div className="text-center max-w-sm my-auto p-6 space-y-2 text-xs">
              <p className="font-bold text-sm">Drop a PDF worksheet or past paper here</p>
              <p style={{ color: 'var(--text-muted)' }}>
                Files are stored privately in IndexedDB on this device and never leave your browser.
              </p>
              <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
                Choose PDF File
              </Button>
            </div>
          )}
        </div>

        {splitScreen && graphModel && (
          <div className="flex-1 min-h-[380px]">
            <GraphCanvas model={graphModel} layerKey={`pdf-split-graph-${active?.id}`} />
          </div>
        )}
      </div>
    </div>
  );
}
