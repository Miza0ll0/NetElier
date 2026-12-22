import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './auth';
import { authFetch } from './firebase';

const STORAGE_PREFIX = 'netelier:progress:v2:';
const API_URL = '/api/progress';

export type SaveStatus = 'off' | 'loading' | 'saving' | 'saved' | 'error';

export interface ProgressState {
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
  builders: Record<string, string>;
  notes: Record<string, string>;
  lastActiveDate: string | null;
  streakCount: number;
  quizMissed: string[];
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
  recordQuiz: (score: number, total: number, missed?: string[]) => void;
  recordSubnetAnswer: (correct: boolean, streakAfterAnswer: number) => void;
  isLessonDone: (lessonId: string) => boolean;
  markLessonDone: (lessonId: string) => void;
  isBuilderDone: (scenarioId: string) => boolean;
  markBuilderDone: (scenarioId: string) => void;
  setNote: (key: string, value: string) => void;
  saveStatus: SaveStatus;
  saveError: string | null;
  syncNow: () => Promise<void>;
  resetProgress: () => Promise<void>;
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
  builders: {},
  notes: {},
  lastActiveDate: null,
  streakCount: 0,
  quizMissed: [],
};

function isRecord(value: unknown): value is Record<string, string> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function normalizeState(parsed: Partial<ProgressState> | null | undefined): ProgressState {
  if (!parsed || typeof parsed !== 'object') return defaultState;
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
    builders: isRecord(parsed.builders) ? parsed.builders : {},
    notes: isRecord(parsed.notes) ? parsed.notes : {},
    lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
    streakCount: typeof parsed.streakCount === 'number' ? parsed.streakCount : 0,
    quizMissed: Array.isArray(parsed.quizMissed)
      ? parsed.quizMissed.filter((x): x is string => typeof x === 'string')
      : [],
  };
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}
function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}
function applyStreak(prev: ProgressState): ProgressState {
  const today = todayStr();
  if (prev.lastActiveDate === today) return prev;
  const streak = prev.lastActiveDate === yesterdayStr() ? prev.streakCount + 1 : 1;
  return { ...prev, lastActiveDate: today, streakCount: streak };
}

function storageKey(userId: number): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function loadState(userId: number): ProgressState {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return defaultState;
    return normalizeState(JSON.parse(raw) as Partial<ProgressState>);
  } catch {
    return defaultState;
  }
}

function mergeCyberTasks(
  local: Record<string, string[]>,
  remote: Record<string, string[]>,
): Record<string, string[]> {
  const merged: Record<string, string[]> = {};
  const roomIds = new Set([...Object.keys(local), ...Object.keys(remote)]);
  roomIds.forEach((roomId) => {
    const tasks = new Set<string>();
    (local[roomId] ?? []).forEach((task) => tasks.add(task));
    (remote[roomId] ?? []).forEach((task) => tasks.add(task));
    merged[roomId] = [...tasks];
  });
  return merged;
}

function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  return {
    labs: { ...local.labs, ...remote.labs },
    tickets: { ...local.tickets, ...remote.tickets },
    lessons: { ...local.lessons, ...remote.lessons },
    builders: { ...local.builders, ...remote.builders },
    cyberRooms: { ...local.cyberRooms, ...remote.cyberRooms },
    cyberTasks: mergeCyberTasks(local.cyberTasks, remote.cyberTasks),
    notes: { ...local.notes, ...remote.notes },
    lastActiveDate:
      local.lastActiveDate && remote.lastActiveDate
        ? local.lastActiveDate > remote.lastActiveDate
          ? local.lastActiveDate
          : remote.lastActiveDate
        : local.lastActiveDate || remote.lastActiveDate,
    streakCount: Math.max(local.streakCount, remote.streakCount),
    quizMissed: [...new Set([...local.quizMissed, ...remote.quizMissed])],
    quizBest: Math.max(local.quizBest, remote.quizBest),
    quizTotal: Math.max(local.quizTotal, remote.quizTotal),
    quizAttempts: Math.max(local.quizAttempts, remote.quizAttempts),
    subnetCorrect: Math.max(local.subnetCorrect, remote.subnetCorrect),
    subnetAnswered: Math.max(local.subnetAnswered, remote.subnetAnswered),
    subnetBestStreak: Math.max(local.subnetBestStreak, remote.subnetBestStreak),
  };
}

