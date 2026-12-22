import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
}

export type AuthStatus = 'loading' | 'ready' | 'error';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  error: string | null;
  login: (email: string, password: string) => Promise<string | null>;
  register: (name: string, email: string, password: string) => Promise<string | null>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  resetPassword: (token: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  retry: () => void;
}

const API_URL = '/api/auth';

function parseUser(value: unknown): AuthUser | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'number' || typeof raw.name !== 'string' || typeof raw.email !== 'string') {
    return null;
  }
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    isAdmin: Boolean(raw.isAdmin),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
  };
}

async function postAuthRaw(body: Record<string, string>): Promise<{
  data?: { user?: unknown; ok?: unknown; error?: unknown };
  error?: string;
}> {
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    });
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      return { error: res.status === 503 ? 'database_not_configured' : 'sync_unavailable' };
    }
    const data = (payload ?? {}) as { user?: unknown; ok?: unknown; error?: unknown };
    if (!res.ok) {
      return {
        error:
          typeof data.error === 'string'
            ? data.error
            : res.status === 503
              ? 'database_not_configured'
              : 'sync_unavailable',
      };
    }
    return { data };
  } catch {
    return { error: 'sync_unavailable' };
  }
}

async function postAuth(body: Record<string, string>): Promise<{ user?: AuthUser; error?: string }> {
  const result = await postAuthRaw(body);
  if (result.error || !result.data) return { error: result.error ?? 'sync_unavailable' };
  const user = parseUser(result.data.user);
  if (!user) return { error: 'sync_unavailable' };
  return { user };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const res = await fetch(API_URL, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.status === 401) {
        setUser(null);
        setStatus('ready');
        return;
      }
      if (res.status === 503) {
        setUser(null);
        setError('database_not_configured');
        setStatus('error');
        return;
      }
      if (!res.ok) {
        setUser(null);
        setError('sync_unavailable');
        setStatus('error');
        return;
      }
      let payload: unknown;
      try {
        payload = await res.json();
      } catch {
        setUser(null);
        setError('sync_unavailable');
        setStatus('error');
        return;
      }
      const parsed = parseUser((payload as { user?: unknown } | null)?.user);
      if (!parsed) {
        setUser(null);
        setError('sync_unavailable');
        setStatus('error');
        return;
      }
      setUser(parsed);
      setError(null);
      setStatus('ready');
    } catch {
      setUser(null);
      setError('sync_unavailable');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const login = useCallback(async (email: string, password: string): Promise<string | null> => {
    const result = await postAuth({ action: 'login', email, password });
    if (result.error || !result.user) return result.error ?? 'sync_unavailable';
    setUser(result.user);
    setError(null);
    setStatus('ready');
    return null;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<string | null> => {
      const result = await postAuth({ action: 'register', name, email, password });
      if (result.error || !result.user) return result.error ?? 'sync_unavailable';
      setUser(result.user);
      setError(null);
      setStatus('ready');
      return null;
    },
    [],
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<string | null> => {
    const result = await postAuthRaw({ action: 'request-password-reset', email });
    return result.error ?? null;
  }, []);

  const resetPassword = useCallback(async (token: string, password: string): Promise<string | null> => {
    const result = await postAuth({ action: 'reset-password', token, password });
    if (result.error || !result.user) return result.error ?? 'sync_unavailable';
    setUser(result.user);
    setError(null);
    setStatus('ready');
    return null;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // La session locale est effacée même si le serveur ne répond pas.
    }
    setUser(null);
    setError(null);
    setStatus('ready');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error,
      login,
      register,
      requestPasswordReset,
      resetPassword,
      logout,
      retry: () => void check(),
    }),
    [user, status, error, login, register, requestPasswordReset, resetPassword, logout, check],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
}
