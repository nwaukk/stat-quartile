import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, Upload } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { buildFrequencyTable } from '../../engine/frequency';
import { buildGraphModel } from '../../engine/graphModels';
import { groupedSummary } from '../../engine/groupedStats';
import { rawSummary } from '../../engine/rawStats';
import { Button } from '../../components/ui/Primitives';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { useAnnotationStore } from '../../state/annotationStore';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useProgressStore } from '../../state/progressStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';
import { validateBackupPayload, type WorkspaceBackup } from '../../storage/backup';
import {
  dbDeleteDemonstration,
  dbGetAllAnnotations,
  dbGetAllDemonstrations,
  dbSaveDemonstration,
  type StoredAnnotationLayer,
  type StoredDemonstration,
} from '../../storage/indexedDb';
import { STORAGE_SCHEMA_VERSION } from '../../storage/localStorage';
import { useNavigate } from 'react-router-dom';
import type { GraphTypeId } from '../../engine/types';
import { FormulaSteps } from '../../components/ui/FormulaSteps';

export function SavedWorkPage() {
  const navigate = useNavigate();
  const { datasets, activeId, setActiveDataset, replaceAllDatasets } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { activeGraphType, setActiveGraphType } = useGraphStore();
  const settings = useSettingsStore();
  const progress = useProgressStore();
  const { layers, replaceAllLayers, clearLayer } = useAnnotationStore();
  const { pushToast, openConfirm } = useUiStore();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [incTable, setIncTable] = useState(true);
  const [incStats, setIncStats] = useState(true);
  const [incSteps, setIncSteps] = useState(true);
  const [incInterp, setIncInterp] = useState(true);
  const [incGraph, setIncGraph] = useState(true);
  const [incNotes, setIncNotes] = useState(true);
  const [teacherNotes, setTeacherNotes] = useState('Prepared for classroom discussion and revision.');
  const [pendingBackup, setPendingBackup] = useState<WorkspaceBackup | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [savedDemos, setSavedDemos] = useState<StoredDemonstration[]>([]);
  const [savedLayers, setSavedLayers] = useState<StoredAnnotationLayer[]>([]);

  const refreshSavedItems = async () => {
    setSavedDemos(await dbGetAllDemonstrations());
    setSavedLayers(await dbGetAllAnnotations());
  };

  useEffect(() => {
    void refreshSavedItems();
  }, [layers]);

  const table = useMemo(
    () => (active?.kind === 'grouped' ? buildFrequencyTable(active.classes ?? []).value : null),
    [active],
  );
  const groupedStats = useMemo(
    () => (active?.kind === 'grouped' ? groupedSummary(active.classes ?? [], settings.spreadMode) : null),
    [active, settings.spreadMode],
  );
  const rawStats = useMemo(
    () => (active?.kind === 'raw' ? rawSummary(active.values ?? [], settings.quartileMethod, settings.spreadMode) : null),
    [active, settings.quartileMethod, settings.spreadMode],
  );

  const reportGraphModel = useMemo(() => {
    if (!active) return null;
    if (active.kind === 'grouped') return buildGraphModel('less-than-ogive', active);
    if (active.kind === 'raw' || active.kind === 'discrete') return buildGraphModel('box-plot', active);
    if (active.kind === 'categorical') return buildGraphModel('bar-chart', active);
    return buildGraphModel('scatter-graph', active);
  }, [active, activeGraphType]);

  const handleExportWorkspace = async () => {
    const annotations = await dbGetAllAnnotations();
    const demonstrations = await dbGetAllDemonstrations();
    const backup: WorkspaceBackup = {
      app: 'statistics-visual-lab',
      schemaVersion: STORAGE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      datasets,
      settings: {
        theme: settings.theme,
        customColours: settings.customColours,
        displaySize: settings.displaySize,
        uiTextScale: settings.uiTextScale,
        graphTextScale: settings.graphTextScale,
        layoutPreset: settings.layoutPreset,
        decimalPlaces: settings.decimalPlaces,
        quartileMethod: settings.quartileMethod,
        spreadMode: settings.spreadMode,
        reduceMotion: settings.reduceMotion,
        showAnswers: settings.showAnswers,
      },
      progress: {
        bookmarks: progress.bookmarks,
        recents: progress.recents,
        completedLessons: progress.completedLessons,
        lessonStepById: progress.lessonStepById,
        lastLessonId: progress.lastLessonId,
        questionAttempts: progress.questionAttempts,
        constructionCompleted: progress.constructionCompleted,
        mistakeCompleted: progress.mistakeCompleted,
      },
      annotations,
      demonstrations,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `svl-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Full workspace JSON backup exported.', 'success');
  };

  const handleSelectBackupFile = async (file: File) => {
    setBackupError(null);
    setPendingBackup(null);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.backup) {
        setBackupError(check.error ?? 'Invalid backup.');
        return;
      }
      setPendingBackup(check.backup);
    } catch {
      setBackupError('Selected file is not valid JSON.');
    }
  };

  const applyPendingBackup = async () => {
    if (!pendingBackup) return;
    replaceAllDatasets(pendingBackup.datasets);
    if (pendingBackup.settings && typeof pendingBackup.settings === 'object') {
      settings.replaceSettings(pendingBackup.settings as Record<string, unknown>);
    }
    if (pendingBackup.progress && typeof pendingBackup.progress === 'object') {
      progress.replaceProgress(pendingBackup.progress as Record<string, unknown>);
    }
    if (Array.isArray(pendingBackup.annotations)) {
      replaceAllLayers(pendingBackup.annotations);
    }
    if (Array.isArray(pendingBackup.demonstrations)) {
      for (const d of pendingBackup.demonstrations) await dbSaveDemonstration(d);
    }
    setPendingBackup(null);
    pushToast('Workspace restored from backup JSON.', 'success');
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div>
          <h1 className="font-display text-xl font-bold">Saved Work, Teaching Report &amp; Backup</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Print or save clean classroom handouts as PDF, and back up all datasets, annotations and progress locally.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => window.print()}>
          <Printer className="w-3.5 h-3.5" />
          <span>Print / Save as PDF</span>
        </Button>
      </div>

      {/* Full Workspace Backup & Restore */}
      <section className="rounded-xl border p-4 space-y-3 text-xs no-print" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base">Workspace Backup &amp; Restore (JSON)</h2>
            <p style={{ color: 'var(--text-muted)' }}>
              Currently stored: {datasets.length} datasets · {progress.completedLessons.length} completed lessons · {savedDemos.length} saved teacher demonstrations · {savedLayers.filter((l) => l.objects.length > 0).length} annotated graph layers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => void handleExportWorkspace()}>
              <Download className="w-3.5 h-3.5" />
              <span>Export Full Backup</span>
            </Button>
            <Button size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" />
              <span>Restore from JSON</span>
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleSelectBackupFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {backupError && (
          <div className="rounded border p-2.5" style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--status-error)', color: 'var(--status-error)' }}>
            {backupError}
          </div>
        )}

        {pendingBackup && (
          <div className="rounded-lg border p-3 space-y-2" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
            <div className="font-bold">Backup Preview (exported {new Date(pendingBackup.exportedAt).toLocaleString()})</div>
            <p>
              Contains {pendingBackup.datasets.length} datasets, {pendingBackup.annotations?.length ?? 0} annotation layers, and{' '}
              {pendingBackup.demonstrations?.length ?? 0} demonstrations.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  openConfirm(
                    'Overwrite workspace with backup?',
                    'Restoring replaces your current datasets, settings and progress with this backup file.',
                    () => void applyPendingBackup(),
                    'Restore Workspace',
                  )
                }
              >
                Confirm Restore
              </Button>
              <Button size="sm" onClick={() => setPendingBackup(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </section>

      {/* Saved Demonstrations & Annotation Layers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs no-print">
        <section className="rounded-xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <h2 className="font-display font-bold text-sm">Saved Teacher Demonstrations ({savedDemos.length})</h2>
          {savedDemos.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No demonstrations saved yet. Save one from Teacher&apos;s Workspace.</p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {savedDemos.map((d) => (
                <div key={d.id} className="rounded border p-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{d.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{d.graphType}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setActiveDataset(d.datasetId);
                        setActiveGraphType(d.graphType as GraphTypeId);
                        navigate('/teach/teacher-workspace');
                      }}
                    >
                      Open
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        void dbDeleteDemonstration(d.id).then(refreshSavedItems);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <h2 className="font-display font-bold text-sm">Saved Annotated Graph Layers</h2>
          {savedLayers.filter((l) => l.objects.length > 0).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No saved graph or whiteboard annotations yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {savedLayers
                .filter((l) => l.objects.length > 0)
                .map((l) => (
                  <div key={l.layerKey} className="rounded border p-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
                    <div className="min-w-0">
                      <div className="font-mono-data truncate">{l.layerKey}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{l.objects.length} strokes/shapes</div>
                    </div>
                    <Button size="sm" variant="danger" onClick={() => clearLayer(l.layerKey)}>
                      Clear
                    </Button>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>

      {/* Teaching Report Builder Controls */}
      <section className="rounded-xl border p-4 space-y-3 text-xs no-print" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <h2 className="font-display font-bold text-base">Teaching Report Builder (Print-Ready)</h2>
        <div className="flex flex-wrap gap-3">
          {[
            ['Frequency / Summary Table', incTable, setIncTable],
            ['Computed Statistics', incStats, setIncStats],
            ['Formula & Substitution Steps', incSteps, setIncSteps],
            ['Interpretation Summary', incInterp, setIncInterp],
            ['Main Graph', incGraph, setIncGraph],
            ['Teacher Notes', incNotes, setIncNotes],
          ].map(([label, val, setter]) => (
            <label key={String(label)} className="flex items-center gap-1.5">
              <input type="checkbox" checked={Boolean(val)} onChange={(e) => (setter as (b: boolean) => void)(e.target.checked)} />
              <span>{String(label)}</span>
            </label>
          ))}
        </div>
        {incNotes && (
          <textarea
            rows={2}
            value={teacherNotes}
            onChange={(e) => setTeacherNotes(e.target.value)}
            className="w-full rounded border p-2"
            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
          />
        )}
        <p style={{ color: 'var(--text-muted)' }}>
          Tip: Choose &ldquo;Save as PDF&rdquo; in your browser print dialog. If embedded inside an app preview iframe and printing is blocked, open in a dedicated tab.
        </p>
      </section>

      {/* Printable Report Sheet */}
      <article className="rounded-xl border p-5 space-y-4 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-display text-lg font-bold">{active?.name ?? 'Statistics Report'}</h2>
          <p style={{ color: 'var(--text-secondary)' }}>{active?.description}</p>
        </div>

        {incTable && table && (
          <table className="w-full text-xs border" style={{ borderColor: 'var(--border-hairline)' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                <th className="p-2 text-left">Class</th>
                <th className="p-2 text-right">Boundaries</th>
                <th className="p-2 text-right">Midpoint</th>
                <th className="p-2 text-right">f</th>
                <th className="p-2 text-right">&lt;CF</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r.id} className="border-t font-mono-data" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="p-2">{r.label}</td>
                  <td className="p-2 text-right">{formatNumber(r.lowerBoundary, 1)}–{formatNumber(r.upperBoundary, 1)}</td>
                  <td className="p-2 text-right">{formatNumber(r.midpoint, 2)}</td>
                  <td className="p-2 text-right">{r.frequency}</td>
                  <td className="p-2 text-right">{r.lessThanCF}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {incStats && (groupedStats || rawStats) && settings.showAnswers && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-data">
            {groupedStats && (
              <>
                <div className="rounded border p-2"><div>Est. Mean</div><strong>{formatNumber(groupedStats.mean.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>Est. Median</div><strong>{formatNumber(groupedStats.median.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>Est. IQR</div><strong>{formatNumber(groupedStats.iqr.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>Est. SD</div><strong>{formatNumber(groupedStats.sd.value, settings.decimalPlaces)}</strong></div>
              </>
            )}
            {rawStats && (
              <>
                <div className="rounded border p-2"><div>Mean (Exact)</div><strong>{formatNumber(rawStats.mean.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>Median (Exact)</div><strong>{formatNumber(rawStats.median.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>IQR ({settings.quartileMethod})</div><strong>{formatNumber(rawStats.iqr.value, settings.decimalPlaces)}</strong></div>
                <div className="rounded border p-2"><div>SD ({settings.spreadMode})</div><strong>{formatNumber(rawStats.sd.value, settings.decimalPlaces)}</strong></div>
              </>
            )}
          </div>
        )}

        {incSteps && settings.showAnswers && (groupedStats || rawStats) && (
          <div className="space-y-3">
            {groupedStats && <FormulaSteps title="Grouped Median Working (Estimated)" traced={groupedStats.median} />}
            {rawStats && <FormulaSteps title="Mean Working (Exact)" traced={rawStats.mean} />}
          </div>
        )}

        {incInterp && settings.showAnswers && (groupedStats || rawStats) && (
          <div className="rounded border p-3 space-y-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
            <strong>Automated Interpretation:</strong>{' '}
            {groupedStats
              ? `Grouped estimates place the centre near mean ${formatNumber(groupedStats.mean.value, settings.decimalPlaces)} and median ${formatNumber(groupedStats.median.value, settings.decimalPlaces)}, with IQR ${formatNumber(groupedStats.iqr.value, settings.decimalPlaces)} (${groupedStats.skewInterpretation}).`
              : rawStats
                ? `Exact values give mean ${formatNumber(rawStats.mean.value, settings.decimalPlaces)}, median ${formatNumber(rawStats.median.value, settings.decimalPlaces)}, and IQR ${formatNumber(rawStats.iqr.value, settings.decimalPlaces)}.`
                : null}
          </div>
        )}

        {incGraph && reportGraphModel && (
          <div className="min-h-[340px]">
            <GraphCanvas model={reportGraphModel} layerKey={`report-${active?.id}`} enableAnnotations={false} />
          </div>
        )}

        {incNotes && teacherNotes && (
          <div className="rounded border p-3" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
            <strong>Notes:</strong> {teacherNotes}
          </div>
        )}
      </article>
    </div>
  );
}
