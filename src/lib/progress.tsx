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
  tickets: Record<string, string>;
  quizBest: number;
  quizTotal: number;
  quizAttempts: number;
  subnetCorrect: number;
  subnetAnswered: number;
  subnetBestStreak: number;
  cyberTasks: Record<string, string[]>;
  cyberRooms: Record<string, string>;
  lessons: Record<string, string>;
}

interface ProgressContextValue extends ProgressState {
  isLabDone: (labId: string) => boolean;
  markLabComplete: (labId: string) => void;
  isTicketDone: (ticketId: string) => boolean;
  markTicketComplete: (ticketId: string) => void;
  completeCyberTask: (roomId: string, taskId: string) => void;
  isCyberTaskDone: (roomId: string, taskId: string) => boolean;
  markCyberRoomComplete: (roomId: string) => void;
  isCyberRoomDone: (roomId: string) => boolean;
  recordQuiz: (score: number, total: number) => void;
  recordSubnetAnswer: (correct: boolean, streakAfterAnswer: number) => void;
  isLessonDone: (lessonId: string) => boolean;
  markLessonDone: (lessonId: string) => void;
}

const defaultState: ProgressState = {
  labs: {},
  tickets: {},
  quizBest: 0,
  quizTotal: 0,
  quizAttempts: 0,
  subnetCorrect: 0,
  subnetAnswered: 0,
  subnetBestStreak: 0,
  cyberTasks: {},
  cyberRooms: {},
  lessons: {},
};

function isRecord(value: unknown): value is Record<string, string> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function loadState(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      labs: isRecord(parsed.labs) ? parsed.labs : {},
      tickets: isRecord(parsed.tickets) ? parsed.tickets : {},
      quizBest: typeof parsed.quizBest === 'number' ? parsed.quizBest : 0,
      quizTotal: typeof parsed.quizTotal === 'number' ? parsed.quizTotal : 0,
      quizAttempts: typeof parsed.quizAttempts === 'number' ? parsed.quizAttempts : 0,
      subnetCorrect: typeof parsed.subnetCorrect === 'number' ? parsed.subnetCorrect : 0,
      subnetAnswered: typeof parsed.subnetAnswered === 'number' ? parsed.subnetAnswered : 0,
      subnetBestStreak: typeof parsed.subnetBestStreak === 'number' ? parsed.subnetBestStreak : 0,
      cyberTasks:
        parsed.cyberTasks && typeof parsed.cyberTasks === 'object' && !Array.isArray(parsed.cyberTasks)
          ? (parsed.cyberTasks as Record<string, string[]>)
          : {},
      cyberRooms: isRecord(parsed.cyberRooms) ? parsed.cyberRooms : {},
      lessons: isRecord(parsed.lessons) ? parsed.lessons : {},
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

  const markTicketComplete = useCallback((ticketId: string) => {
    setProgress((prev) => {
      if (prev.tickets[ticketId]) return prev;
      return {
        ...prev,
        tickets: { ...prev.tickets, [ticketId]: new Date().toISOString() },
      };
    });
  }, []);

  const completeCyberTask = useCallback((roomId: string, taskId: string) => {
    setProgress((prev) => {
      const current = prev.cyberTasks[roomId] ?? [];
      if (current.includes(taskId)) return prev;
      return {
        ...prev,
        cyberTasks: { ...prev.cyberTasks, [roomId]: [...current, taskId] },
      };
    });
  }, []);

  const markCyberRoomComplete = useCallback((roomId: string) => {
    setProgress((prev) => {
      if (prev.cyberRooms[roomId]) return prev;
      return {
        ...prev,
        cyberRooms: { ...prev.cyberRooms, [roomId]: new Date().toISOString() },
      };
    });
  }, []);

  const markLessonDone = useCallback((lessonId: string) => {
    setProgress((prev) => {
      if (prev.lessons[lessonId]) return prev;
      return {
        ...prev,
        lessons: { ...prev.lessons, [lessonId]: new Date().toISOString() },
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
      isTicketDone: (ticketId: string) => Boolean(progress.tickets[ticketId]),
      markTicketComplete,
      completeCyberTask,
      isCyberTaskDone: (roomId: string, taskId: string) =>
        Boolean(progress.cyberTasks[roomId]?.includes(taskId)),
      markCyberRoomComplete,
      isCyberRoomDone: (roomId: string) => Boolean(progress.cyberRooms[roomId]),
      recordQuiz,
      recordSubnetAnswer,
      isLessonDone: (lessonId: string) => Boolean(progress.lessons[lessonId]),
      markLessonDone,
    }),
    [
      progress,
      markLabComplete,
      markTicketComplete,
      completeCyberTask,
      markCyberRoomComplete,
      recordQuiz,
      recordSubnetAnswer,
      markLessonDone,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress doit être utilisé dans ProgressProvider');
  return context;
}
