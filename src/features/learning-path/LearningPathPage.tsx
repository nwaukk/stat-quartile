import { ArrowRight, CheckCircle2, Circle, PlayCircle, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_LESSONS } from '../../content/lessons';
import { Button } from '../../components/ui/Primitives';
import { useProgressStore } from '../../state/progressStore';
import { useUiStore } from '../../state/uiStore';

export function LearningPathPage() {
  const { completedLessons, lessonStepById, lastLessonId, resetAllProgress } = useProgressStore();
  const { openConfirm, pushToast } = useUiStore();

  const groups = [
    {
      level: 1 as const,
      title: 'Level 1: Foundation (JSS1–JSS3)',
      route: '/learn/intro-statistics',
      lessonRouteMap: {
        'l1-intro': '/learn/intro-statistics',
        'l1-raw-data': '/learn/data-and-frequency',
        'l1-frequency': '/learn/data-and-frequency',
        'l1-graphs': '/learn/understanding-graphs',
      } as Record<string, string>,
    },
    {
      level: 2 as const,
      title: 'Level 2: Standard (SS1–SS2)',
      route: '/learn/level-2-lessons',
      lessonRouteMap: {} as Record<string, string>,
    },
    {
      level: 3 as const,
      title: 'Level 3: WAEC, NECO & Challenge (SS2–SS3)',
      route: '/learn/level-3-lessons',
      lessonRouteMap: {} as Record<string, string>,
    },
  ];

  const resumeLesson = lastLessonId ? ALL_LESSONS.find((l) => l.id === lastLessonId) : ALL_LESSONS[0];
  const resumeRoute =
    resumeLesson?.level === 1
      ? '/learn/intro-statistics'
      : resumeLesson?.level === 2
        ? '/learn/level-2-lessons'
        : '/learn/level-3-lessons';

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold">Learning Path</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Follow all 25 interactive lessons in sequence or jump straight to any topic.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to={resumeRoute}>
            <Button variant="primary">
              <PlayCircle className="w-4 h-4" />
              <span>{lastLessonId ? `Continue: ${resumeLesson?.title}` : 'Start Level 1'}</span>
            </Button>
          </Link>
          <Button
            onClick={() =>
              openConfirm(
                'Reset learning progress?',
                'This clears lesson completion badges and saved step positions on this device.',
                () => {
                  resetAllProgress();
                  pushToast('Learning progress reset.', 'info');
                },
                'Reset Progress',
              )
            }
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Progress</span>
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {groups.map((grp) => {
          const items = ALL_LESSONS.filter((l) => l.level === grp.level);
          const doneCount = items.filter((l) => completedLessons.includes(l.id)).length;
          const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

          return (
            <section
              key={grp.level}
              className="rounded-xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold">{grp.title}</h2>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {doneCount} of {items.length} lessons completed ({pct}%)
                  </span>
                </div>
                <Link to={grp.route}>
                  <Button size="sm">
                    <span>Open Level {grp.level}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>

              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                <div
                  className="h-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: 'var(--accent-secondary)' }}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {items.map((lesson) => {
                  const isDone = completedLessons.includes(lesson.id);
                  const stepIdx = lessonStepById[lesson.id];
                  const targetRoute = grp.lessonRouteMap[lesson.id] ?? `${grp.route}?lesson=${lesson.id}`;
                  return (
                    <Link
                      key={lesson.id}
                      to={targetRoute}
                      className="rounded-lg border p-3 flex items-start justify-between gap-2 hover:opacity-90"
                      style={{
                        borderColor: isDone ? 'var(--accent-secondary)' : 'var(--border-subtle)',
                        backgroundColor: isDone ? 'var(--status-success-bg)' : 'var(--bg-surface-muted)',
                      }}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--status-success)' }} />
                        ) : (
                          <Circle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{lesson.title}</div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {lesson.tierLabel} · ~{lesson.estimatedMinutes} min
                            {stepIdx !== undefined && !isDone ? ` · Step ${stepIdx + 1}/${lesson.steps.length}` : ''}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
