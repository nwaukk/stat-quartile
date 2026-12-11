import { useMemo, useRef, useState } from 'react';
import { Copy, Download, FileSpreadsheet, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  SAMPLE_DATASETS,
  generateRandomDataset,
  type DistributionShape,
} from '../../content/datasets';
import { CORE_FIXTURES } from '../../engine/fixtures';
import type { Dataset, DatasetKind } from '../../engine/types';
import { validateDataset } from '../../engine/validate';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useUiStore } from '../../state/uiStore';

function detectDelimiter(headerLine: string): string {
  const counts = [
    { d: ',', n: (headerLine.match(/,/g) ?? []).length },
    { d: ';', n: (headerLine.match(/;/g) ?? []).length },
    { d: '\t', n: (headerLine.match(/\t/g) ?? []).length },
  ].sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ',';
}

function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function DatasetsPage() {
  const { datasets, activeId, setActiveDataset, createDataset, renameDataset, duplicateDataset, deleteDataset, loadFixtureIntoStore } =
    useDatasetStore();
  const { pushToast, openConfirm } = useUiStore();
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  // Random generator state
  const [seed, setSeed] = useState(2026);
  const [genCount, setGenCount] = useState(40);
  const [genMin, setGenMin] = useState(10);
  const [genMax, setGenMax] = useState(90);
  const [genWidth, setGenWidth] = useState(10);
  const [genDist, setGenDist] = useState<DistributionShape>('symmetrical');
  const [genKind, setGenKind] = useState<'raw' | 'grouped'>('grouped');

  // CSV Import Preview State
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvRawLines, setCsvRawLines] = useState<string[][]>([]);
  const [csvHasHeader, setCsvHasHeader] = useState(true);
  const [csvPasteDraft, setCsvPasteDraft] = useState('');
  const [importKind, setImportKind] = useState<DatasetKind>('raw');
  const [colA, setColA] = useState(0);
  const [colB, setColB] = useState(1);
  const [colC, setColC] = useState(2);
  const [csvError, setCsvError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return datasets;
    return datasets.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.kind.toLowerCase().includes(q),
    );
  }, [datasets, search]);

  const handleLoadSample = (ds: Dataset) => {
    loadFixtureIntoStore(ds);
    setActiveDataset(ds.id);
    pushToast(`Loaded "${ds.name}" as active dataset.`, 'success');
  };

  const handleCreateBlank = (kind: DatasetKind) => {
    const now = new Date().toISOString();
    const id = `user-${Date.now()}`;
    const base: Dataset = {
      id,
      name: `New ${kind} dataset`,
      description: 'Created in Dataset Library.',
      kind,
      variableName: 'Value',
      origin: 'user',
      boundaryRule: 'lower-inclusive',
      values: kind === 'raw' ? [10, 15, 20, 25, 30] : undefined,
      valueFrequencies: kind === 'discrete' ? [{ value: 1, frequency: 4 }, { value: 2, frequency: 7 }] : undefined,
      classes:
        kind === 'grouped'
          ? [
              { id: 'c1', lowerLimit: 0, upperLimit: 10, frequency: 5 },
              { id: 'c2', lowerLimit: 10, upperLimit: 20, frequency: 9 },
              { id: 'c3', lowerLimit: 20, upperLimit: 30, frequency: 6 },
            ]
          : undefined,
      categories: kind === 'categorical' ? [{ label: 'Group A', frequency: 12 }, { label: 'Group B', frequency: 18 }] : undefined,
      pairs: kind === 'paired' ? [{ x: 1, y: 12 }, { x: 2, y: 18 }, { x: 3, y: 24 }] : undefined,
      createdAt: now,
      updatedAt: now,
    };
    createDataset(base);
    pushToast(`Created new ${kind} dataset.`, 'success');
  };

  const parseCsvText = (rawText: string, sourceName: string) => {
    setCsvError(null);
    let text = rawText;
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // Strip UTF-8 BOM
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      setCsvError('No data rows found.');
      return;
    }
    const delim = detectDelimiter(lines[0]);
    const parsedLines = lines.slice(0, 5001).map((l) => splitCsvLine(l, delim));
    const firstIsText = parsedLines[0].some((cell) => cell !== '' && !Number.isFinite(Number(cell)));
    const useHeader = firstIsText && parsedLines.length > 1;
    setCsvHasHeader(useHeader);
    setCsvRawLines(parsedLines);
    setCsvFileName(sourceName);
    const hdrs = useHeader
      ? parsedLines[0]
      : parsedLines[0].map((_, idx) => `Column ${idx + 1}`);
    const dataRows = useHeader ? parsedLines.slice(1) : parsedLines;
    setCsvHeaders(hdrs);
    setCsvRows(dataRows);
    setColA(0);
    setColB(Math.min(1, hdrs.length - 1));
    setColC(Math.min(2, hdrs.length - 1));
    if (hdrs.length >= 3) setImportKind('grouped');
    else if (hdrs.length === 2) setImportKind('categorical');
    else setImportKind('raw');
  };

  const handleCsvFile = async (file: File) => {
    setCsvError(null);
    if (file.size > 5 * 1024 * 1024) {
      setCsvError('File exceeds 5 MB import limit.');
      return;
    }
    parseCsvText(await file.text(), file.name.replace(/\.(csv|tsv|txt)$/i, ''));
  };

  const toggleHeaderMode = (hasHeader: boolean) => {
    setCsvHasHeader(hasHeader);
    if (csvRawLines.length === 0) return;
    if (hasHeader && csvRawLines.length > 1) {
      setCsvHeaders(csvRawLines[0]);
      setCsvRows(csvRawLines.slice(1));
    } else {
      setCsvHeaders(csvRawLines[0].map((_, idx) => `Column ${idx + 1}`));
      setCsvRows(csvRawLines);
    }
  };

  const handleConfirmCsvImport = () => {
    setCsvError(null);
    const now = new Date().toISOString();
    const rowOffset = csvHasHeader ? 2 : 1;
    const base: Dataset = {
      id: `csv-${Date.now()}`,
      name: csvFileName || 'Imported CSV Dataset',
      description: `Imported from CSV (${csvRows.length} rows).`,
      kind: importKind,
      variableName: csvHeaders[colA] || 'Value',
      origin: 'user',
      boundaryRule: 'lower-inclusive',
      createdAt: now,
      updatedAt: now,
    };

    try {
      if (importKind === 'raw') {
        const vals: number[] = [];
        for (let r = 0; r < csvRows.length; r++) {
          const rawCell = csvRows[r][colA] ?? '';
          const n = Number(rawCell);
          if (!Number.isFinite(n) || rawCell === '') {
            throw new Error(`Row ${r + rowOffset}, column ${colA + 1}: '${rawCell}' is not a number.`);
          }
          vals.push(n);
        }
        base.values = vals;
      } else if (importKind === 'grouped') {
        base.classes = csvRows.map((row, r) => {
          const lo = Number(row[colA]);
          const hi = Number(row[colB]);
          const f = Number(row[colC]);
          if (!Number.isFinite(lo)) {
            throw new Error(`Row ${r + rowOffset}, column ${colA + 1}: '${row[colA] ?? ''}' is not a number.`);
          }
          if (!Number.isFinite(hi)) {
            throw new Error(`Row ${r + rowOffset}, column ${colB + 1}: '${row[colB] ?? ''}' is not a number.`);
          }
          if (!Number.isFinite(f)) {
            throw new Error(`Row ${r + rowOffset}, column ${colC + 1}: '${row[colC] ?? ''}' is not a number.`);
          }
          return { id: `imp-${r}`, lowerLimit: lo, upperLimit: hi, frequency: f };
        });
      } else if (importKind === 'categorical') {
        base.categories = csvRows.map((row, r) => {
          const f = Number(row[colB]);
          if (!Number.isFinite(f)) {
            throw new Error(`Row ${r + rowOffset}, column ${colB + 1}: '${row[colB] ?? ''}' is not a number.`);
          }
          return { label: row[colA] || `Item ${r + 1}`, frequency: f };
        });
      } else if (importKind === 'discrete') {
        base.valueFrequencies = csvRows.map((row, r) => {
          const v = Number(row[colA]);
          const f = Number(row[colB]);
          if (!Number.isFinite(v)) {
            throw new Error(`Row ${r + rowOffset}, column ${colA + 1}: '${row[colA] ?? ''}' is not a number.`);
          }
          if (!Number.isFinite(f)) {
            throw new Error(`Row ${r + rowOffset}, column ${colB + 1}: '${row[colB] ?? ''}' is not a number.`);
          }
          return { value: v, frequency: f };
        });
      } else if (importKind === 'paired') {
        base.pairs = csvRows.map((row, r) => {
          const x = Number(row[colA]);
          const y = Number(row[colB]);
          if (!Number.isFinite(x)) {
            throw new Error(`Row ${r + rowOffset}, column ${colA + 1}: '${row[colA] ?? ''}' is not a number.`);
          }
          if (!Number.isFinite(y)) {
            throw new Error(`Row ${r + rowOffset}, column ${colB + 1}: '${row[colB] ?? ''}' is not a number.`);
          }
          return { x, y };
        });
      }

      const check = validateDataset(base);
      if (!check.valid) {
        setCsvError(check.errors[0]?.message ?? 'Invalid imported dataset.');
        return;
      }
      createDataset(base);
      setCsvHeaders([]);
      setCsvRows([]);
      setCsvRawLines([]);
      setCsvPasteDraft('');
      pushToast(`Imported "${base.name}" cleanly.`, 'success');
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleExportDatasetJson = (ds: Dataset) => {
    const blob = new Blob([JSON.stringify(ds, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ds.name.replace(/\W+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Datasets, Generator &amp; CSV Importer</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Manage your workspace datasets, load illustrative Nigerian datasets, generate seeded distributions or import CSV/TSV files.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['raw', 'grouped', 'categorical', 'paired'] as DatasetKind[]).map((k) => (
            <Button key={k} size="sm" onClick={() => handleCreateBlank(k)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New {k}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Workspace Datasets */}
      <section className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-base">Your Workspace Datasets ({datasets.length})</h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workspace datasets…"
            className="w-60 rounded border px-2.5 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {filtered.map((ds) => {
            const isActive = ds.id === activeId;
            return (
              <div
                key={ds.id}
                className="rounded-lg border p-3 flex flex-col justify-between gap-2"
                style={{
                  borderColor: isActive ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: isActive ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    {editingNameId === ds.id ? (
                      <div className="flex items-center gap-1 flex-1">
                        <input
                          type="text"
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          className="flex-1 rounded border px-2 py-0.5"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            renameDataset(ds.id, nameDraft);
                            setEditingNameId(null);
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <div className="font-bold text-sm">{ds.name}</div>
                    )}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ds.origin === 'generated' && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}>
                          Simulated dataset
                        </span>
                      )}
                      <span className="uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-hairline)' }}>
                        {ds.kind}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{ds.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Button
                    size="sm"
                    variant={isActive ? 'primary' : 'secondary'}
                    onClick={() => setActiveDataset(ds.id)}
                  >
                    {isActive ? 'Active' : 'Set Active'}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingNameId(ds.id);
                      setNameDraft(ds.name);
                    }}
                  >
                    Rename
                  </Button>
                  <Button size="sm" onClick={() => duplicateDataset(ds.id)}>
                    <Copy className="w-3 h-3" />
                  </Button>
                  <Button size="sm" onClick={() => handleExportDatasetJson(ds)}>
                    <Download className="w-3 h-3" />
                  </Button>
                  {datasets.length > 1 && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        openConfirm('Delete dataset?', `Remove "${ds.name}" from your local workspace?`, () => deleteDataset(ds.id), 'Delete')
                      }
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CSV / TSV Importer + Seeded Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border p-4 space-y-3 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>CSV / Spreadsheet Importer</span>
            </h2>
            <Button size="sm" variant="primary" onClick={() => csvInputRef.current?.click()}>
              Choose CSV / TSV
            </Button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCsvFile(f);
                e.target.value = '';
              }}
            />
          </div>
          <p style={{ color: 'var(--text-muted)' }}>
            Supports UTF-8 BOM Excel CSVs, comma/semicolon/tab delimiters, optional headers, up to 5 MB.
          </p>

          <div className="space-y-1.5">
            <textarea
              rows={2}
              value={csvPasteDraft}
              onChange={(e) => setCsvPasteDraft(e.target.value)}
              placeholder="Or paste CSV / Excel rows here (e.g. Lower,Upper,Freq) and click Preview…"
              className="w-full rounded border p-2 font-mono-data"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            />
            {csvPasteDraft.trim().length > 0 && (
              <Button size="sm" onClick={() => parseCsvText(csvPasteDraft, 'Pasted Table')}>
                Preview Pasted Table
              </Button>
            )}
          </div>

          {csvError && (
            <div className="rounded border p-2" style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--status-error)', color: 'var(--status-error)' }}>
              {csvError}
            </div>
          )}

          {csvHeaders.length > 0 && (
            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={csvHasHeader}
                  onChange={(e) => toggleHeaderMode(e.target.checked)}
                />
                <span>First row is a header row</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="space-y-1">
                  <span>Import as</span>
                  <select
                    value={importKind}
                    onChange={(e) => setImportKind(e.target.value as DatasetKind)}
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="raw">Raw values</option>
                    <option value="grouped">Grouped classes</option>
                    <option value="categorical">Categorical</option>
                    <option value="discrete">Discrete</option>
                    <option value="paired">Paired (x, y)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span>{importKind === 'grouped' ? 'Lower' : 'Column A'}</span>
                  <select
                    value={colA}
                    onChange={(e) => setColA(Number(e.target.value))}
                    className="w-full rounded border px-1.5 py-1"
                    style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                  >
                    {csvHeaders.map((h, i) => <option key={i} value={i}>{h}</option>)}
                  </select>
                </label>
                {importKind !== 'raw' && (
                  <label className="space-y-1">
                    <span>{importKind === 'grouped' ? 'Upper' : 'Frequency / y'}</span>
                    <select
                      value={colB}
                      onChange={(e) => setColB(Number(e.target.value))}
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                    >
                      {csvHeaders.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </select>
                  </label>
                )}
                {importKind === 'grouped' && (
                  <label className="space-y-1">
                    <span>Frequency</span>
                    <select
                      value={colC}
                      onChange={(e) => setColC(Number(e.target.value))}
                      className="w-full rounded border px-1.5 py-1"
                      style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                    >
                      {csvHeaders.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </select>
                  </label>
                )}
              </div>

              <div className="overflow-x-auto max-h-36 border rounded" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-[11px]">
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                      {csvHeaders.map((h, i) => <th key={i} className="p-1.5 text-left">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.slice(0, 6).map((r, ri) => (
                      <tr key={ri} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        {r.map((cell, ci) => <td key={ci} className="p-1.5 font-mono-data">{cell}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Button size="sm" variant="primary" onClick={handleConfirmCsvImport}>
                Import {csvRows.length} Rows as {importKind} Dataset
              </Button>
            </div>
          )}
        </section>

        {/* Seeded Random Generator */}
        <section className="rounded-xl border p-4 space-y-3 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <h2 className="font-display font-bold text-base flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Seeded Random Dataset Generator</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span>Seed</span>
              <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 1)} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }} />
            </label>
            <label className="space-y-1">
              <span>Count (n)</span>
              <input type="number" min={10} max={500} value={genCount} onChange={(e) => setGenCount(Number(e.target.value) || 40)} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }} />
            </label>
            <label className="space-y-1">
              <span>Distribution</span>
              <select value={genDist} onChange={(e) => setGenDist(e.target.value as DistributionShape)} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}>
                <option value="symmetrical">Symmetrical</option>
                <option value="right-skewed">Right-skewed</option>
                <option value="left-skewed">Left-skewed</option>
                <option value="uniform">Uniform</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Min</span>
              <input type="number" value={genMin} onChange={(e) => setGenMin(Number(e.target.value) || 0)} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }} />
            </label>
            <label className="space-y-1">
              <span>Max</span>
              <input type="number" value={genMax} onChange={(e) => setGenMax(Number(e.target.value) || 100)} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }} />
            </label>
            <label className="space-y-1">
              <span>Output format</span>
              <select value={genKind} onChange={(e) => setGenKind(e.target.value as 'raw' | 'grouped')} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}>
                <option value="grouped">Grouped (width {genWidth})</option>
                <option value="raw">Raw values</option>
              </select>
            </label>
            {genKind === 'grouped' && (
              <label className="space-y-1">
                <span>Class width</span>
                <input type="number" min={1} value={genWidth} onChange={(e) => setGenWidth(Math.max(1, Number(e.target.value) || 10))} className="w-full rounded border px-2 py-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }} />
              </label>
            )}
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              const ds = generateRandomDataset({
                seed,
                count: genCount,
                min: genMin,
                max: genMax,
                classWidth: genWidth,
                distribution: genDist,
                outputKind: genKind,
              });
              createDataset(ds);
              pushToast(`Generated "${ds.name}".`, 'success');
            }}
          >
            Generate &amp; Activate
          </Button>
        </section>
      </div>

      {/* Nigerian Sample Library & Built-in Verification Fixtures */}
      <section className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-base">Nigerian Sample Library (10 Datasets)</h2>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            Illustrative sample data, not a real survey
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {SAMPLE_DATASETS.map((entry) => (
            <div key={entry.dataset.id} className="rounded-lg border p-3 flex flex-col justify-between gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{entry.dataset.name}</span>
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-primary)' }}>{entry.suggestedGraph}</span>
                </div>
                <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{entry.dataset.description}</p>
                <p className="mt-1 italic" style={{ color: 'var(--text-muted)' }}>Activity: {entry.suggestedActivity}</p>
              </div>
              <Button size="sm" variant="primary" onClick={() => handleLoadSample(entry.dataset)}>
                Load into Workspace
              </Button>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs font-bold mb-2">Core Mathematical Verification Fixtures</div>
          <div className="flex flex-wrap gap-1.5">
            {CORE_FIXTURES.map((f) => (
              <Button key={f.id} size="sm" onClick={() => handleLoadSample(f)}>
                {f.name}
              </Button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
