import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { SAMPLE_DATASETS, generateRandomDataset } from '../content/datasets';
import { FORMULA_ENTRIES } from '../content/formulas';
import { generateQuestionByTopic, markQuestionPart } from '../content/questions';
import { buildMistakeExercises } from '../features/practise/FindTheMistakePage';
import { buildFrequencyTable } from '../engine/frequency';
import { buildGraphModel } from '../engine/graphModels';
import { groupedSummary } from '../engine/groupedStats';
import { rawSummary } from '../engine/rawStats';
import { runAllSelfTests, type SelfTestCaseResult, type SelfTestReport } from '../engine/selfTests';
import { validateDataset } from '../engine/validate';
import { useViewport } from '../components/layout/useViewport';
import { Button } from '../components/ui/Primitives';
import { testIndexedDbHealth } from '../storage/indexedDb';
import { testLocalStorageHealth } from '../storage/localStorage';
import { useSettingsStore } from '../state/settingsStore';

function hexLuminance(hex: string): number | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hexA: string, hexB: string): number | null {
  const la = hexLuminance(hexA);
  const lb = hexLuminance(hexB);
  if (la === null || lb === null) return null;
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function runContentExtendedTests(): SelfTestCaseResult[] {
  const out: SelfTestCaseResult[] = [];

  // 1. Validate all 10 sample datasets
  const invalidSamples = SAMPLE_DATASETS.filter((s) => !validateDataset(s.dataset).valid);
  out.push({
    id: 'ext-samples',
    category: 'Curriculum Content',
    name: 'All 10 Nigerian sample datasets pass strict validation',
    passed: invalidSamples.length === 0,
    expected: '10/10 valid',
    actual: `${SAMPLE_DATASETS.length - invalidSamples.length}/10 valid`,
  });

  // 2. Seeded generator reproducibility
  const gA = generateRandomDataset({ seed: 77, count: 40, min: 10, max: 90, classWidth: 10, distribution: 'symmetrical', outputKind: 'grouped' });
  const gB = generateRandomDataset({ seed: 77, count: 40, min: 10, max: 90, classWidth: 10, distribution: 'symmetrical', outputKind: 'grouped' });
  const sameClasses = JSON.stringify(gA.classes?.map((c) => c.frequency)) === JSON.stringify(gB.classes?.map((c) => c.frequency));
  out.push({
    id: 'ext-seed',
    category: 'Curriculum Content',
    name: 'Seeded random generator produces identical datasets for identical seeds',
    passed: sameClasses,
    expected: 'Identical frequencies',
    actual: sameClasses ? 'Matched' : 'Mismatch',
  });

  // 3. Formula Reference live computations finite
  const finiteFormulas = FORMULA_ENTRIES.every((f) => Number.isFinite(f.computeExample().numericValue));
  out.push({
    id: 'ext-formulas',
    category: 'Curriculum Content',
    name: `All ${FORMULA_ENTRIES.length} Formula Reference live examples compute finite values`,
    passed: finiteFormulas,
    expected: 'All finite',
    actual: finiteFormulas ? 'All finite' : 'NaN detected',
  });

  // 4. Generated practice question property check (200 generated sets)
  let qFailures = 0;
  for (let i = 0; i < 200; i++) {
    const q = generateQuestionByTopic(i % 10, 500 + i);
    for (const p of q.parts) {
      if (p.expectedNumeric !== undefined) {
        if (!Number.isFinite(p.expectedNumeric)) qFailures++;
        const okRes = markQuestionPart(p, { numericText: String(p.expectedNumeric) });
        if (!okRes.correct) qFailures++;
      }
    }
  }
  out.push({
    id: 'ext-gen-q-200',
    category: 'Curriculum Content',
    name: '200 seeded generated practice questions mark cleanly with finite answers',
    passed: qFailures === 0,
    expected: '0 failures / 200',
    actual: qFailures === 0 ? '200/200 passed' : `${qFailures} failures`,
  });

  // 5. All 12 Find-the-Mistake exercises have 1 faulty line, valid fix, and wrongValue !== correctValue
  const mistakes = buildMistakeExercises();
  const validMistakes =
    mistakes.length === 12 &&
    mistakes.every(
      (m) =>
        m.lines.filter((l) => l.isFaulty).length === 1 &&
        m.correctFixIndex >= 0 &&
        m.correctFixIndex < m.fixOptions.length &&
        Math.abs(m.wrongValue - m.correctValue) > 1e-6,
    );
  out.push({
    id: 'ext-mistakes-12',
    category: 'Curriculum Content',
    name: 'All 12 Find-the-Mistake errors diverge quantitatively from correct engine values',
    passed: validMistakes,
    expected: '12/12 divergent',
    actual: `${mistakes.length} checked`,
  });

  // 6. Scale & performance stress check: 5,000 raw values + 40-class grouped table & graphs
  const tPerf0 = performance.now();
  const raw5k = Array.from({ length: 5000 }, (_, i) => ((i * 37) % 100) + 1);
  const r5k = rawSummary(raw5k, 'halves-exclusive', 'population');
  const classes40 = Array.from({ length: 40 }, (_, i) => ({
    id: `c40-${i}`,
    lowerLimit: i * 5,
    upperLimit: (i + 1) * 5,
    frequency: 3 + (i % 7),
  }));
  const tbl40 = buildFrequencyTable(classes40);
  const sum40 = groupedSummary(classes40, 'population');
  const hist40 = buildGraphModel('histogram', {
    id: 'perf-40',
    name: '40-Class Perf',
    description: '',
    kind: 'grouped',
    variableName: 'x',
    origin: 'generated',
    boundaryRule: 'lower-inclusive',
    classes: classes40,
    createdAt: '',
    updatedAt: '',
  });
  const perfMs = Math.round(performance.now() - tPerf0);
  const perfOk =
    Boolean(r5k && sum40 && tbl40.value.rows.length === 40 && (hist40.bars?.length ?? 0) === 40) &&
    perfMs < 500;
  out.push({
    id: 'ext-perf-scale',
    category: 'Performance & Scale',
    name: '5,000 raw values & 40-class grouped table + histogram compute cleanly under 500 ms',
    passed: perfOk,
    expected: '5000 raw + 40 classes (<500 ms)',
    actual: `${perfMs} ms`,
  });

  return out;
}

export function DiagnosticsPage() {
  const viewport = useViewport();
  const { theme, customColours } = useSettingsStore();
  const [lsHealth, setLsHealth] = useState<{ ok: boolean; message: string } | null>(null);
  const [idbHealth, setIdbHealth] = useState<{ ok: boolean; message: string } | null>(null);
  const [report, setReport] = useState<SelfTestReport | null>(() => runAllSelfTests(runContentExtendedTests));
  const [filterFailOnly, setFilterFailOnly] = useState(false);

  const customContrastText = contrastRatio(customColours.text, customColours.background);
  const customContrastAccent = contrastRatio(customColours.primary, customColours.background);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const swStatus =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? navigator.serviceWorker.controller
        ? 'Active offline service worker'
        : 'Supported (activates after production build)'
      : 'Not supported in this browser';

  const visibleResults = useMemo(() => {
    if (!report) return [];
    return filterFailOnly ? report.results.filter((r) => !r.passed) : report.results;
  }, [report, filterFailOnly]);

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="font-display text-xl font-bold">Diagnostics, Self-Test &amp; Teacher Guide</h1>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          Verify mathematical invariants across 1,000+ test cases, test local device storage and read classroom guidance.
        </p>
      </div>

      {/* Environment & Storage Health */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <section className="rounded-xl border p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <h2 className="font-display font-bold text-sm">Device &amp; Viewport Telemetry</h2>
          <div className="grid grid-cols-2 gap-2 font-mono-data">
            <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-sans" style={{ color: 'var(--text-muted)' }}>Viewport (CSS px)</div>
              <strong>{viewport.width} × {viewport.height}</strong>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-sans" style={{ color: 'var(--text-muted)' }}>Device Pixel Ratio</div>
              <strong>{dpr.toFixed(2)}×</strong>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-sans" style={{ color: 'var(--text-muted)' }}>Breakpoint</div>
              <strong>{viewport.breakpoint}</strong>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-sans" style={{ color: 'var(--text-muted)' }}>Aspect Ratio</div>
              <strong>{(viewport.width / Math.max(1, viewport.height)).toFixed(2)}</strong>
            </div>
          </div>
          <div className="pt-1" style={{ color: 'var(--text-muted)' }}>
            Version 1.0.0 · Offline status: {swStatus}
          </div>
        </section>

        <section className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          <h2 className="font-display font-bold text-sm">Storage Read / Write Checks</h2>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setLsHealth(testLocalStorageHealth())}>
              Test localStorage
            </Button>
            <Button size="sm" onClick={async () => setIdbHealth(await testIndexedDbHealth())}>
              Test IndexedDB
            </Button>
          </div>
          {lsHealth && (
            <div className="rounded border p-2" style={{ backgroundColor: lsHealth.ok ? 'var(--status-success-bg)' : 'var(--status-error-bg)', color: lsHealth.ok ? 'var(--status-success)' : 'var(--status-error)' }}>
              {lsHealth.message}
            </div>
          )}
          {idbHealth && (
            <div className="rounded border p-2" style={{ backgroundColor: idbHealth.ok ? 'var(--status-success-bg)' : 'var(--status-error-bg)', color: idbHealth.ok ? 'var(--status-success)' : 'var(--status-error)' }}>
              {idbHealth.message}
            </div>
          )}
        </section>
      </div>

      {/* Automated Mathematical Self-Tests */}
      <section className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>Automated Mathematical Self-Test Suite</span>
            </h2>
            {report && (
              <p className="text-xs mt-0.5 font-mono-data" style={{ color: report.failed === 0 ? 'var(--status-success)' : 'var(--status-error)' }}>
                {report.passed} / {report.total} checks passed ({report.failed} failed) in {report.durationMs} ms
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs flex items-center gap-1.5">
              <input type="checkbox" checked={filterFailOnly} onChange={(e) => setFilterFailOnly(e.target.checked)} />
              <span>Show failures only</span>
            </label>
            <Button size="sm" variant="primary" onClick={() => setReport(runAllSelfTests(runContentExtendedTests))}>
              <Play className="w-3.5 h-3.5" />
              <span>Run Full Self-Test</span>
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96 border rounded-lg" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                <th className="p-2 text-left">Status</th>
                <th className="p-2 text-left">Group</th>
                <th className="p-2 text-left">Assertion</th>
                <th className="p-2 text-left">Expected</th>
                <th className="p-2 text-left">Actual</th>
              </tr>
            </thead>
            <tbody>
              {visibleResults.map((r) => (
                <tr key={r.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="p-2">
                    {r.passed ? (
                      <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--status-success)' }} />
                    ) : (
                      <XCircle className="w-4 h-4" style={{ color: 'var(--status-error)' }} />
                    )}
                  </td>
                  <td className="p-2 font-semibold">{r.category}</td>
                  <td className="p-2">{r.name}</td>
                  <td className="p-2 font-mono-data">{r.expected}</td>
                  <td className="p-2 font-mono-data">{r.actual}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Teacher User Guide & Known Limitations */}
      <section className="rounded-xl border p-4 space-y-3 text-xs" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
        <h2 className="font-display font-bold text-base flex items-center gap-1.5">
          <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <span>Teacher&apos;s Quick Guide &amp; Known Limitations</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" style={{ color: 'var(--text-secondary)' }}>
          <div className="space-y-1.5">
            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>Classroom Workflow</div>
            <p>• Open <strong>Teacher&apos;s Workspace</strong> to toggle <em>Show/Hide Answers</em> globally before displaying problems on a projector.</p>
            <p>• Use <strong>Graph Curtain</strong> to freeze a prepared graph until learners have plotted their own paper copy.</p>
            <p>• Open <strong>PDF Split Screen</strong> to project WAEC past questions side by side with a live ogive or histogram.</p>
            <p>• Press <strong>[</strong> / <strong>]</strong> to hide side panels or launch <strong>Presentation Mode</strong> for clutter-free projection.</p>
            <p>• <strong>Checking Offline Mode:</strong> Open the built or deployed app in its own browser tab, wait for first load, switch DevTools → Network to <em>Offline</em>, and reload (no external CDNs are called at runtime).</p>
          </div>
          <div className="space-y-1.5">
            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>Mathematical Notes, Contrast &amp; Limitations</div>
            <p>• All calculations run client-side on this device; clearing browser site data deletes locally saved datasets unless exported as JSON backup.</p>
            <p>• Grouped quartiles, medians and percentiles use straight-line interpolation across true class boundaries and are always estimates.</p>
            <p>• Smooth (&ldquo;hand-drawn&rdquo;) ogive curves are visual guides and can differ slightly from linear interpolation formulas.</p>
            <p>• Password-protected PDFs cannot be decrypted inside the local PDF viewer; palm rejection on touchscreens relies on browser OS handling.</p>
            <p className="font-mono-data">
              • Active theme: <strong>{theme}</strong> · Custom theme defaults AA check: text/bg{' '}
              {customContrastText ? `${customContrastText.toFixed(2)}:1` : 'n/a'} (≥ 4.5:1 AA), primary/bg{' '}
              {customContrastAccent ? `${customContrastAccent.toFixed(2)}:1` : 'n/a'} (≥ 3.0:1 large/UI).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
