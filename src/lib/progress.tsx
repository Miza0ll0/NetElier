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

const STORAGE_KEY = 'netelier:progress:v1';
const SYNC_KEY = 'netelier:sync:v1';
const API_URL = '/api/progress';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

export type SyncStatus = 'off' | 'loading' | 'saving' | 'saved' | 'error';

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
  syncCode: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  createSyncCode: () => Promise<void>;
  connectSyncCode: (code: string) => Promise<boolean>;
  disconnectSync: () => void;
  syncNow: () => Promise<void>;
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
  };
}

function loadState(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    return normalizeState(JSON.parse(raw) as Partial<ProgressState>);
  } catch {
    return defaultState;
  }
}

function normalizeSyncCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isValidCode(code: string): boolean {
  return /^[A-Z0-9]{8}$/.test(code);
}

export function formatSyncCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function generateSyncCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function loadSyncCode(): string | null {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) return null;
    const code = normalizeSyncCode(raw);
    return isValidCode(code) ? code : null;
  } catch {
    return null;
  }
}

function saveSyncCode(code: string | null) {
  try {
    if (code) localStorage.setItem(SYNC_KEY, code);
    else localStorage.removeItem(SYNC_KEY);
  } catch {
    // Le stockage local peut être indisponible (navigation privée stricte).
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
    cyberRooms: { ...local.cyberRooms, ...remote.cyberRooms },
    cyberTasks: mergeCyberTasks(local.cyberTasks, remote.cyberTasks),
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
  return res.status === 503 ? 'database_not_configured' : 'sync_unavailable';
}

async function fetchRemote(code: string): Promise<ProgressState | null> {
  const res = await fetch(`${API_URL}?code=${encodeURIComponent(code)}`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await errorCodeFromResponse(res));
  try {
    const payload = (await res.json()) as { progress?: Partial<ProgressState> };
    if (!payload || typeof payload !== 'object') throw new Error('sync_unavailable');
    return normalizeState(payload.progress);
  } catch {
    throw new Error(res.status === 503 ? 'database_not_configured' : 'sync_unavailable');
  }
}

async function pushRemote(code: string, state: ProgressState): Promise<void> {
  const res = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code, progress: state }),
  });
  if (!res.ok) throw new Error(await errorCodeFromResponse(res));
}

function syncErrorCode(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'sync_unavailable';
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ProgressState>(loadState);
  const [syncCode, setSyncCode] = useState<string | null>(loadSyncCode);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => (loadSyncCode() ? 'loading' : 'off'));
  const [syncError, setSyncError] = useState<string | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const syncedRef = useRef(false);
  const lastSavedRef = useRef('');
  const syncSeqRef = useRef(0);
  const pushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Le stockage local peut être indisponible (navigation privée stricte).
    }
  }, [progress]);

  const pullAndMerge = useCallback(async (code: string, initial = false) => {
    const token = syncSeqRef.current + 1;
    syncSeqRef.current = token;
    if (!initial) setSyncStatus('loading');
    try {
      const remote = await fetchRemote(code);
      if (token !== syncSeqRef.current) return;
      const merged = remote ? mergeProgress(progressRef.current, remote) : progressRef.current;
      if (remote) setProgress(merged);
      lastSavedRef.current = JSON.stringify(merged);
      await pushRemote(code, merged);
      if (token !== syncSeqRef.current) return;
      setSyncError(null);
      setSyncStatus('saved');
      syncedRef.current = true;
    } catch (error) {
      if (token !== syncSeqRef.current) return;
      setSyncError(syncErrorCode(error));
      setSyncStatus('error');
      syncedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!syncCode) {
      syncedRef.current = false;
      setSyncStatus('off');
      return;
    }
    syncedRef.current = false;
    void pullAndMerge(syncCode, true);
  }, [syncCode, pullAndMerge]);

  useEffect(() => {
    if (!syncCode || !syncedRef.current) return;
    const serialized = JSON.stringify(progress);
    if (serialized === lastSavedRef.current) return;
    if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
    const code = syncCode;
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      setSyncStatus('saving');
      pushRemote(code, progress)
        .then(() => {
          lastSavedRef.current = serialized;
          setSyncError(null);
          setSyncStatus('saved');
        })
        .catch((error) => {
          setSyncError(syncErrorCode(error));
          setSyncStatus('error');
        });
    }, 1200);
    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
    };
  }, [progress, syncCode]);

  const createSyncCode = useCallback(async () => {
    setSyncError(null);
    setSyncStatus('saving');
    const code = generateSyncCode();
    const state = progressRef.current;
    try {
      await pushRemote(code, state);
      saveSyncCode(code);
      lastSavedRef.current = JSON.stringify(state);
      syncedRef.current = true;
      setSyncCode(code);
      setSyncStatus('saved');
    } catch (error) {
      setSyncError(syncErrorCode(error));
      setSyncStatus('off');
    }
  }, []);

  const connectSyncCode = useCallback(async (input: string): Promise<boolean> => {
    const code = normalizeSyncCode(input);
    if (!isValidCode(code)) {
      setSyncError('invalid_code');
      return false;
    }
    setSyncError(null);
    setSyncStatus('loading');
    try {
      const remote = await fetchRemote(code);
      if (!remote) {
        setSyncError('not_found');
        setSyncStatus('off');
        return false;
      }
      const merged = mergeProgress(progressRef.current, remote);
      setProgress(merged);
      progressRef.current = merged;
      saveSyncCode(code);
      lastSavedRef.current = '';
      syncSeqRef.current += 1;
      syncedRef.current = false;
      setSyncCode(code);
      return true;
    } catch (error) {
      setSyncError(syncErrorCode(error));
      setSyncStatus('off');
      return false;
    }
  }, []);

  const disconnectSync = useCallback(() => {
    syncSeqRef.current += 1;
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    saveSyncCode(null);
    syncedRef.current = false;
    lastSavedRef.current = '';
    setSyncCode(null);
    setSyncStatus('off');
    setSyncError(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!syncCode) return;
    await pullAndMerge(syncCode);
  }, [syncCode, pullAndMerge]);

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
      syncCode,
      syncStatus,
      syncError,
      createSyncCode,
      connectSyncCode,
      disconnectSync,
      syncNow,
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
      syncCode,
      syncStatus,
      syncError,
      createSyncCode,
      connectSyncCode,
      disconnectSync,
      syncNow,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress doit être utilisé dans ProgressProvider');
  return context;
}
