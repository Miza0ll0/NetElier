import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'netelier:progress:v1';

interface ProgressState {
  labs: Record<string, string>;
  quizBest: number;
  quizTotal: number;
  quizAttempts: number;
  subnetCorrect: number;
  subnetAnswered: number;
  subnetBestStreak: number;
}

interface ProgressContextValue extends ProgressState {
  isLabDone: (labId: string) => boolean;
  markLabComplete: (labId: string) => void;
  recordQuiz: (score: number, total: number) => void;
  recordSubnetAnswer: (correct: boolean, streakAfterAnswer: number) => void;
}

const defaultState: ProgressState = {
  labs: {},
  quizBest: 0,
  quizTotal: 0,
  quizAttempts: 0,
  subnetCorrect: 0,
  subnetAnswered: 0,
  subnetBestStreak: 0,
};

function loadState(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      labs: parsed.labs && typeof parsed.labs === 'object' ? parsed.labs : {},
      quizBest: typeof parsed.quizBest === 'number' ? parsed.quizBest : 0,
      quizTotal: typeof parsed.quizTotal === 'number' ? parsed.quizTotal : 0,
      quizAttempts: typeof parsed.quizAttempts === 'number' ? parsed.quizAttempts : 0,
      subnetCorrect: typeof parsed.subnetCorrect === 'number' ? parsed.subnetCorrect : 0,
      subnetAnswered: typeof parsed.subnetAnswered === 'number' ? parsed.subnetAnswered : 0,
      subnetBestStreak: typeof parsed.subnetBestStreak === 'number' ? parsed.subnetBestStreak : 0,
    };
  } catch {
    return defaultState;
  }
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ProgressState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Le stockage local peut être indisponible (navigation privée stricte).
    }
  }, [progress]);

  const markLabComplete = useCallback((labId: string) => {
    setProgress((prev) => {
      if (prev.labs[labId]) return prev;
      return {
        ...prev,
        labs: { ...prev.labs, [labId]: new Date().toISOString() },
      };
    });
  }, []);

  const recordQuiz = useCallback((score: number, total: number) => {
    setProgress((prev) => ({
      ...prev,
      quizBest: Math.max(prev.quizBest, score),
      quizTotal: Math.max(prev.quizTotal, total),
      quizAttempts: prev.quizAttempts + 1,
    }));
  }, []);

  const recordSubnetAnswer = useCallback((correct: boolean, streakAfterAnswer: number) => {
    setProgress((prev) => ({
      ...prev,
      subnetCorrect: prev.subnetCorrect + (correct ? 1 : 0),
      subnetAnswered: prev.subnetAnswered + 1,
      subnetBestStreak: Math.max(prev.subnetBestStreak, streakAfterAnswer),
    }));
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      ...progress,
      isLabDone: (labId: string) => Boolean(progress.labs[labId]),
      markLabComplete,
      recordQuiz,
      recordSubnetAnswer,
    }),
    [progress, markLabComplete, recordQuiz, recordSubnetAnswer],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress doit être utilisé dans ProgressProvider');
  return context;
}
