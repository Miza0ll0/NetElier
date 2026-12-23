import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  LogIn,
  Mail,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';
import InstallAppButton from '../components/InstallAppButton';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_taken: 'Un compte existe déjà avec cet e-mail.',
  weak_password: 'Le mot de passe doit contenir au moins 8 caractères.',
  invalid_email: 'Adresse e-mail invalide.',
  invalid_name: 'Le nom doit contenir au moins 2 caractères.',
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Vercel, puis redéployez le site.",
  sync_unavailable: 'Connexion au serveur impossible pour le moment. Réessayez dans un instant.',
  server_error: 'Le serveur a rencontré une erreur. Réessayez dans un instant.',
  firebase_not_configured:
    "L'authentification Firebase n'est pas configurée sur le site. Ajoutez les variables VITE_FIREBASE_… dans Vercel, puis redéployez.",
  provider_not_enabled:
    "La connexion par e-mail n'est pas activée dans Firebase. Activez E-mail/Password dans Authentication → Sign-in method.",
  unauthorized_domain:
    "Le domaine du site n'est pas autorisé dans Firebase. Ajoutez-le dans Authentication → Settings → Authorized domains.",
  too_many_requests: 'Trop de tentatives en peu de temps. Réessayez dans quelques minutes.',
  auth_error: "La connexion a échoué. Réessayez dans un instant.",
  account_exists_with_different_credential:
    'Un compte existe déjà avec cet e-mail. Connectez-vous avec votre mot de passe.',
  popup_blocked: "La fenêtre Google a été bloquée par votre navigateur.",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Mode = 'login' | 'register' | 'forgot';

export default function AuthPage() {
  const { login, loginWithGoogle, register, requestPasswordReset, status } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const loading = busy || status === 'loading';

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setResetSent(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('invalid_email');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      const code = await requestPasswordReset(trimmedEmail);
      setBusy(false);
      if (code) setError(code);
      else setResetSent(true);
      return;
    }

    if (mode === 'register' && name.trim().length < 2) {
      setError('invalid_name');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('weak_password');
      return;
    }
    if (!password) {
      setError('invalid_credentials');
      return;
    }

    setBusy(true);
    const code =
      mode === 'register'
        ? await register(name.trim(), trimmedEmail, password)
        : await login(trimmedEmail, password);
    setBusy(false);
    if (code) setError(code);
  };

  const handleGoogle = async () => {
    if (loading) return;
    setError(null);
    setBusy(true);
    const code = await loginWithGoogle();
    setBusy(false);
    if (code) setError(code);
  };

  const errorText = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.sync_unavailable) : null;

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <LogoMark size={42} />
          <div>
            <strong>
              Netelier<span className="brand-dot">.</span>
            </strong>
            <small>L'atelier réseau</small>
          </div>
        </div>

        <h1>
          {mode === 'login'
            ? 'Connexion à votre espace'
            : mode === 'register'
              ? 'Créer votre compte'
              : 'Mot de passe oublié'}
        </h1>
        <p className="auth-lede">
          {mode === 'login'
            ? 'Connectez-vous pour retrouver votre progression : labs, leçons, tickets, salles et scores.'
            : mode === 'register'
              ? 'Votre compte garde votre progression dans la base de données du site. Un e-mail de vérification vous est envoyé : ouvrez le lien pour activer votre compte.'
              : 'Entrez l’e-mail de votre compte : un lien vous est envoyé pour choisir un nouveau mot de passe. Le lien est valable 1 heure et ne fonctionne qu’une seule fois.'}
        </p>

        {mode !== 'forgot' && (
          <div className="auth-tabs" role="tablist" aria-label="Connexion ou création de compte">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Se connecter
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'is-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Créer un compte
            </button>
          </div>
        )}

        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-full"
              disabled={loading}
              onClick={() => void handleGoogle()}
            >
              <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              Continuer avec Google
            </button>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#7f8ea3',
                fontSize: 12,
              }}
            >
              <span style={{ flex: 1, height: 1, background: 'rgba(148,163,184,0.25)' }} />
              <span>ou</span>
              <span style={{ flex: 1, height: 1, background: 'rgba(148,163,184,0.25)' }} />
            </div>
          </>
        )}

        {mode === 'forgot' && resetSent ? (
          <div className="auth-form">
            <div className="auth-success" role="status">
              <CheckCircle2 size={15} />
              <span>
                Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être
                envoyé. Ouvrez-le pour choisir un nouveau mot de passe.
              </span>
            </div>
            <button type="button" className="btn btn-primary btn-full" onClick={() => switchMode('login')}>
              <ArrowLeft size={15} />
              Retour à la connexion
            </button>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <label className="auth-field">
                <span>Nom affiché</span>
                <div className="auth-input-wrap">
                  <UserRound size={15} />
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex. Camille Martin"
                    autoComplete="name"
                    maxLength={60}
                  />
                </div>
              </label>
            )}

            <label className="auth-field">
              <span>E-mail</span>
              <div className="auth-input-wrap">
                <UserRound size={15} />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="vous@exemple.fr"
                  autoComplete="email"
                  maxLength={254}
                  spellCheck={false}
                />
              </div>
            </label>

            {mode !== 'forgot' && (
              <label className="auth-field">
                <span>Mot de passe</span>
                <div className="auth-input-wrap">
                  <UserRound size={15} />
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'register' ? 'Au moins 8 caractères' : 'Votre mot de passe'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    maxLength={200}
                  />
                </div>
              </label>
            )}

            {mode === 'login' && (
              <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
                Mot de passe oublié ?
              </button>
            )}

            {errorText && (
              <div className="auth-error" role="alert">
                <AlertTriangle size={14} />
                <span>{errorText}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {mode === 'forgot' ? (
                <Mail size={15} />
              ) : mode === 'register' ? (
                <UserPlus size={15} />
              ) : (
                <LogIn size={15} />
              )}
              {busy
                ? 'Veuillez patienter…'
                : mode === 'forgot'
                  ? 'Envoyer le lien'
                  : mode === 'register'
                    ? 'Créer mon compte'
                    : 'Se connecter'}
            </button>

            {mode === 'forgot' && (
              <button type="button" className="btn btn-ghost btn-full" onClick={() => switchMode('login')}>
                <ArrowLeft size={15} />
                Retour à la connexion
              </button>
            )}
          </form>
        )}

        <InstallAppButton variant="banner" />
      </div>
    </div>
  );
}