async function errorCodeFromResponse(res: Response): Promise<string> {
  try {
    const payload = (await res.json()) as { error?: string };
    if (payload?.error) return payload.error;
  } catch {
    // Réponse non JSON (par exemple une page HTML).
  }
  if (res.status === 401) return 'unauthenticated';
  if (res.status === 503) return 'database_not_configured';
  return 'sync_unavailable';
}

async function fetchRemote(): Promise<ProgressState | null> {
  const res = await authFetch(API_URL, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(await errorCodeFromResponse(res));
  try {
    const payload = (await res.json()) as { progress?: Partial<ProgressState> | null };
    if (!payload || typeof payload !== 'object') throw new Error('sync_unavailable');
    if (payload.progress == null) return null;
    return normalizeState(payload.progress);
  } catch {
    throw new Error('sync_unavailable');
  }
}

async function pushRemote(state: ProgressState): Promise<void> {
  const res = await authFetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ progress: state }),
  });
  if (!res.ok) throw new Error(await errorCodeFromResponse(res));
}

function syncErrorCode(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'sync_unavailable';
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [progress, setProgress] = useState<ProgressState>(defaultState);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('off');
  const [saveError, setSaveError] = useState<string | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const userIdRef = useRef<number | null>(userId);
  userIdRef.current = userId;
  const readyRef = useRef(false);
  const lastSavedRef = useRef('');
  const syncSeqRef = useRef(0);
  const pushTimerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
  };

  useEffect(() => {
    syncSeqRef.current += 1;
    const seq = syncSeqRef.current;
    clearTimer();
    readyRef.current = false;
    lastSavedRef.current = '';

    if (userId === null) {
      progressRef.current = defaultState;
      setProgress(defaultState);
      setSaveStatus('off');
      setSaveError(null);
      return;
    }

    const cached = loadState(userId);
    progressRef.current = cached;
    setProgress(cached);
    setSaveStatus('loading');
    setSaveError(null);

    void (async () => {
      try {
        const remote = await fetchRemote();
        if (seq !== syncSeqRef.current) return;
        const merged = applyStreak(remote ? mergeProgress(cached, remote) : cached);
        progressRef.current = merged;
        lastSavedRef.current = remote ? JSON.stringify(remote) : '';
        readyRef.current = true;
        setProgress(merged);
        setSaveStatus('saved');
      } catch (error) {
        if (seq !== syncSeqRef.current) return;
        lastSavedRef.current = JSON.stringify(cached);
        readyRef.current = true;
        setSaveError(syncErrorCode(error));
        setSaveStatus('error');
      }
    })();
  }, [userId]);

  useEffect(() => {
    if (userId === null) return;
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(progress));
    } catch {
      // Le stockage local peut être indisponible (navigation privée stricte).
    }
    if (!readyRef.current) return;
    const serialized = JSON.stringify(progress);
    if (serialized === lastSavedRef.current) return;
    clearTimer();
    const seq = syncSeqRef.current;
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      setSaveStatus('saving');
      pushRemote(progress)
        .then(() => {
          if (seq !== syncSeqRef.current) return;
          lastSavedRef.current = serialized;
          setSaveError(null);
          setSaveStatus('saved');
        })
        .catch((error) => {
          if (seq !== syncSeqRef.current) return;
          setSaveError(syncErrorCode(error));
          setSaveStatus('error');
        });
    }, 1200);
    return clearTimer;
  }, [progress, userId]);

  const resetProgress = useCallback(async () => {
    const empty = defaultState;
    clearTimer();
    progressRef.current = empty;
    lastSavedRef.current = '';
    readyRef.current = true;
    setProgress(empty);
    setSaveStatus('saving');
    setSaveError(null);
    try {
      await pushRemote(empty);
      lastSavedRef.current = JSON.stringify(empty);
      setSaveStatus('saved');
    } catch (error) {
      setSaveError(syncErrorCode(error));
      setSaveStatus('error');
    }
  }, []);

  const setNote = useCallback((key: string, value: string) => {
    setProgress((prev) => applyStreak({ ...prev, notes: { ...prev.notes, [key]: value } }));
  }, []);

  const syncNow = useCallback(async () => {
    if (userIdRef.current === null) return;
    const seq = syncSeqRef.current;
    clearTimer();
    setSaveStatus('loading');
    try {
      const remote = await fetchRemote();
      if (seq !== syncSeqRef.current) return;
      const merged = remote ? mergeProgress(progressRef.current, remote) : progressRef.current;
      progressRef.current = merged;
      lastSavedRef.current = JSON.stringify(merged);
      readyRef.current = true;
      setProgress(merged);
      await pushRemote(merged);
      if (seq !== syncSeqRef.current) return;
      setSaveError(null);
      setSaveStatus('saved');
    } catch (error) {
      if (seq !== syncSeqRef.current) return;
      setSaveError(syncErrorCode(error));
      setSaveStatus('error');
    }
  }, []);

  const markLabComplete = useCallback((labId: string) => {
    setProgress((prev) => {
      if (prev.labs[labId]) return applyStreak(prev);
      return applyStreak({
        ...prev,
        labs: { ...prev.labs, [labId]: new Date().toISOString() },
      });
    });
  }, []);

  const markTicketComplete = useCallback((ticketId: string) => {
    setProgress((prev) => {
      if (prev.tickets[ticketId]) return applyStreak(prev);
      return applyStreak({
        ...prev,
        tickets: { ...prev.tickets, [ticketId]: new Date().toISOString() },
      });
    });
  }, []);

  const completeCyberTask = useCallback((roomId: string, taskId: string) => {
    setProgress((prev) => {
      const current = prev.cyberTasks[roomId] ?? [];
      if (current.includes(taskId)) return applyStreak(prev);
      return applyStreak({
        ...prev,
        cyberTasks: { ...prev.cyberTasks, [roomId]: [...current, taskId] },
      });
    });
  }, []);

  const markCyberRoomComplete = useCallback((roomId: string) => {
    setProgress((prev) => {
      if (prev.cyberRooms[roomId]) return applyStreak(prev);
      return applyStreak({
        ...prev,
        cyberRooms: { ...prev.cyberRooms, [roomId]: new Date().toISOString() },
      });
    });
  }, []);

  const markLessonDone = useCallback((lessonId: string) => {
    setProgress((prev) => {
      if (prev.lessons[lessonId]) return applyStreak(prev);
      return applyStreak({
        ...prev,
        lessons: { ...prev.lessons, [lessonId]: new Date().toISOString() },
      });
    });
  }, []);

  const markBuilderDone = useCallback((scenarioId: string) => {
    setProgress((prev) => {
      if (prev.builders[scenarioId]) return applyStreak(prev);
      return applyStreak({
        ...prev,
        builders: { ...prev.builders, [scenarioId]: new Date().toISOString() },
      });
    });
  }, []);

  const recordQuiz = useCallback((score: number, total: number, missed: string[] = []) => {
    setProgress((prev) =>
      applyStreak({
        ...prev,
        quizBest: Math.max(prev.quizBest, score),
        quizTotal: Math.max(prev.quizTotal, total),
        quizAttempts: prev.quizAttempts + 1,
        quizMissed: [...new Set([...prev.quizMissed, ...missed])],
      }),
    );
  }, []);

  const recordSubnetAnswer = useCallback((correct: boolean, streakAfterAnswer: number) => {
    setProgress((prev) =>
      applyStreak({
        ...prev,
        subnetCorrect: prev.subnetCorrect + (correct ? 1 : 0),
        subnetAnswered: prev.subnetAnswered + 1,
        subnetBestStreak: Math.max(prev.subnetBestStreak, streakAfterAnswer),
      }),
    );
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
      isBuilderDone: (scenarioId: string) => Boolean(progress.builders[scenarioId]),
      markBuilderDone,
      setNote,
      saveStatus,
      saveError,
      syncNow,
      resetProgress,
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
      markBuilderDone,
      setNote,
      saveStatus,
      saveError,
      syncNow,
      resetProgress,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress doit être utilisé dans ProgressProvider');
  return context;
}
