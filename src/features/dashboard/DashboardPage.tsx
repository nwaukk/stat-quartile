import { ArrowRight, Bookmark, Clock, Database, Layers, PlayCircle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getModuleById } from '../../app/modules';
import { ALL_LESSONS } from '../../content/lessons';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useProgressStore } from '../../state/progressStore';

export function DashboardPage() {
  const { datasets, activeId } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { bookmarks, recents, completedLessons, lastLessonId } = useProgressStore();

  const lastLesson = lastLessonId ? ALL_LESSONS.find((l) => l.id === lastLessonId) : ALL_LESSONS[0];
  const lastLessonRoute =
    lastLesson?.level === 1
      ? '/learn/intro-statistics'
      : lastLesson?.level === 2
        ? '/learn/level-2-lessons'
        : '/learn/level-3-lessons';

  const levelSummaries = [
    {
      level: 1,
      badge: 'Level 1 · Foundation',
      title: 'Data, Frequency & Graph Types',
      route: '/learn/intro-statistics',
      total: ALL_LESSONS.filter((l) => l.level === 1).length,
      done: ALL_LESSONS.filter((l) => l.level === 1 && completedLessons.includes(l.id)).length,
      summary: 'Types of data, sorting raw lists, tally grouping and matching datasets to graphs.',
    },
    {
      level: 2,
      badge: 'Level 2 · Standard',
      title: 'Scales, Ogives, Quartiles & Averages',
      route: '/learn/level-2-lessons',
      total: ALL_LESSONS.filter((l) => l.level === 2).length,
      done: ALL_LESSONS.filter((l) => l.level === 2 && completedLessons.includes(l.id)).length,
      summary: 'Graph paper scaling, less-than & more-than ogives, IQR and grouped formulas.',
    },
    {
      level: 3,
      badge: 'Level 3 · WAEC & Challenge',
      title: 'Comparing Distributions & Error Audits',
      route: '/learn/level-3-lessons',
      total: ALL_LESSONS.filter((l) => l.level === 3).length,
      done: ALL_LESSONS.filter((l) => l.level === 3 && completedLessons.includes(l.id)).length,
      summary: 'Cumulative percentage curves, box plots, Bowley skewness and WAEC interpretation.',
    },
  ];

  const quickTools = [
    { id: 'graph-lab', label: 'Open Graph Lab', route: '/explore/graph-lab' },
    { id: 'reading-ogives', label: 'Read Ogives & Quartiles', route: '/explore/reading-ogives' },
    { id: 'grouped-calculator', label: 'Grouped Calculator', route: '/calculate/grouped-calculator' },
    { id: 'practice-questions', label: 'Practise Questions', route: '/practise/practice-questions' },
    { id: 'teacher-workspace', label: "Teacher's Workspace", route: '/teach/teacher-workspace' },
    { id: 'pdf-library', label: 'PDF Split Screen', route: '/teach/pdf-library' },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      {/* Compact Welcome Hero */}
      <section
        className="rounded-xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
            <Sparkles className="w-4 h-4" />
            <span>Classroom &amp; Self-Study Statistics Laboratory</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold">
            Explore, construct and verify every statistical calculation step by step.
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Designed for JSS1–SS3 learners and teachers across WAEC, NECO, BECE and IGCSE statistics.
            Everything runs offline in your browser with full dataset privacy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link to={lastLessonRoute}>
            <Button variant="primary">
              <PlayCircle className="w-4 h-4" />
              <span>{lastLessonId ? 'Continue Last Lesson' : 'Start Level 1'}</span>
            </Button>
          </Link>
          <Link to="/learning-path">
            <Button>
              <span>Learning Path</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Active Dataset Banner */}
      {active && (
        <section
          className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          style={{
            backgroundColor: 'var(--status-info-bg)',
            borderColor: 'var(--accent-primary)',
          }}
        >
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-primary)' }}>
                Active Dataset · {active.kind}
              </div>
              <div className="font-semibold text-sm">{active.name}</div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {active.description}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/explore/graph-lab">
              <Button size="sm" variant="primary">Visualise</Button>
            </Link>
            <Link to="/library/datasets">
              <Button size="sm">Switch Dataset</Button>
            </Link>
          </div>
        </section>
      )}

      {/* Three Learning Levels */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Curriculum Programme Overview</span>
          </h2>
          <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
            {completedLessons.length} / {ALL_LESSONS.length} lessons completed
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {levelSummaries.map((lvl) => {
            const pct = lvl.total > 0 ? Math.round((lvl.done / lvl.total) * 100) : 0;
            return (
              <Link
                key={lvl.level}
                to={lvl.route}
                className="rounded-xl border p-4 flex flex-col justify-between transition-opacity hover:opacity-95"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div>
                  <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {lvl.badge}
                  </span>
                  <h3 className="font-display font-bold text-sm mt-1">{lvl.title}</h3>
                  <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                    {lvl.summary}
                  </p>
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    <span>{lvl.done} / {lvl.total} done</span>
                    <span className="font-mono-data">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                    <div
                      className="h-full"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent-secondary)' }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bookmarks, Recently Opened & Quick Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section
          className="rounded-xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display text-sm font-bold flex items-center gap-1.5">
            <Bookmark className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Bookmarked Modules</span>
          </h2>
          {bookmarks.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tap the bookmark button in any module header to save shortcuts here.
            </p>
          ) : (
            <div className="space-y-1.5">
              {bookmarks.map((id) => {
                const mod = getModuleById(id);
                if (!mod) return null;
                return (
                  <Link
                    key={id}
                    to={mod.route}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}
                  >
                    <span>{mod.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="rounded-xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display text-sm font-bold flex items-center gap-1.5">
            <Clock className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Recently Opened</span>
          </h2>
          <div className="space-y-1.5">
            {recents.slice(0, 5).map((id) => {
              const mod = getModuleById(id);
              if (!mod) return null;
              return (
                <Link
                  key={id}
                  to={mod.route}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span>{mod.title}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{mod.group}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section
          className="rounded-xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display text-sm font-bold">Quick Tool Links</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
            {quickTools.map((qt) => (
              <Link
                key={qt.id}
                to={qt.route}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium hover:opacity-90"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}
              >
                <span>{qt.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
