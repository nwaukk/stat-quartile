import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Pause, Play, RotateCcw } from 'lucide-react';
import { useSettingsStore } from '../../state/settingsStore';
import { Button } from './Primitives';

export interface StepItem {
  title: string;
  description?: string;
}

interface StepPlayerProps {
  steps: StepItem[];
  stepIndex: number;
  onStepChange: (index: number) => void;
  onProgressChange?: (progress: number) => void;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  compact?: boolean;
}

export function StepPlayer({
  steps,
  stepIndex,
  onStepChange,
  onProgressChange,
  playing: controlledPlaying,
  onPlayingChange,
  compact = false,
}: StepPlayerProps) {
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const [internalPlaying, setInternalPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [showExplanation, setShowExplanation] = useState(true);
  const [instantMode, setInstantMode] = useState(false);

  const isPlaying = controlledPlaying ?? internalPlaying;
  const setIsPlaying = (next: boolean) => {
    if (onPlayingChange) onPlayingChange(next);
    else setInternalPlaying(next);
  };

  const maxIdx = Math.max(0, steps.length - 1);

  useEffect(() => {
    if (instantMode || reduceMotion) {
      onProgressChange?.(1);
    }
  }, [instantMode, reduceMotion, onProgressChange]);

  useEffect(() => {
    if (!isPlaying || steps.length === 0) return;
    const intervalMs = Math.round(1400 / speed);
    const timer = window.setInterval(() => {
      if (stepIndex >= maxIdx) {
        setIsPlaying(false);
      } else {
        onStepChange(stepIndex + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, stepIndex, maxIdx, steps.length]);

  if (steps.length === 0) return null;

  const current = steps[Math.min(stepIndex, maxIdx)];

  return (
    <div
      className="rounded-lg border p-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            size="sm"
            variant="primary"
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            onClick={() => {
              if (instantMode) {
                setInstantMode(false);
                onStepChange(0);
              } else if (stepIndex >= maxIdx && !isPlaying) {
                onStepChange(0);
              }
              setIsPlaying(!isPlaying);
            }}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </Button>
          <Button
            size="sm"
            aria-label="Previous step"
            disabled={stepIndex <= 0}
            onClick={() => {
              setIsPlaying(false);
              onStepChange(Math.max(0, stepIndex - 1));
            }}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {!compact && <span>Prev</span>}
          </Button>
          <Button
            size="sm"
            aria-label="Next step"
            disabled={stepIndex >= maxIdx}
            onClick={() => {
              setIsPlaying(false);
              onStepChange(Math.min(maxIdx, stepIndex + 1));
            }}
          >
            {!compact && <span>Next</span>}
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            aria-label="Restart steps"
            onClick={() => {
              setIsPlaying(false);
              setInstantMode(false);
              onStepChange(0);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span>Speed</span>
            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value) as 0.5 | 1 | 2)}
              className="rounded border px-1.5 py-1 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
            </select>
          </label>

          <Button
            size="sm"
            variant={instantMode ? 'primary' : 'secondary'}
            onClick={() => {
              const next = !instantMode;
              setInstantMode(next);
              setIsPlaying(false);
              if (next) onStepChange(maxIdx);
            }}
          >
            {instantMode ? 'Animated off (Final)' : 'Show Final'}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            aria-label={showExplanation ? 'Hide step explanation' : 'Show step explanation'}
            onClick={() => setShowExplanation((s) => !s)}
          >
            {showExplanation ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div
          className="h-1.5 flex-1 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface-muted)' }}
        >
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${((stepIndex + 1) / steps.length) * 100}%`,
              backgroundColor: 'var(--accent-primary)',
            }}
          />
        </div>
        <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
          Step {stepIndex + 1} / {steps.length}
        </span>
      </div>

      {showExplanation && current && (
        <div className="mt-2 text-sm">
          <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {current.title}
          </div>
          {current.description && (
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {current.description}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
