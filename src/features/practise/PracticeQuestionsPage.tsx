import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  PRESET_QUESTIONS,
  generateQuestionByTopic,
  markQuestionPart,
  type PracticeQuestion,
} from '../../content/questions';
import { FormulaSteps } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useProgressStore } from '../../state/progressStore';
import { useSettingsStore } from '../../state/settingsStore';

export function PracticeQuestionsPage() {
  const navigate = useNavigate();
  const { loadFixtureIntoStore, setActiveDataset } = useDatasetStore();
  const { questionAttempts, recordQuestionAttempt } = useProgressStore();
  const { showAnswers } = useSettingsStore();

  const [mode, setMode] = useState<'unsolved' | 'solved'>('unsolved');
  const [selectedQId, setSelectedQId] = useState<string>(PRESET_QUESTIONS[0].id);
  const [generatedList, setGeneratedList] = useState<PracticeQuestion[]>([]);
  const [seedInput, setSeedInput] = useState(101);
  const [answersByPart, setAnswersByPart] = useState<
    Record<string, { selectedIndices?: number[]; numericText?: string; selfScore?: number }>
  >({});
  const [hintsShown, setHintsShown] = useState<Record<string, number>>({});
  const [markedParts, setMarkedParts] = useState<
    Record<string, { earnedMarks: number; correct: boolean; blank: boolean; feedback: string }>
  >({});

  const allQuestions = useMemo(() => [...PRESET_QUESTIONS, ...generatedList], [generatedList]);
  const question = allQuestions.find((q) => q.id === selectedQId) ?? allQuestions[0];

  const handleGenerateQuestion = (topicIdx: number) => {
    const q = generateQuestionByTopic(topicIdx, seedInput);
    setGeneratedList((prev) => [q, ...prev]);
    setSelectedQId(q.id);
    setSeedInput((s) => s + 1);
  };

  const handleCheckPart = (partId: string) => {
    const part = question.parts.find((p) => p.id === partId);
    if (!part) return;
    const resp = answersByPart[partId] ?? {};
    const res = markQuestionPart(part, resp);
    setMarkedParts((prev) => ({ ...prev, [partId]: res }));

    if (!res.blank) {
      recordQuestionAttempt({
        questionId: `${question.id}:${part.id}`,
        topic: question.topic,
        tier: question.tier,
        earnedMarks: res.earnedMarks,
        totalMarks: part.marks,
        hintsUsed: hintsShown[partId] ?? 0,
        attemptedAt: new Date().toISOString(),
      });
    }
  };

  // Revision recommendation after >= 3 attempts
  const weakestTopics = useMemo(() => {
    if (questionAttempts.length < 3) return [];
    const byTopic = new Map<string, { earned: number; total: number }>();
    for (const att of questionAttempts) {
      const cur = byTopic.get(att.topic) ?? { earned: 0, total: 0 };
      cur.earned += att.earnedMarks;
      cur.total += att.totalMarks;
      byTopic.set(att.topic, cur);
    }
    return [...byTopic.entries()]
      .map(([topic, s]) => ({ topic, rate: s.total > 0 ? s.earned / s.total : 1 }))
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 3);
  }, [questionAttempts]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Practice Question Bank</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Practise multi-part Nigerian context problems with progressive hints, tolerance checking and misconception feedback.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={mode === 'unsolved' ? 'primary' : 'secondary'}
            onClick={() => setMode('unsolved')}
          >
            Unsolved Mode (Practise)
          </Button>
          <Button
            size="sm"
            variant={mode === 'solved' ? 'primary' : 'secondary'}
            onClick={() => setMode('solved')}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Solved Mode (Worked)</span>
          </Button>
        </div>
      </div>

      {/* Revision Panel */}
      {weakestTopics.length > 0 && (
        <div
          className="rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}
        >
          <div>
            <strong>Revision Focus (lowest recent accuracy):</strong>{' '}
            {weakestTopics.map((w) => `${w.topic} (${Math.round(w.rate * 100)}%)`).join(' · ')}
          </div>
          <Button
            size="sm"
            onClick={() => {
              setAnswersByPart({});
              setMarkedParts({});
              setHintsShown({});
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Question Inputs</span>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Question List & Generator */}
        <div className="lg:col-span-4 space-y-3 text-xs">
          <div className="rounded-xl border p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Seeded Nigerian Scenario Generator</span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="number"
                value={seedInput}
                onChange={(e) => setSeedInput(Number(e.target.value) || 1)}
                className="w-24 rounded border px-2 py-1 font-mono-data"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
              <Button size="sm" variant="primary" onClick={() => handleGenerateQuestion(seedInput % 10)}>
                Generate Fresh Question
              </Button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {allQuestions.map((q) => {
              const active = q.id === question.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQId(q.id)}
                  className="w-full text-left rounded-lg border p-2.5 cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: active ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                  }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {q.tier} · {q.context}
                  </div>
                  <div className="font-bold mt-0.5">{q.title}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {q.topic} ({q.parts.reduce((s, p) => s + p.marks, 0)} marks)
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Question */}
        <div className="lg:col-span-8 space-y-4">
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  {question.tier} · {question.topic}
                </span>
                <h2 className="font-display text-lg font-bold">{question.title}</h2>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  loadFixtureIntoStore(question.dataset);
                  if (question.secondaryDataset) loadFixtureIntoStore(question.secondaryDataset);
                  setActiveDataset(question.dataset.id);
                  navigate(question.suggestedToolRoute);
                }}
              >
                <span>Open Dataset in Tool</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {question.scenario}
            </p>
          </div>

          <div className="space-y-3">
            {question.parts.map((part, pIdx) => {
              const resp = answersByPart[part.id] ?? {};
              const marked = markedParts[part.id];
              const hCount = hintsShown[part.id] ?? 0;

              return (
                <div
                  key={part.id}
                  className="rounded-xl border p-4 space-y-3 text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm">
                      ({String.fromCharCode(97 + pIdx)}) {part.prompt}
                    </div>
                    <span className="font-mono-data shrink-0 px-2 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      {part.marks} marks
                      {part.marks >= 2
                        ? ` (M${part.methodMarks ?? 1} A${part.answerMarks ?? part.marks - 1})`
                        : ` (A${part.marks})`}
                    </span>
                  </div>

                  {mode === 'unsolved' && (
                    <>
                      {(part.kind === 'mcq' || part.kind === 'multi-select') && part.options && (
                        <div className="space-y-1.5">
                          {part.options.map((opt, oi) => {
                            const sel = resp.selectedIndices ?? [];
                            const isSel = sel.includes(oi);
                            return (
                              <button
                                key={oi}
                                type="button"
                                onClick={() =>
                                  setAnswersByPart((prev) => ({
                                    ...prev,
                                    [part.id]: {
                                      ...resp,
                                      selectedIndices:
                                        part.kind === 'mcq'
                                          ? [oi]
                                          : isSel
                                            ? sel.filter((x) => x !== oi)
                                            : [...sel, oi],
                                    },
                                  }))
                                }
                                className="w-full text-left rounded-lg border p-2.5 cursor-pointer"
                                style={{
                                  borderColor: isSel ? 'var(--accent-primary)' : 'var(--border-subtle)',
                                  backgroundColor: isSel ? 'var(--status-info-bg)' : 'var(--bg-surface-muted)',
                                }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {(part.kind === 'numeric' || part.kind === 'graph-reading') && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            value={resp.numericText ?? ''}
                            onChange={(e) =>
                              setAnswersByPart((prev) => ({
                                ...prev,
                                [part.id]: { ...resp, numericText: e.target.value },
                              }))
                            }
                            placeholder={
                              part.kind === 'graph-reading'
                                ? `Enter reading (±${part.minorDivision ?? 0.5} tolerance)…`
                                : 'Enter number…'
                            }
                            className="w-56 rounded border px-2.5 py-1.5 font-mono-data"
                            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                          />
                        </div>
                      )}

                      {part.kind === 'written' && (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            placeholder="Write your statistical interpretation before revealing the marking guide…"
                            className="w-full rounded border p-2"
                            style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                          />
                          <div className="flex items-center gap-2">
                            <span>Self-score after checking guide:</span>
                            <select
                              value={resp.selfScore ?? 0}
                              onChange={(e) =>
                                setAnswersByPart((prev) => ({
                                  ...prev,
                                  [part.id]: { ...resp, selfScore: Number(e.target.value) },
                                }))
                              }
                              className="rounded border px-2 py-1"
                              style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
                            >
                              {Array.from({ length: part.marks + 1 }, (_, i) => (
                                <option key={i} value={i}>{i} / {part.marks}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="primary" onClick={() => handleCheckPart(part.id)}>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Check Answer</span>
                        </Button>
                        {hCount < part.hints.length && (
                          <Button
                            size="sm"
                            onClick={() => setHintsShown((p) => ({ ...p, [part.id]: hCount + 1 }))}
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>Hint {hCount + 1} / {part.hints.length}</span>
                          </Button>
                        )}
                      </div>

                      {hCount > 0 && (
                        <div className="rounded border p-2.5 space-y-1" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
                          {part.hints.slice(0, hCount).map((h, hi) => (
                            <div key={hi}>
                              <strong>Hint {hi + 1}:</strong> {h}
                            </div>
                          ))}
                        </div>
                      )}

                      {marked && (
                        <div
                          className="rounded border p-2.5"
                          style={{
                            backgroundColor: marked.correct ? 'var(--status-success-bg)' : 'var(--status-warning-bg)',
                            borderColor: marked.correct ? 'var(--status-success)' : 'var(--status-warning)',
                            color: marked.correct ? 'var(--status-success)' : 'var(--status-warning)',
                          }}
                        >
                          <strong>{marked.earnedMarks}/{part.marks} marks:</strong> {marked.feedback}
                        </div>
                      )}
                    </>
                  )}

                  {/* Solved Mode or post-check worked solution */}
                  {(mode === 'solved' || marked) && (
                    <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      {!showAnswers ? (
                        <p style={{ color: 'var(--status-warning)' }}>Worked solution hidden by Teacher setting.</p>
                      ) : (
                        <>
                          {part.expectedNumeric !== undefined && (
                            <div className="font-mono-data font-bold" style={{ color: 'var(--accent-primary)' }}>
                              Expected value: {part.expectedNumeric.toFixed(2)}
                            </div>
                          )}
                          {part.modelAnswer && (
                            <div>
                              <strong>Model Answer:</strong> {part.modelAnswer}
                              {part.markingPoints && (
                                <ul className="list-disc pl-4 mt-1" style={{ color: 'var(--text-secondary)' }}>
                                  {part.markingPoints.map((mp, i) => (
                                    <li key={i}>{mp}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                          {part.trace && <FormulaSteps title="Worked Trace" traced={part.trace} />}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
