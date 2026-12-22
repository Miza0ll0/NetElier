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
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from './firebase';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
}

export type AuthStatus = 'loading' | 'ready' | 'error';

interface PendingVerification {
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  error: string | null;
  pendingVerification: PendingVerification | null;
  verificationError: string | null;
  login: (email: string, password: string) => Promise<string | null>;
  loginWithGoogle: () => Promise<string | null>;
  register: (name: string, email: string, password: string) => Promise<string | null>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  resendVerification: () => Promise<string | null>;
  checkVerification: () => Promise<boolean>;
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

function mapFirebaseError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'invalid_credentials';
    case 'auth/email-already-in-use':
      return 'email_taken';
    case 'auth/weak-password':
      return 'weak_password';
    case 'auth/invalid-email':
      return 'invalid_email';
    case 'auth/too-many-requests':
      return 'too_many_requests';
    case 'auth/network-request-failed':
      return 'sync_unavailable';
    case 'auth/operation-not-allowed':
      return 'provider_not_enabled';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return 'unauthorized_domain';
    default:
      return 'auth_error';
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [pendingVerification, setPendingVerification] = useState<PendingVerification | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const checkSeq = useRef(0);

  const syncWithServer = useCallback(async (fbUser: FirebaseUser) => {
    const seq = ++checkSeq.current;
    setStatus('loading');
    setError(null);
    try {
      // Recharge le profil Firebase et force un jeton frais : après un clic sur le
      // lien de vérification d'e-mail, l'objet en mémoire peut encore indiquer
      // emailVerified: false et porter un jeton périmé.
      const current = getFirebaseAuth()?.currentUser ?? fbUser;
      try {
        await current.reload();
      } catch {
        // On continue avec le jeton existant si le rechargement échoue.
      }
      const token = await current.getIdToken(true);
      const res = await fetch(API_URL, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (seq !== checkSeq.current) return;

      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }

      if (!res.ok) {
        const code = (payload as { error?: unknown } | null)?.error;
        setUser(null);
        if (code === 'email_not_verified') {
          setError('email_not_verified');
        } else if (res.status === 503 && (code === 'firebase_not_configured' || code === 'database_not_configured')) {
          setError(String(code));
        } else if (res.status === 503) {
          setError('auth_unavailable');
        } else if (res.status === 401 || res.status === 403) {
          setError('unauthenticated');
        } else {
          setError('sync_unavailable');
        }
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
      if (seq !== checkSeq.current) return;
      setUser(null);
      setError('sync_unavailable');
      setStatus('error');
    }
  }, []);

  const handleAuthState = useCallback(
    async (fbUser: FirebaseUser | null) => {
      if (!fbUser) {
        checkSeq.current += 1;
        setUser(null);
        setPendingVerification(null);
        setVerificationError(null);
        setError(null);
        setStatus('ready');
        return;
      }

      if (!fbUser.emailVerified) {
        checkSeq.current += 1;
        setUser(null);
        setError(null);
        setPendingVerification({ email: fbUser.email ?? '' });
        setStatus('ready');
        return;
      }

      setPendingVerification(null);
      setVerificationError(null);
      await syncWithServer(fbUser);
    },
    [syncWithServer],
  );

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      setError('firebase_not_configured');
      setStatus('error');
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      void handleAuthState(fbUser);
    });
    return unsubscribe;
  }, [handleAuthState]);

  // Pendant l'attente de vérification, on recharge l'utilisateur au retour sur l'onglet.
  useEffect(() => {
    if (!pendingVerification) return;
    const refresh = async () => {
      const current = getFirebaseAuth()?.currentUser;
      if (!current) return;
      try {
        if (!current.emailVerified) await current.reload();
        if (current.emailVerified) {
          await handleAuthState(current);
        }
      } catch {
        // Jeton expiré ou réseau indisponible : l'utilisateur peut réessayer manuellement.
      }
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 5000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [pendingVerification, handleAuthState]);

  const sendVerificationEmail = useCallback(async (fbUser: FirebaseUser): Promise<string | null> => {
    if (!fbUser.email) return 'invalid_email';
    try {
      const response = await fetch('/api/send-auth-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fbUser.email, type: 'verify' }),
      });
      if (!response.ok) {
        let code = 'server_error';
        try {
          const data = (await response.json()) as { error?: unknown };
          if (typeof data?.error === 'string') code = data.error;
        } catch {
          // La réponse n'est pas du JSON : on garde l'erreur générique.
        }
        setVerificationError(code);
        return code;
      }
      setVerificationError(null);
      return null;
    } catch {
      setVerificationError('sync_unavailable');
      return 'sync_unavailable';
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<string | null> => {
    const auth = getFirebaseAuth();
    if (!auth) return 'firebase_not_configured';
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      return null;
    } catch (error) {
      return mapFirebaseError(error);
    }
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<string | null> => {
    const auth = getFirebaseAuth();
    if (!auth) return 'firebase_not_configured';
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const result = await signInWithPopup(auth, provider);
      try {
        await result.user.reload();
      } catch {
        // On continue même si le rechargement échoue.
      }
      await result.user.getIdToken(true);
      await syncWithServer(result.user);
      return null;
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') return null;
      if (code === 'auth/account-exists-with-different-credential') {
        return 'account_exists_with_different_credential';
      }
      if (code === 'auth/popup-blocked') return 'popup_blocked';
      return mapFirebaseError(error);
    }
  }, [syncWithServer]);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<string | null> => {
      const auth = getFirebaseAuth();
      if (!auth) return 'firebase_not_configured';
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 60);
        if (cleanName) await updateProfile(cred.user, { displayName: cleanName });
        return await sendVerificationEmail(cred.user);
      } catch (error) {
        return mapFirebaseError(error);
      }
    },
    [sendVerificationEmail],
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<string | null> => {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const response = await fetch('/api/send-auth-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, type: 'reset' }),
      });
      if (!response.ok) {
        let code = 'server_error';
        try {
          const data = (await response.json()) as { error?: unknown };
          if (typeof data?.error === 'string') code = data.error;
        } catch {
          // La réponse n'est pas du JSON : on garde l'erreur générique.
        }
        return code;
      }
      return null;
    } catch {
      return 'sync_unavailable';
    }
  }, []);

  const resendVerification = useCallback(async (): Promise<string | null> => {
    const current = getFirebaseAuth()?.currentUser;
    if (!current) return 'unauthenticated';
    return sendVerificationEmail(current);
  }, [sendVerificationEmail]);

  const checkVerification = useCallback(async (): Promise<boolean> => {
    const current = getFirebaseAuth()?.currentUser;
    if (!current) return false;
    try {
      await current.reload();
    } catch {
      return false;
    }
    if (!current.emailVerified) return false;
    await handleAuthState(current);
    return true;
  }, [handleAuthState]);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    try {
      if (auth) await signOut(auth);
    } catch {
      // La session locale est effacée même si Firebase ne répond pas.
    }
    checkSeq.current += 1;
    setUser(null);
    setPendingVerification(null);
    setVerificationError(null);
    setError(null);
    setStatus('ready');
  }, []);

  const retry = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!isFirebaseConfigured || !auth) {
      setError('firebase_not_configured');
      setStatus('error');
      return;
    }
    const current = auth.currentUser;
    if (current) {
      try {
        await current.reload();
      } catch {
        // On garde l'utilisateur existant si le rechargement échoue.
      }
      await handleAuthState(current);
    } else {
      setError(null);
      setStatus('ready');
    }
  }, [handleAuthState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error,
      pendingVerification,
      verificationError,
      login,
      loginWithGoogle,
      register,
      requestPasswordReset,
      resendVerification,
      checkVerification,
      logout,
      retry,
    }),
    [
      user,
      status,
      error,
      pendingVerification,
      verificationError,
      login,
      loginWithGoogle,
      register,
      requestPasswordReset,
      resendVerification,
      checkVerification,
      logout,
      retry,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
}
