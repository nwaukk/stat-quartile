import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, MonitorPlay, Play, Save, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRESET_QUESTIONS, generateQuestionByTopic, type PracticeQuestion } from '../../content/questions';
import { buildGraphModel, checkGraphCompatibility } from '../../engine/graphModels';
import { groupedSummary } from '../../engine/groupedStats';
import { rawSummary } from '../../engine/rawStats';
import type { GraphTypeId } from '../../engine/types';
import { GraphCanvas } from '../../graphs/GraphCanvas';
import { GRAPH_REGISTRY } from '../../graphs/registry';
import { FormulaSteps } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';
import { useDatasetStore } from '../../state/datasetStore';
import { useGraphStore } from '../../state/graphStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useUiStore } from '../../state/uiStore';
import { dbDeleteDemonstration, dbGetAllDemonstrations, dbSaveDemonstration, type StoredDemonstration } from '../../storage/indexedDb';

export function TeacherWorkspacePage() {
  const { datasets, activeId, setActiveDataset, createDataset } = useDatasetStore();
  const active = datasets.find((d) => d.id === activeId) ?? datasets[0];
  const { activeGraphType, setActiveGraphType } = useGraphStore();
  const { showAnswers, setShowAnswers, curtainClosed, setCurtainClosed, quartileMethod, spreadMode } =
    useSettingsStore();
  const { pushToast } = useUiStore();

  const [demoName, setDemoName] = useState('');
  const [demos, setDemos] = useState<StoredDemonstration[]>([]);
  const [genTopicIdx, setGenTopicIdx] = useState(0);
  const [genSeed, setGenSeed] = useState(2026);
  const [liveQuestion, setLiveQuestion] = useState<PracticeQuestion | null>(null);

  useEffect(() => {
    void (async () => {
      setDemos(await dbGetAllDemonstrations());
    })();
  }, []);

  const compat = active ? checkGraphCompatibility(activeGraphType, active) : { compatible: false };
  const effectiveType: GraphTypeId = compat.compatible ? activeGraphType : (compat.recommended ?? 'histogram');
  const model = useMemo(
    () => (active ? buildGraphModel(effectiveType, active, { quartileMethod }) : null),
    [active, effectiveType, quartileMethod],
  );

  const formulaTrace = useMemo(() => {
    if (!active) return null;
    if (active.kind === 'grouped') return groupedSummary(active.classes ?? [], spreadMode)?.median ?? null;
    if (active.kind === 'raw') return rawSummary(active.values ?? [], quartileMethod, spreadMode)?.median ?? null;
    return null;
  }, [active, quartileMethod, spreadMode]);

  const handleSaveDemo = async () => {
    if (!active) return;
    const item: StoredDemonstration = {
      id: `demo-${Date.now()}`,
      name: demoName.trim() || `${active.name} (${effectiveType})`,
      datasetId: active.id,
      graphType: effectiveType,
      overlays: { curtainClosed, showAnswers },
      stepIndex: 0,
      createdAt: new Date().toISOString(),
    };
    await dbSaveDemonstration(item);
    setDemos(await dbGetAllDemonstrations());
    setDemoName('');
    pushToast(`Saved demonstration "${item.name}".`, 'success');
  };

  const handleLoadDemo = (demo: StoredDemonstration) => {
    setActiveDataset(demo.datasetId);
    setActiveGraphType(demo.graphType as GraphTypeId);
    if (typeof demo.overlays.showAnswers === 'boolean') setShowAnswers(demo.overlays.showAnswers);
    if (typeof demo.overlays.curtainClosed === 'boolean') setCurtainClosed(demo.overlays.curtainClosed);
    pushToast(`Loaded demonstration "${demo.name}".`, 'info');
  };

  const handleDeleteDemo = async (id: string) => {
    await dbDeleteDemonstration(id);
    setDemos(await dbGetAllDemonstrations());
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Teacher&apos;s Workspace</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Prepare live classroom demonstrations, mask answers during questioning, hide graphs behind a curtain and generate practice sets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={showAnswers ? 'secondary' : 'primary'}
            onClick={() => setShowAnswers(!showAnswers)}
          >
            {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAnswers ? 'Hide Answers Globally' : 'Show Answers Globally'}</span>
          </Button>
          <Button
            size="sm"
            variant={curtainClosed ? 'primary' : 'secondary'}
            onClick={() => setCurtainClosed(!curtainClosed)}
          >
            <span>{curtainClosed ? 'Reveal Graph Curtain' : 'Close Graph Curtain'}</span>
          </Button>
          <Link to="/teach/presentation-mode">
            <Button size="sm" variant="primary">
              <MonitorPlay className="w-3.5 h-3.5" />
              <span>Presentation Mode</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Controls & Saved Demonstrations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-4 text-xs">
          <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <h2 className="font-display font-bold text-sm">Demonstration Setup</h2>
            <label className="block space-y-1">
              <span className="font-semibold">Dataset</span>
              <select
                value={active?.id ?? ''}
                onChange={(e) => setActiveDataset(e.target.value)}
                className="w-full rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.kind})</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Graph Type</span>
              <select
                value={effectiveType}
                onChange={(e) => setActiveGraphType(e.target.value as GraphTypeId)}
                className="w-full rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              >
                {GRAPH_REGISTRY.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
            </label>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
                placeholder="Demonstration label (e.g. SS2 Ogive Lesson)…"
                className="flex-1 rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
              <Button size="sm" variant="primary" onClick={() => void handleSaveDemo()}>
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <h2 className="font-display font-bold text-sm">Saved Demonstrations ({demos.length})</h2>
            {demos.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No saved demonstrations yet. Save the active dataset &amp; curtain state above.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {demos.map((d) => (
                  <div
                    key={d.id}
                    className="rounded border p-2 flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{d.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {d.graphType} · {new Date(d.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" onClick={() => handleLoadDemo(d)}>
                        <Play className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => void handleDeleteDemo(d.id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Practice Question Generator */}
          <div className="rounded-xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <h2 className="font-display font-bold text-sm">Classroom Practice Question Generator</h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={genTopicIdx}
                onChange={(e) => setGenTopicIdx(Number(e.target.value))}
                className="rounded border px-2 py-1.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              >
                {PRESET_QUESTIONS.map((q, idx) => (
                  <option key={q.id} value={idx}>{q.topic}</option>
                ))}
              </select>
              <input
                type="number"
                value={genSeed}
                onChange={(e) => setGenSeed(Number(e.target.value) || 1)}
                className="rounded border px-2 py-1.5 font-mono-data"
                style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-hairline)' }}
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const q = generateQuestionByTopic(genTopicIdx, genSeed);
                setLiveQuestion(q);
                createDataset(q.dataset);
                setGenSeed((s) => s + 1);
              }}
            >
              Generate Fresh Question &amp; Load Dataset
            </Button>
            {liveQuestion && (
              <div className="rounded border p-2.5 space-y-1" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-muted)' }}>
                <div className="font-bold">{liveQuestion.title}</div>
                <p>{liveQuestion.scenario}</p>
                <ul className="list-disc pl-4 space-y-0.5 pt-1">
                  {liveQuestion.parts.map((p) => (
                    <li key={p.id}>
                      {p.prompt} {showAnswers && p.expectedNumeric !== undefined ? `(Ans: ${p.expectedNumeric.toFixed(2)})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {model && (
            <div className="min-h-[380px]">
              <GraphCanvas model={model} layerKey={`teacher-${active?.id}-${effectiveType}`} />
            </div>
          )}
          {formulaTrace && <FormulaSteps title="Live Median Reveal" traced={formulaTrace} />}
        </div>
      </div>
    </div>
  );
}
