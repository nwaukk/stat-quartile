import { Suspense, lazy, useEffect, useMemo } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getModuleByRoute } from './app/modules';
import { AppShell } from './components/layout/AppShell';
import { RegionErrorBoundary } from './components/ui/ErrorBoundary';
import { ALL_LESSONS } from './content/lessons';
import { GroupedCalculatorPage } from './features/calculators/GroupedCalculatorPage';
import { RawCalculatorPage } from './features/calculators/RawCalculatorPage';
import { BoxPlotExplorerPage } from './features/compare/BoxPlotExplorerPage';
import { CumulativeExplorerPage } from './features/cumulative/CumulativeExplorerPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GraphLabPage } from './features/graph-lab/GraphLabPage';
import { LessonPlayerPage } from './features/learn/LessonPlayerPage';
import { LearningPathPage } from './features/learning-path/LearningPathPage';
import { DatasetsPage } from './features/library/DatasetsPage';
import { FormulaReferencePage } from './features/library/FormulaReferencePage';
import { GlossaryPage } from './features/library/GlossaryPage';
import { SavedWorkPage } from './features/library/SavedWorkPage';
import { ConstructionChallengePage } from './features/practise/ConstructionChallengePage';
import { FindTheMistakePage } from './features/practise/FindTheMistakePage';
import { ReadingOgivesPage } from './features/reading-ogives/ReadingOgivesPage';
import { ScaleLabPage } from './features/scale-lab/ScaleLabPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { PresentationModePage } from './features/teach/PresentationModePage';
import { TeacherWorkspacePage } from './features/teach/TeacherWorkspacePage';
import { WhiteboardPage } from './features/teach/WhiteboardPage';
import { useAnnotationStore } from './state/annotationStore';
import { useDatasetStore } from './state/datasetStore';
import { useProgressStore } from './state/progressStore';
import { useUiStore } from './state/uiStore';
import { testIndexedDbHealth } from './storage/indexedDb';
import { testLocalStorageHealth } from './storage/localStorage';

const PdfWorkspacePage = lazy(() =>
  import('./features/teach/PdfWorkspacePage').then((m) => ({ default: m.PdfWorkspacePage })),
);
const DistributionComparisonPage = lazy(() =>
  import('./features/compare/DistributionComparisonPage').then((m) => ({
    default: m.DistributionComparisonPage,
  })),
);
const PracticeQuestionsPage = lazy(() =>
  import('./features/practise/PracticeQuestionsPage').then((m) => ({
    default: m.PracticeQuestionsPage,
  })),
);
const DiagnosticsPage = lazy(() =>
  import('./diagnostics/DiagnosticsPage').then((m) => ({ default: m.DiagnosticsPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div
        className="rounded-md border p-4 text-sm"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        Loading workspace module…
      </div>
    </div>
  );
}

function RouteTracker() {
  const location = useLocation();
  const recordVisit = useProgressStore((s) => s.recordVisit);

  useEffect(() => {
    const mod = getModuleByRoute(location.pathname);
    if (mod) {
      recordVisit(mod.id);
    }
  }, [location.pathname, recordVisit]);

  return null;
}

function AppRoutes() {
  const level2Ids = useMemo(() => ALL_LESSONS.filter((l) => l.level === 2).map((l) => l.id), []);
  const level3Ids = useMemo(() => ALL_LESSONS.filter((l) => l.level === 3).map((l) => l.id), []);

  return (
    <RegionErrorBoundary regionName="Workspace Module">
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/learning-path" element={<LearningPathPage />} />

          {/* Learn */}
          <Route path="/learn/intro-statistics" element={<LessonPlayerPage filterIds={['l1-intro']} />} />
          <Route
            path="/learn/data-and-frequency"
            element={<LessonPlayerPage filterIds={['l1-raw-data', 'l1-frequency']} />}
          />
          <Route path="/learn/understanding-graphs" element={<LessonPlayerPage filterIds={['l1-graphs']} />} />
          <Route path="/learn/level-2-lessons" element={<LessonPlayerPage filterIds={level2Ids} />} />
          <Route path="/learn/level-3-lessons" element={<LessonPlayerPage filterIds={level3Ids} />} />

          {/* Explore */}
          <Route path="/explore/scale-lab" element={<ScaleLabPage />} />
          <Route path="/explore/graph-lab" element={<GraphLabPage />} />
          <Route
            path="/explore/cumulative-explorer"
            element={<CumulativeExplorerPage initialMode="less-than" />}
          />
          <Route path="/explore/ogive-lab" element={<CumulativeExplorerPage initialMode="combined" />} />
          <Route path="/explore/reading-ogives" element={<ReadingOgivesPage />} />

          {/* Calculate */}
          <Route path="/calculate/raw-calculator" element={<RawCalculatorPage />} />
          <Route path="/calculate/grouped-calculator" element={<GroupedCalculatorPage />} />

          {/* Compare */}
          <Route path="/compare/box-plot-explorer" element={<BoxPlotExplorerPage />} />
          <Route path="/compare/distribution-comparison" element={<DistributionComparisonPage />} />

          {/* Teach */}
          <Route path="/teach/teaching-board" element={<WhiteboardPage />} />
          <Route path="/teach/pdf-library" element={<PdfWorkspacePage />} />
          <Route path="/teach/teacher-workspace" element={<TeacherWorkspacePage />} />
          <Route path="/teach/presentation-mode" element={<PresentationModePage />} />

          {/* Practise */}
          <Route path="/practise/practice-questions" element={<PracticeQuestionsPage />} />
          <Route path="/practise/construction-challenge" element={<ConstructionChallengePage />} />
          <Route path="/practise/find-the-mistake" element={<FindTheMistakePage />} />

          {/* Library */}
          <Route path="/library/datasets" element={<DatasetsPage />} />
          <Route path="/library/formula-reference" element={<FormulaReferencePage />} />
          <Route path="/library/glossary" element={<GlossaryPage />} />
          <Route path="/library/saved-work" element={<SavedWorkPage />} />

          {/* System */}
          <Route path="/system/settings" element={<SettingsPage />} />
          <Route path="/system/diagnostics" element={<DiagnosticsPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </RegionErrorBoundary>
  );
}

export default function App() {
  const initDatasets = useDatasetStore((s) => s.initDatasets);
  const initAnnotations = useAnnotationStore((s) => s.initAnnotations);
  const setStorageWarning = useUiStore((s) => s.setStorageWarning);

  useEffect(() => {
    void initDatasets();
    void initAnnotations();

    const lsHealth = testLocalStorageHealth();
    void testIndexedDbHealth().then((idbHealth) => {
      if (!lsHealth.ok || !idbHealth.ok) {
        const parts = [!lsHealth.ok ? lsHealth.message : null, !idbHealth.ok ? idbHealth.message : null].filter(
          Boolean,
        );
        setStorageWarning(
          `${parts.join(' ')} Changes remain active for this session; export a JSON backup from Saved Work if needed.`,
        );
      } else {
        setStorageWarning(null);
      }
    });
  }, [initDatasets, initAnnotations, setStorageWarning]);

  return (
    <HashRouter>
      <RouteTracker />
      <AppShell>
        <AppRoutes />
      </AppShell>
    </HashRouter>
  );
}
