import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { getFirebaseAuth, isFirebaseConfigured } from '../lib/firebase';
import {
  applyActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth';

type Mode = 'verifyEmail' | 'resetPassword' | null;

function mapError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'Ce lien est expiré ou déjà utilisé.';
    case 'auth/user-disabled':
      return 'Ce compte est désactivé.';
    case 'auth/user-not-found':
      return 'Aucun compte ne correspond à ce lien.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 8 caractères.';
    case 'auth/network-request-failed':
      return 'Connexion au serveur impossible pour le moment. Réessayez dans un instant.';
    default:
      return 'Une erreur est survenue. Réessayez dans un instant.';
  }
}

export default function AuthActionPage() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') as Mode;
  const oobCode = params.get('oobCode');

  const [status, setStatus] = useState<
    | 'loading'
    | 'verified'
    | 'error'
    | 'form'
    | 'submitting'
    | 'resetDone'
  >('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (!isFirebaseConfigured) {
      setMessage("L'authentification Firebase n'est pas configurée sur le site.");
      setStatus('error');
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setMessage("L'authentification Firebase n'est pas configurée sur le site.");
      setStatus('error');
      return;
    }

    if (mode === 'verifyEmail') {
      if (!oobCode) {
        setMessage('Lien de vérification invalide.');
        setStatus('error');
        return;
      }
      setStatus('loading');
      void applyActionCode(auth, oobCode)
        .then(async () => {
          const current = auth.currentUser;
          if (current) {
            try {
              await current.reload();
            } catch {
              // On continue même si le rechargement échoue.
            }
            try {
              await current.getIdToken(true);
            } catch {
              // On continue même si le jeton ne peut pas être rafraîchi.
            }
          }
          setMessage(null);
          setStatus('verified');
        })
        .catch((error) => {
          setMessage(mapError(error));
          setStatus('error');
        });
      return;
    }

    if (mode === 'resetPassword') {
      if (!oobCode) {
        setMessage('Lien de réinitialisation invalide.');
        setStatus('error');
        return;
      }
      setStatus('loading');
      void verifyPasswordResetCode(auth, oobCode)
        .then((verifiedEmail) => {
          setEmail(verifiedEmail);
          setStatus('form');
        })
        .catch((error) => {
          setMessage(mapError(error));
          setStatus('error');
        });
      return;
    }

    setMessage('Ce lien n’est pas reconnu.');
    setStatus('error');
  }, [mode, oobCode]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === 'submitting') return;

    if (password.length < 8) {
      setFormError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirm) {
      setFormError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth || !oobCode) {
      setFormError('Lien de réinitialisation invalide.');
      return;
    }

    setFormError(null);
    setStatus('submitting');
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setStatus('resetDone');
    } catch (error) {
      setFormError(mapError(error));
      setStatus('form');
    }
  };

  const title =
    mode === 'verifyEmail'
      ? 'Validation de votre adresse e-mail'
      : mode === 'resetPassword'
        ? 'Nouveau mot de passe'
        : 'Action';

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

        <h1>{title}</h1>

        {status === 'loading' && (
          <>
            <p className="auth-lede">
              {mode === 'verifyEmail'
                ? 'Validation de votre adresse e-mail…'
                : 'Vérification du lien…'}
            </p>
            <div className="auth-loading">
              <RefreshCw size={20} className="spin" />
              <span>Un instant…</span>
            </div>
          </>
        )}

        {status === 'verified' && (
          <>
            <div className="auth-success" role="status">
              <CheckCircle2 size={15} />
              <span>Adresse e-mail validée !</span>
            </div>
            <p className="auth-lede">
              Votre adresse e-mail est maintenant vérifiée. Vous pouvez accéder à Netelier.
            </p>
            <div className="auth-form">
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => navigate('/')}
              >
                Accéder à Netelier
              </button>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="auth-error" role="alert">
              <AlertTriangle size={14} />
              <span>{message ?? 'Une erreur est survenue.'}</span>
            </div>
            <p className="auth-lede">
              Le lien est peut-être expiré ou déjà utilisé. Demandez un nouvel e-mail si
              nécessaire.
            </p>
            <div className="auth-form">
              <button
                type="button"
                className="btn btn-ghost btn-full"
                onClick={() => navigate('/')}
              >
                Retour
              </button>
            </div>
          </>
        )}

        {status === 'form' && (
          <>
            <p className="auth-lede">
              {email
                ? `Choisissez un nouveau mot de passe pour ${email}.`
                : 'Choisissez un nouveau mot de passe.'}
            </p>
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <label className="auth-field">
                <span>Nouveau mot de passe</span>
                <div className="auth-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Au moins 8 caractères"
                    autoComplete="new-password"
                    maxLength={200}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    style={{
                      background: 'transparent',
                      border: 0,
                      color: 'inherit',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'inline-flex',
                    }}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="auth-field">
                <span>Confirmer le mot de passe</span>
                <div className="auth-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    placeholder="Retapez le mot de passe"
                    autoComplete="new-password"
                    maxLength={200}
                  />
                </div>
              </label>

              {formError && (
                <div className="auth-error" role="alert">
                  <AlertTriangle size={14} />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={false}
              >
                {'Réinitialiser le mot de passe'}
              </button>
            </form>
          </>
        )}

        {status === 'submitting' && (
          <div className="auth-loading">
            <RefreshCw size={20} className="spin" />
            <span>Réinitialisation en cours…</span>
          </div>
        )}

        {status === 'resetDone' && (
          <>
            <div className="auth-success" role="status">
              <CheckCircle2 size={15} />
              <span>Mot de passe réinitialisé avec succès.</span>
            </div>
            <p className="auth-lede">
              Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.
            </p>
            <div className="auth-form">
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => navigate('/')}
              >
                Se connecter
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
