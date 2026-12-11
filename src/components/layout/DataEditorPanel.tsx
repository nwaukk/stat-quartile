import { useEffect, useState } from 'react';
import { Copy, Plus, Redo2, Trash2, Undo2 } from 'lucide-react';
import { FIXTURE_G1, FIXTURE_G2, FIXTURE_G3, FIXTURE_R1, FIXTURE_R2 } from '../../engine/fixtures';
import { groupRawData, sturgesClassCount } from '../../engine/frequency';
import type { BoundaryRule, ClassRow, Dataset, DatasetKind } from '../../engine/types';
import { parseRawValuesText, validateDataset } from '../../engine/validate';
import { useDatasetStore } from '../../state/datasetStore';
import { useUiStore } from '../../state/uiStore';
import { Button } from '../ui/Primitives';

export function DataEditorPanel() {
  const {
    datasets,
    activeId,
    setActiveDataset,
    updateActiveDataset,
    createDataset,
    duplicateDataset,
    deleteDataset,
    loadFixtureIntoStore,
    undo,
    redo,
    past,
    future,
  } = useDatasetStore();
  const { pushToast, openConfirm } = useUiStore();

  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const [rawText, setRawText] = useState('');
  const [rawError, setRawError] = useState<string | null>(null);

  // Group dialog state for raw datasets
  const [showGroupBox, setShowGroupBox] = useState(false);
  const [groupStart, setGroupStart] = useState('0');
  const [groupWidth, setGroupWidth] = useState('10');

  useEffect(() => {
    if (active?.kind === 'raw') {
      setRawText((active.values ?? []).join(', '));
      setRawError(null);
    }
  }, [active?.id, active?.kind, active?.updatedAt]);

  if (!active) return null;

  const validation = validateDataset(active);

  const handleRawApply = (nextText: string) => {
    setRawText(nextText);
    const parsed = parseRawValuesText(nextText);
    if (parsed.error) {
      setRawError(parsed.error);
      return;
    }
    setRawError(null);
    updateActiveDataset((d) => ({ ...d, values: parsed.values }));
  };

  const handleKindChange = (kind: DatasetKind) => {
    updateActiveDataset((d) => {
      const next: Dataset = { ...d, kind };
      if (kind === 'raw' && !next.values) next.values = [10, 15, 20, 25, 30];
      if (kind === 'discrete' && !next.valueFrequencies) {
        next.valueFrequencies = [
          { value: 1, frequency: 3 },
          { value: 2, frequency: 6 },
          { value: 3, frequency: 4 },
        ];
      }
      if (kind === 'grouped' && !next.classes) {
        next.classes = [
          { id: 'c1', lowerLimit: 0, upperLimit: 10, frequency: 4 },
          { id: 'c2', lowerLimit: 10, upperLimit: 20, frequency: 8 },
          { id: 'c3', lowerLimit: 20, upperLimit: 30, frequency: 5 },
        ];
      }
      if (kind === 'categorical' && !next.categories) {
        next.categories = [
          { label: 'Jan', frequency: 12 },
          { label: 'Feb', frequency: 18 },
          { label: 'Mar', frequency: 15 },
        ];
      }
      if (kind === 'paired' && !next.pairs) {
        next.pairs = [
          { x: 1, y: 12 },
          { x: 2, y: 19 },
          { x: 3, y: 24 },
          { x: 4, y: 31 },
        ];
      }
      return next;
    });
  };

  const handlePasteTable = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    if (active.kind === 'grouped') {
      const classes: ClassRow[] = [];
      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].split(/[\t,;]+/).map((p) => p.trim());
        if (parts.length >= 3) {
          const l = Number(parts[0]);
          const u = Number(parts[1]);
          const f = Number(parts[2]);
          if (Number.isFinite(l) && Number.isFinite(u)) {
            classes.push({ id: `p-${Date.now()}-${i}`, lowerLimit: l, upperLimit: u, frequency: f });
          }
        }
      }
      if (classes.length > 0) {
        updateActiveDataset((d) => ({ ...d, classes }));
        pushToast(`Pasted ${classes.length} class rows.`, 'success');
      }
    } else if (active.kind === 'discrete') {
      const rows: { value: number; frequency: number }[] = [];
      for (const line of lines) {
        const parts = line.split(/[\t,;]+/).map((p) => Number(p.trim()));
        if (parts.length >= 2 && Number.isFinite(parts[0])) {
          rows.push({ value: parts[0], frequency: parts[1] });
        }
      }
      if (rows.length > 0) {
        updateActiveDataset((d) => ({ ...d, valueFrequencies: rows }));
        pushToast(`Pasted ${rows.length} discrete rows.`, 'success');
      }
    } else if (active.kind === 'paired') {
      const pairs: { x: number; y: number }[] = [];
      for (const line of lines) {
        const parts = line.split(/[\t,;]+/).map((p) => Number(p.trim()));
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          pairs.push({ x: parts[0], y: parts[1] });
        }
      }
      if (pairs.length > 0) {
        updateActiveDataset((d) => ({ ...d, pairs }));
        pushToast(`Pasted ${pairs.length} coordinate pairs.`, 'success');
      }
    }
  };

  const handleGroupRaw = () => {
    const vals = active.values ?? [];
    const s = Number(groupStart);
    const w = Number(groupWidth);
    if (!Number.isFinite(s) || !Number.isFinite(w) || w <= 0) {
      pushToast('Enter a valid start value and positive class width.', 'error');
      return;
    }
    const grouped = groupRawData(vals, s, w, undefined, active.boundaryRule);
    const now = new Date().toISOString();
    createDataset({
      id: `grouped-${Date.now()}`,
      name: `${active.name} (Grouped)`,
      description: `Grouped from ${active.name} with class width ${w}.`,
      kind: 'grouped',
      variableName: active.variableName,
      unit: active.unit,
      origin: 'user',
      linkedRawId: active.id,
      classes: grouped.classes,
      boundaryRule: active.boundaryRule,
      createdAt: now,
      updatedAt: now,
    });
    setShowGroupBox(false);
    pushToast('Created linked grouped dataset.', 'success');
  };

  return (
    <div className="space-y-3 text-sm">
      {/* Dataset selector + Undo/Redo */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-1">
          <label htmlFor="active-dataset-select" className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Active Dataset
          </label>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" aria-label="Undo dataset edit" disabled={past.length === 0} onClick={undo} title="Undo">
              <Undo2 className="w-3.5 h-3.5" />
            </Button>
            <Button size="sm" variant="ghost" aria-label="Redo dataset edit" disabled={future.length === 0} onClick={redo} title="Redo">
              <Redo2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        <select
          id="active-dataset-select"
          value={active.id}
          onChange={(e) => setActiveDataset(e.target.value)}
          className="w-full rounded-md border px-2.5 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.kind})
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            onClick={() => {
              const now = new Date().toISOString();
              createDataset({
                id: `ds-${Date.now()}`,
                name: 'New Dataset',
                description: 'User-entered dataset.',
                kind: 'grouped',
                variableName: 'Value',
                origin: 'user',
                boundaryRule: 'lower-inclusive',
                classes: [
                  { id: 'c1', lowerLimit: 0, upperLimit: 10, frequency: 5 },
                  { id: 'c2', lowerLimit: 10, upperLimit: 20, frequency: 8 },
                  { id: 'c3', lowerLimit: 20, upperLimit: 30, frequency: 6 },
                ],
                createdAt: now,
                updatedAt: now,
              });
            }}
          >
            <Plus className="w-3.5 h-3.5" /> New
          </Button>
          <Button size="sm" onClick={() => duplicateDataset(active.id)}>
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={datasets.length <= 1}
            onClick={() =>
              openConfirm('Delete dataset?', `Remove "${active.name}" from this device?`, () => {
                deleteDataset(active.id);
              })
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Quick fixture loaders */}
      <div>
        <div className="text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          Load Verification Fixtures
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ['G1', FIXTURE_G1],
            ['G2', FIXTURE_G2],
            ['G3', FIXTURE_G3],
            ['R1', FIXTURE_R1],
            ['R2', FIXTURE_R2],
          ].map(([label, fix]) => (
            <Button
              key={label as string}
              size="sm"
              onClick={() => loadFixtureIntoStore(fix as Dataset)}
            >
              {label as string}
            </Button>
          ))}
        </div>
      </div>

      {/* Metadata: Name, Variable, Unit, Kind */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="col-span-2">
          <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Name</label>
          <input
            type="text"
            value={active.name}
            onChange={(e) => updateActiveDataset((d) => ({ ...d, name: e.target.value }))}
            className="mt-0.5 w-full rounded border px-2 py-1 text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>
        <div>
          <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Kind</label>
          <select
            value={active.kind}
            onChange={(e) => handleKindChange(e.target.value as DatasetKind)}
            className="mt-0.5 w-full rounded border px-2 py-1 text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <option value="raw">Raw</option>
            <option value="discrete">Discrete</option>
            <option value="grouped">Grouped</option>
            <option value="categorical">Categorical</option>
            <option value="paired">Paired (x, y)</option>
          </select>
        </div>
        <div>
          <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Unit</label>
          <input
            type="text"
            value={active.unit ?? ''}
            placeholder="e.g. marks, cm, ₦"
            onChange={(e) => updateActiveDataset((d) => ({ ...d, unit: e.target.value }))}
            className="mt-0.5 w-full rounded border px-2 py-1 text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>
      </div>

      {/* Inline Validation Errors */}
      {(rawError || !validation.valid) && (
        <div
          role="alert"
          className="rounded-md border p-2.5 text-xs"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error)',
            color: 'var(--status-error)',
          }}
        >
          {rawError ?? validation.errors[0]?.message}
        </div>
      )}

      {/* Kind-specific editors */}
      {active.kind === 'raw' && (
        <div className="space-y-2">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Values (comma, space or new-line separated)
          </label>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => handleRawApply(e.target.value)}
            className="w-full rounded-md border p-2 font-mono-data text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Sorted preview (n = {(active.values ?? []).length}):{' '}
            <span className="font-mono-data">
              {[...(active.values ?? [])].sort((a, b) => a - b).slice(0, 20).join(', ')}
              {(active.values ?? []).length > 20 ? '…' : ''}
            </span>
          </div>

          <div className="pt-1">
            <Button size="sm" onClick={() => setShowGroupBox((v) => !v)}>
              Group this data
            </Button>
          </div>
          {showGroupBox && (active.values ?? []).length > 0 && (
            <div className="rounded-md border p-2.5 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}>
              <div className="font-semibold">
                Group into classes (Sturges suggestion: {sturgesClassCount(active.values?.length ?? 0)} classes)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label>Start value</label>
                  <input
                    type="number"
                    value={groupStart}
                    onChange={(e) => setGroupStart(e.target.value)}
                    className="w-full rounded border px-2 py-1 mt-0.5"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label>Class width</label>
                  <input
                    type="number"
                    value={groupWidth}
                    onChange={(e) => setGroupWidth(e.target.value)}
                    className="w-full rounded border px-2 py-1 mt-0.5"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>
              <div>
                <label>Boundary rule</label>
                <select
                  value={active.boundaryRule}
                  onChange={(e) => updateActiveDataset((d) => ({ ...d, boundaryRule: e.target.value as BoundaryRule }))}
                  className="w-full rounded border px-2 py-1 mt-0.5"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="lower-inclusive">Lower-inclusive [a, b)</option>
                  <option value="upper-inclusive">Upper-inclusive (a, b]</option>
                </select>
              </div>
              <Button size="sm" variant="primary" onClick={handleGroupRaw}>
                Create grouped dataset
              </Button>
            </div>
          )}
        </div>
      )}

      {active.kind === 'grouped' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Class intervals</span>
            <span style={{ color: 'var(--text-muted)' }}>
              Rule: {active.boundaryRule === 'lower-inclusive' ? '[a, b)' : '(a, b]'}
            </span>
          </div>
          <div className="overflow-x-auto border rounded-md" style={{ borderColor: 'var(--border-hairline)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-1.5 text-left">Lower</th>
                  <th className="p-1.5 text-left">Upper</th>
                  <th className="p-1.5 text-left">Freq (f)</th>
                  <th className="p-1.5 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {(active.classes ?? []).map((row, idx) => (
                  <tr key={row.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="p-1">
                      <input
                        type="number"
                        aria-label={`Row ${idx + 1} lower limit`}
                        value={Number.isFinite(row.lowerLimit) ? row.lowerLimit : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? NaN : Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            classes: (d.classes ?? []).map((c, i) => (i === idx ? { ...c, lowerLimit: v } : c)),
                          }));
                        }}
                        className="w-16 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        aria-label={`Row ${idx + 1} upper limit`}
                        value={Number.isFinite(row.upperLimit) ? row.upperLimit : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? Infinity : Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            classes: (d.classes ?? []).map((c, i) => (i === idx ? { ...c, upperLimit: v } : c)),
                          }));
                        }}
                        className="w-16 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        aria-label={`Row ${idx + 1} frequency`}
                        value={Number.isFinite(row.frequency) ? row.frequency : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? NaN : Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            classes: (d.classes ?? []).map((c, i) => (i === idx ? { ...c, frequency: v } : c)),
                          }));
                        }}
                        className="w-16 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        aria-label={`Delete row ${idx + 1}`}
                        onClick={() =>
                          updateActiveDataset((d) => ({
                            ...d,
                            classes: (d.classes ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 rounded hover:opacity-75 cursor-pointer"
                        style={{ color: 'var(--status-error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            size="sm"
            onClick={() =>
              updateActiveDataset((d) => {
                const list = d.classes ?? [];
                const last = list[list.length - 1];
                const width = last ? last.upperLimit - last.lowerLimit : 10;
                const nextLow = last ? last.upperLimit : 0;
                return {
                  ...d,
                  classes: [
                    ...list,
                    { id: `c-${Date.now()}`, lowerLimit: nextLow, upperLimit: nextLow + width, frequency: 0 },
                  ],
                };
              })
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add class
          </Button>
        </div>
      )}

      {active.kind === 'discrete' && (
        <div className="space-y-2">
          <div className="overflow-x-auto border rounded-md" style={{ borderColor: 'var(--border-hairline)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-1.5 text-left">Value (x)</th>
                  <th className="p-1.5 text-left">Frequency (f)</th>
                  <th className="p-1.5 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {(active.valueFrequencies ?? []).map((row, idx) => (
                  <tr key={idx} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="p-1">
                      <input
                        type="number"
                        value={Number.isFinite(row.value) ? row.value : ''}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            valueFrequencies: (d.valueFrequencies ?? []).map((r, i) => (i === idx ? { ...r, value: v } : r)),
                          }));
                        }}
                        className="w-20 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        value={Number.isFinite(row.frequency) ? row.frequency : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? NaN : Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            valueFrequencies: (d.valueFrequencies ?? []).map((r, i) => (i === idx ? { ...r, frequency: v } : r)),
                          }));
                        }}
                        className="w-20 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <button
                        type="button"
                        aria-label={`Delete row ${idx + 1}`}
                        onClick={() =>
                          updateActiveDataset((d) => ({
                            ...d,
                            valueFrequencies: (d.valueFrequencies ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--status-error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            size="sm"
            onClick={() =>
              updateActiveDataset((d) => ({
                ...d,
                valueFrequencies: [...(d.valueFrequencies ?? []), { value: (d.valueFrequencies?.length ?? 0) + 1, frequency: 1 }],
              }))
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add row
          </Button>
        </div>
      )}

      {active.kind === 'categorical' && (
        <div className="space-y-2">
          <div className="overflow-x-auto border rounded-md" style={{ borderColor: 'var(--border-hairline)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-1.5 text-left">Category</th>
                  <th className="p-1.5 text-left">Frequency</th>
                  <th className="p-1.5 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {(active.categories ?? []).map((row, idx) => (
                  <tr key={idx} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="p-1">
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) =>
                          updateActiveDataset((d) => ({
                            ...d,
                            categories: (d.categories ?? []).map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)),
                          }))
                        }
                        className="w-24 rounded border px-1.5 py-1"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        value={Number.isFinite(row.frequency) ? row.frequency : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? NaN : Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            categories: (d.categories ?? []).map((r, i) => (i === idx ? { ...r, frequency: v } : r)),
                          }));
                        }}
                        className="w-16 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <button
                        type="button"
                        aria-label={`Delete category ${idx + 1}`}
                        onClick={() =>
                          updateActiveDataset((d) => ({
                            ...d,
                            categories: (d.categories ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--status-error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            size="sm"
            onClick={() =>
              updateActiveDataset((d) => ({
                ...d,
                categories: [...(d.categories ?? []), { label: `Item ${(d.categories?.length ?? 0) + 1}`, frequency: 1 }],
              }))
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add category
          </Button>
        </div>
      )}

      {active.kind === 'paired' && (
        <div className="space-y-2">
          <div className="overflow-x-auto border rounded-md" style={{ borderColor: 'var(--border-hairline)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-1.5 text-left">x</th>
                  <th className="p-1.5 text-left">y</th>
                  <th className="p-1.5 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {(active.pairs ?? []).map((row, idx) => (
                  <tr key={idx} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="p-1">
                      <input
                        type="number"
                        value={row.x}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            pairs: (d.pairs ?? []).map((r, i) => (i === idx ? { ...r, x: v } : r)),
                          }));
                        }}
                        className="w-20 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        value={row.y}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveDataset((d) => ({
                            ...d,
                            pairs: (d.pairs ?? []).map((r, i) => (i === idx ? { ...r, y: v } : r)),
                          }));
                        }}
                        className="w-20 rounded border px-1.5 py-1 font-mono-data"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </td>
                    <td className="p-1">
                      <button
                        type="button"
                        aria-label={`Delete pair ${idx + 1}`}
                        onClick={() =>
                          updateActiveDataset((d) => ({
                            ...d,
                            pairs: (d.pairs ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--status-error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            size="sm"
            onClick={() =>
              updateActiveDataset((d) => ({
                ...d,
                pairs: [...(d.pairs ?? []), { x: (d.pairs?.length ?? 0) + 1, y: 0 }],
              }))
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add pair
          </Button>
        </div>
      )}

      {(active.kind === 'grouped' || active.kind === 'discrete' || active.kind === 'paired') && (
        <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Paste spreadsheet rows (tab or comma separated)
          </label>
          <textarea
            rows={2}
            placeholder={active.kind === 'grouped' ? '0\t10\t4\n10\t20\t6' : '1\t12\n2\t18'}
            onPaste={(e) => {
              const txt = e.clipboardData.getData('text');
              if (txt) {
                e.preventDefault();
                handlePasteTable(txt);
              }
            }}
            onChange={(e) => {
              if (e.target.value.includes('\n')) {
                handlePasteTable(e.target.value);
                e.target.value = '';
              }
            }}
            className="mt-1 w-full rounded border p-1.5 font-mono-data text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>
      )}
    </div>
  );
}
