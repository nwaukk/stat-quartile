import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Circle, Sparkles } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GLOSSARY_TERMS } from '../../content/glossary';
import { ALL_LESSONS, type LessonDef } from '../../content/lessons';
import { SAMPLE_DATASETS } from '../../content/datasets';
import { CORE_FIXTURES } from '../../engine/fixtures';
import { buildFrequencyTable } from '../../engine/frequency';
import { rawSummary } from '../../engine/rawStats';
import { GRAPH_REGISTRY } from '../../graphs/registry';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useProgressStore } from '../../state/progressStore';
import { useSettingsStore } from '../../state/settingsStore';

const CLASSIFY_ITEMS = [
  { id: 'ci-1', label: 'Number of siblings in a household', kind: 'discrete' },
  { id: 'ci-2', label: 'Height of a SS2 pupil (cm)', kind: 'continuous' },
  { id: 'ci-3', label: 'Books borrowed from school library', kind: 'discrete' },
  { id: 'ci-4', label: 'Daily rainfall in Ibadan (mm)', kind: 'continuous' },
  { id: 'ci-5', label: 'Bus passengers boarding at Oshodi', kind: 'discrete' },
  { id: 'ci-6', label: 'Time taken to run 100 m (seconds)', kind: 'continuous' },
  { id: 'ci-7', label: 'Goals scored in a football match', kind: 'discrete' },
  { id: 'ci-8', label: 'Body temperature in a clinic (°C)', kind: 'continuous' },
] as const;

const TALLY_RAW = [12, 24, 18, 35, 42, 15, 29, 31, 8, 22, 27, 39, 14, 20, 33, 44, 19, 26, 37, 11];
const TALLY_BINS = [
  { label: '0–10', min: 0, max: 10 },
  { label: '10–20', min: 10, max: 20 },
  { label: '20–30', min: 20, max: 30 },
  { label: '30–40', min: 30, max: 40 },
  { label: '40–50', min: 40, max: 50 },
];

