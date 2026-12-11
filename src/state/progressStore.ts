import { create } from 'zustand';
import { loadVersioned, saveVersioned } from '../storage/localStorage';

export interface QuestionAttempt {
  questionId: string;
  topic: string;
  tier: string;
  earnedMarks: number;
  totalMarks: number;
  hintsUsed: number;
  attemptedAt: string;
}

export interface PersistedProgress {
  bookmarks: string[];
  recents: string[];
  completedLessons: string[];
  lessonStepById: Record<string, number>;
  lastLessonId: string | null;
  questionAttempts: QuestionAttempt[];
  constructionCompleted: Record<string, { score: number; total: number }>;
  mistakeCompleted: string[];
}

export interface ProgressState extends PersistedProgress {
  toggleBookmark: (moduleId: string) => void;
  recordVisit: (moduleId: string) => void;
  setLessonStep: (lessonId: string, stepIndex: number) => void;
  markLessonCompleted: (lessonId: string) => void;
  recordQuestionAttempt: (attempt: QuestionAttempt) => void;
  recordConstructionScore: (challengeId: string, score: number, total: number) => void;
  markMistakeSolved: (exerciseId: string) => void;
  resetAllProgress: () => void;
  replaceProgress: (data: Partial<PersistedProgress>) => void;
}

const PROGRESS_KEY = 'svl_progress';

const DEFAULT_PROGRESS: PersistedProgress = {
  bookmarks: ['graph-lab', 'reading-ogives', 'raw-calculator'],
  recents: ['dashboard'],
  completedLessons: [],
  lessonStepById: {},
  lastLessonId: null,
  questionAttempts: [],
  constructionCompleted: {},
  mistakeCompleted: [],
};

function persist(s: ProgressState): void {
  saveVersioned<PersistedProgress>(PROGRESS_KEY, {
    bookmarks: s.bookmarks,
    recents: s.recents,
    completedLessons: s.completedLessons,
    lessonStepById: s.lessonStepById,
    lastLessonId: s.lastLessonId,
    questionAttempts: s.questionAttempts,
    constructionCompleted: s.constructionCompleted,
    mistakeCompleted: s.mistakeCompleted,
  });
}

const initial = loadVersioned<PersistedProgress>(PROGRESS_KEY, DEFAULT_PROGRESS);

export const useProgressStore = create<ProgressState>((set, get) => ({
  ...DEFAULT_PROGRESS,
  ...initial,

  toggleBookmark: (moduleId) => {
    const cur = get().bookmarks;
    const bookmarks = cur.includes(moduleId) ? cur.filter((x) => x !== moduleId) : [...cur, moduleId];
    set({ bookmarks });
    persist(get());
  },

  recordVisit: (moduleId) => {
    const cur = get().recents.filter((x) => x !== moduleId);
    const recents = [moduleId, ...cur].slice(0, 8);
    set({ recents });
    persist(get());
  },

  setLessonStep: (lessonId, stepIndex) => {
    set((s) => ({
      lessonStepById: { ...s.lessonStepById, [lessonId]: stepIndex },
      lastLessonId: lessonId,
    }));
    persist(get());
  },

  markLessonCompleted: (lessonId) => {
    const cur = get().completedLessons;
    if (!cur.includes(lessonId)) {
      set({ completedLessons: [...cur, lessonId], lastLessonId: lessonId });
      persist(get());
    }
  },

  recordQuestionAttempt: (attempt) => {
    set((s) => ({ questionAttempts: [attempt, ...s.questionAttempts].slice(0, 200) }));
    persist(get());
  },

  recordConstructionScore: (challengeId, score, total) => {
    set((s) => ({
      constructionCompleted: { ...s.constructionCompleted, [challengeId]: { score, total } },
    }));
    persist(get());
  },

  markMistakeSolved: (exerciseId) => {
    const cur = get().mistakeCompleted;
    if (!cur.includes(exerciseId)) {
      set({ mistakeCompleted: [...cur, exerciseId] });
      persist(get());
    }
  },

  resetAllProgress: () => {
    set({ ...DEFAULT_PROGRESS });
    persist(get());
  },

  replaceProgress: (data) => {
    set((s) => ({ ...s, ...data }));
    persist(get());
  },
}));
