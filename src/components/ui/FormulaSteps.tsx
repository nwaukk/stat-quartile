import { useEffect, useMemo, useState } from 'react';
import katex from 'katex';
import type { CalcStep, Traced } from '../../engine/types';
import { useSettingsStore } from '../../state/settingsStore';
import { Button } from './Primitives';
import { StepPlayer } from './StepPlayer';

export function KaTeXFormula({ tex, block = false }: { tex: string; block?: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, block]);

  return (
    <span
      className={block ? 'block overflow-x-auto py-1' : 'inline-block'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface FormulaStepsProps<T> {
  title: string;
  traced: Traced<T>;
  onActiveStepChange?: (step: CalcStep | null) => void;
}

export function FormulaSteps<T>({ title, traced, onActiveStepChange }: FormulaStepsProps<T>) {
  const showAnswersGlobal = useSettingsStore((s) => s.showAnswers);
  const [stepIndex, setStepIndex] = useState(Math.max(0, traced.steps.length - 1));
  const [showFormula, setShowFormula] = useState(true);
  const [showAnswerLocal, setShowAnswerLocal] = useState(true);

  const revealAnswer = showAnswersGlobal && showAnswerLocal;

  useEffect(() => {
    setStepIndex(Math.max(0, traced.steps.length - 1));
  }, [traced.steps.length, title]);

  useEffect(() => {
    if (!onActiveStepChange) return;
    onActiveStepChange(traced.steps[stepIndex] ?? null);
  }, [stepIndex, traced.steps, onActiveStepChange]);

  const playerSteps = traced.steps.map((s) => ({
    title: s.label,
    description: s.note,
  }));

  if (!showAnswersGlobal) {
    return (
      <div
        className="rounded-lg border p-4 text-sm"
        style={{
          backgroundColor: 'var(--status-warning-bg)',
          borderColor: 'var(--status-warning)',
          color: 'var(--status-warning)',
        }}
      >
        <p className="font-semibold">{title} — Working &amp; answer hidden by Teacher setting</p>
        <p className="mt-1 text-xs">
          Turn on Show Answers in Teacher&apos;s Workspace to reveal worked steps and answers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {traced.exactness === 'exact' ? 'Exact raw-data calculation' : 'Estimated from grouped data'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="sm" onClick={() => setShowFormula((v) => !v)}>
            {showFormula ? 'Hide formula' : 'Show formula'}
          </Button>
          <Button size="sm" onClick={() => setShowAnswerLocal((v) => !v)}>
            {showAnswerLocal ? 'Hide answer' : 'Show answer'}
          </Button>
        </div>
      </div>

      {traced.steps.length > 1 && (
        <StepPlayer
          steps={playerSteps}
          stepIndex={stepIndex}
          onStepChange={setStepIndex}
          compact
        />
      )}

      <div className="space-y-2">
        {traced.steps.slice(0, stepIndex + 1).map((step, idx) => {
          const isCurrent = idx === stepIndex;
          return (
            <div
              key={`${step.label}-${idx}`}
              className="rounded-md border p-3 text-sm"
              style={{
                backgroundColor: isCurrent ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Step {idx + 1}: {step.label}
              </div>

              {showFormula && (
                <div className="mt-1.5">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Formula
                  </div>
                  <KaTeXFormula tex={step.formula} block />
                </div>
              )}

              {step.note && (
                <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Symbols / note: {step.note}
                </p>
              )}

              {step.substituted && (
                <div className="mt-1.5">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Substitution
                  </div>
                  <div className="overflow-x-auto text-sm">
                    {step.substituted.includes('\\') || step.substituted.includes('^') ? (
                      <KaTeXFormula tex={step.substituted} block />
                    ) : (
                      <span className="font-mono-data text-xs">{step.substituted}</span>
                    )}
                  </div>
                </div>
              )}

              {revealAnswer && step.value !== undefined && (
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Result:
                  </span>
                  <span className="font-mono-data font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {String(step.value)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