export function LessonPlayerPage({ filterIds }: { filterIds: string[] }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setActiveDataset, loadFixtureIntoStore, datasets } = useDatasetStore();
  const { completedLessons, lessonStepById, setLessonStep, markLessonCompleted } = useProgressStore();
  const { showAnswers } = useSettingsStore();

  const lessons = useMemo(() => ALL_LESSONS.filter((l) => filterIds.includes(l.id)), [filterIds]);
  const requestedId = searchParams.get('lesson');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(() =>
    requestedId && filterIds.includes(requestedId) ? requestedId : lessons[0]?.id ?? ALL_LESSONS[0].id,
  );

  useEffect(() => {
    if (requestedId && filterIds.includes(requestedId)) {
      setSelectedLessonId(requestedId);
    } else if (!filterIds.includes(selectedLessonId) && lessons[0]) {
      setSelectedLessonId(lessons[0].id);
    }
  }, [requestedId, filterIds, lessons, selectedLessonId]);

  const lesson: LessonDef | undefined = lessons.find((l) => l.id === selectedLessonId) ?? lessons[0];
  const savedStep = lesson ? (lessonStepById[lesson.id] ?? 0) : 0;
  const [stepIdx, setStepIdx] = useState(savedStep);

  useEffect(() => {
    if (lesson) setStepIdx(Math.min(lesson.steps.length - 1, lessonStepById[lesson.id] ?? 0));
  }, [lesson?.id]);

  // Interactive widget states
  const [classifyAns, setClassifyAns] = useState<Record<string, 'discrete' | 'continuous'>>({});
  const [sorterText, setSorterText] = useState('18, 12, 25, 18, 30, 14, 22');
  const [tallyCount, setTallyCount] = useState(6);
  const [selectedGraphId, setSelectedGraphId] = useState(GRAPH_REGISTRY[0].id);
  const [selectedClaimIdxs, setSelectedClaimIdxs] = useState<number[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [checkedQ, setCheckedQ] = useState(false);

  if (!lesson) return null;
  const step = lesson.steps[stepIdx] ?? lesson.steps[0];

  const handleStep = (next: number) => {
    const clamped = Math.max(0, Math.min(lesson.steps.length - 1, next));
    setStepIdx(clamped);
    setLessonStep(lesson.id, clamped);
    setSelectedOption(null);
    setCheckedQ(false);
    if (clamped === lesson.steps.length - 1) {
      markLessonCompleted(lesson.id);
    }
  };

  const handleLoadAndGo = (dsId?: string, route?: string) => {
    if (dsId) {
      const sample = SAMPLE_DATASETS.find((s) => s.dataset.id === dsId)?.dataset;
      const fixture = CORE_FIXTURES.find((f) => f.id === dsId);
      const target = datasets.find((d) => d.id === dsId) ?? sample ?? fixture;
      if (target) {
        loadFixtureIntoStore(target);
        setActiveDataset(target.id);
      }
    }
    if (route) navigate(route);
  };

  const sortedLiveNums = sorterText
    .split(/[\s,;]+/)
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  const tallyMap = useMemo(() => {
    const counts = TALLY_BINS.map(() => 0);
    TALLY_RAW.slice(0, tallyCount).forEach((val) => {
      const idx = TALLY_BINS.findIndex((b) => val >= b.min && val < b.max);
      if (idx >= 0) counts[idx]++;
    });
    return counts;
  }, [tallyCount]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-5xl mx-auto">
      {/* Lesson Tabs when multiple lessons live under a module */}
      {lessons.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {lessons.map((l) => {
            const done = completedLessons.includes(l.id);
            const active = l.id === lesson.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedLessonId(l.id)}
                className="rounded-md border px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                  backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-primary-fg)' : 'var(--text-primary)',
                }}
              >
                {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                <span>{l.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Lesson Header */}
      <div
        className="rounded-xl border p-4 space-y-2"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {lesson.tierLabel} · ~{lesson.estimatedMinutes} min
          </span>
          <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
            Step {stepIdx + 1} / {lesson.steps.length}
          </span>
        </div>
        <h1 className="font-display text-xl font-bold">{lesson.title}</h1>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {lesson.objectives.map((obj, i) => (
            <li key={i}>• {obj}</li>
          ))}
        </ul>
      </div>

      {/* Step Content Card */}
      <div
        className="rounded-xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-lg font-bold">{step.title}</h2>
        {step.body && <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{step.body}</p>}

        {step.glossaryTerms && step.glossaryTerms.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {step.glossaryTerms.map((term) => {
              const entry = GLOSSARY_TERMS.find((g) => g.term.toLowerCase() === term.toLowerCase());
              if (!entry) return null;
              return (
                <div key={term} className="rounded-lg border p-2.5 text-xs" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
                  <div className="font-bold">{entry.term}</div>
                  <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>{entry.definition}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Widgets */}
        {step.widgetId === 'classify-examples' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {CLASSIFY_ITEMS.map((it) => {
              const choice = classifyAns[it.id];
              const ok = choice === it.kind;
              return (
                <div key={it.id} className="rounded-lg border p-3 space-y-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
                  <div className="font-semibold">{it.label}</div>
                  <div className="flex gap-2">
                    {(['discrete', 'continuous'] as const).map((k) => (
                      <Button
                        key={k}
                        size="sm"
                        variant={choice === k ? 'primary' : 'secondary'}
                        onClick={() => setClassifyAns((s) => ({ ...s, [it.id]: k }))}
                      >
                        {k}
                      </Button>
                    ))}
                  </div>
                  {choice && (
                    <div style={{ color: ok ? 'var(--status-success)' : 'var(--status-warning)' }}>
                      {ok ? 'Correct!' : `Look again: this is ${it.kind}.`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {step.widgetId === 'live-sorter' && (
          <div className="space-y-3 text-xs">
            <input
              type="text"
              value={sorterText}
              onChange={(e) => setSorterText(e.target.value)}
              className="w-full rounded border px-3 py-2 font-mono-data"
              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
            />
            <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
              <div className="font-bold">Ascending Array (n = {sortedLiveNums.length})</div>
              <div className="flex flex-wrap gap-1.5 font-mono-data">
                {sortedLiveNums.map((v, i) => {
                  const isRepeat = sortedLiveNums.filter((x) => x === v).length > 1;
                  return (
                    <span
                      key={`${v}-${i}`}
                      className="rounded border px-2 py-1 font-semibold"
                      style={{
                        backgroundColor: isRepeat ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                        borderColor: isRepeat ? 'var(--accent-primary)' : 'var(--border-hairline)',
                      }}
                    >
                      {v}
                    </span>
                  );
                })}
              </div>
              {sortedLiveNums.length > 0 && (
                <div style={{ color: 'var(--text-secondary)' }}>
                  Median = <strong>{rawSummary(sortedLiveNums, 'halves-exclusive', 'population')?.median.value}</strong> · Blue chips show repeated observations.
                </div>
              )}
            </div>
          </div>
        )}

        {step.widgetId === 'tally-grouper' && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" disabled={tallyCount >= TALLY_RAW.length} onClick={() => setTallyCount((c) => Math.min(TALLY_RAW.length, c + 1))}>
                Drop Next Value ({tallyCount}/{TALLY_RAW.length})
              </Button>
              <Button size="sm" onClick={() => setTallyCount(TALLY_RAW.length)}>Group All 20</Button>
              <Button size="sm" onClick={() => setTallyCount(1)}>Reset</Button>
            </div>
            <div className="rounded-lg border p-2.5 font-mono-data" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
              Active value: <strong>{TALLY_RAW[tallyCount - 1]}</strong> (under lower-inclusive [a, b))
            </div>
            <table className="w-full text-xs border rounded-lg overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  <th className="p-2 text-left">Class Interval</th>
                  <th className="p-2 text-left">Tally</th>
                  <th className="p-2 text-right">Frequency (f)</th>
                </tr>
              </thead>
              <tbody>
                {TALLY_BINS.map((b, i) => {
                  const f = tallyMap[i];
                  const fives = Math.floor(f / 5);
                  const rem = f % 5;
                  const tallyStr = `${'||||/ '.repeat(fives)}${'|'.repeat(rem)}`.trim() || '—';
                  return (
                    <tr key={b.label} className="border-t font-mono-data" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="p-2 font-semibold">{b.label}</td>
                      <td className="p-2 tracking-widest">{tallyStr}</td>
                      <td className="p-2 text-right font-bold">{f}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {step.widgetId === 'graph-switcher' && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {GRAPH_REGISTRY.map((g) => (
                <Button
                  key={g.id}
                  size="sm"
                  variant={selectedGraphId === g.id ? 'primary' : 'secondary'}
                  onClick={() => setSelectedGraphId(g.id)}
                >
                  {g.label}
                </Button>
              ))}
            </div>
            {(() => {
              const g = GRAPH_REGISTRY.find((x) => x.id === selectedGraphId) ?? GRAPH_REGISTRY[0];
              return (
                <div className="rounded-lg border p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
                  <div className="font-display font-bold text-sm">{g.label}</div>
                  <p><strong>Purpose:</strong> {g.purpose}</p>
                  <p><strong>Data required:</strong> {g.dataRequired}</p>
                  <p><strong>When to use:</strong> {g.whenToUse}</p>
                  <p><strong>Real-life Nigerian context:</strong> {g.realLifeUse}</p>
                  <p style={{ color: 'var(--status-warning)' }}><strong>Common mistake:</strong> {g.commonMistakes}</p>
                  <Link to="/explore/graph-lab" className="inline-block pt-1">
                    <Button size="sm" variant="primary">Open in Graph Construction Lab</Button>
                  </Link>
                </div>
              );
            })()}
          </div>
        )}

        {step.widgetId === 'guided-tool-task' && (
          <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
            <div className="flex items-center gap-2 text-xs font-bold uppercase" style={{ color: 'var(--accent-primary)' }}>
              <Sparkles className="w-4 h-4" />
              <span>Do This Now</span>
            </div>
            <p className="text-sm">{step.taskPrompt}</p>
            <Button variant="primary" size="sm" onClick={() => handleLoadAndGo(step.datasetId, step.toolRoute)}>
              <span>Load Prepared Dataset &amp; Open Tool</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {step.widgetId === 'comparison-claims' && (
          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-sm">Select all evidence-backed claims comparing Fixture R1 (Med 23.5, IQR 12) vs C1 (Med 25.5, IQR 5):</div>
            {[
              { txt: 'C1 has a higher typical score because its median (25.5) exceeds R1 (23.5).', ok: true },
              { txt: 'C1 is more consistent because both its IQR (5 vs 12) and SD (3.04 vs 8.42) are smaller.', ok: true },
              { txt: 'R1 is more consistent because its minimum value (12) is lower than C1 (20).', ok: false },
              { txt: 'The difference between medians is 25.5 − 23.5 = 2 units.', ok: true },
            ].map((c, idx) => {
              const checked = selectedClaimIdxs.includes(idx);
              return (
                <label
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer"
                  style={{
                    borderColor: checked ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: checked ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedClaimIdxs((prev) =>
                        e.target.checked ? [...prev, idx] : prev.filter((x) => x !== idx),
                      )
                    }
                  />
                  <span>{c.txt} {checked && (c.ok ? '— Supported' : '— Check spread vs minimum')}</span>
                </label>
              );
            })}
          </div>
        )}

        {/* Scenario Check */}
        {step.type === 'check' && step.check && (
          <div className="space-y-3 text-sm">
            <div className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Context: {step.check.context}
            </div>
            <p className="font-medium">{step.check.prompt}</p>
            <div className="space-y-2">
              {step.check.options.map((opt, idx) => {
                const chosen = selectedOption === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedOption(idx);
                      setCheckedQ(false);
                    }}
                    className="w-full text-left rounded-lg border p-3 text-xs font-medium cursor-pointer"
                    style={{
                      borderColor: chosen ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      backgroundColor: chosen ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                    }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={selectedOption === null}
              onClick={() => setCheckedQ(true)}
            >
              Check Answer
            </Button>

            {checkedQ && selectedOption !== null && showAnswers && (
              <div
                className="rounded-lg border p-3 text-xs space-y-1.5"
                style={{
                  backgroundColor:
                    selectedOption === step.check.correctIndex ? 'var(--status-success-bg)' : 'var(--status-warning-bg)',
                  borderColor:
                    selectedOption === step.check.correctIndex ? 'var(--status-success)' : 'var(--status-warning)',
                  color:
                    selectedOption === step.check.correctIndex ? 'var(--status-success)' : 'var(--status-warning)',
                }}
              >
                <div className="font-bold">
                  {selectedOption === step.check.correctIndex ? step.check.whyGood : 'Not quite — check these steps next:'}
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {step.check.checkNext.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Nav */}
      <div className="flex items-center justify-between">
        <Button size="sm" disabled={stepIdx <= 0} onClick={() => handleStep(stepIdx - 1)}>
          <ChevronLeft className="w-4 h-4" />
          <span>Previous Step</span>
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            if (stepIdx < lesson.steps.length - 1) {
              handleStep(stepIdx + 1);
            } else {
              markLessonCompleted(lesson.id);
              const nextLesson = lessons[lessons.findIndex((l) => l.id === lesson.id) + 1];
              if (nextLesson) {
                setSelectedLessonId(nextLesson.id);
                setStepIdx(0);
              }
            }
          }}
        >
          <span>{stepIdx < lesson.steps.length - 1 ? 'Next Step' : 'Complete Lesson'}</span>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// Keep buildFrequencyTable imported if needed by strict checks
export { buildFrequencyTable };
