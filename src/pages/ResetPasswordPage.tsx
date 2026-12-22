import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, KeyRound, UserRound } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_token: 'Ce lien est invalide ou expiré. Demandez un nouveau lien de réinitialisation.',
  weak_password: 'Le mot de passe doit contenir au moins 8 caractères.',
  password_mismatch: 'Les deux mots de passe ne sont pas identiques.',
  email_not_configured:
    "L'envoi d'e-mails n'est pas encore activé sur le site. Contactez l'administrateur.",
  email_send_failed: "L'envoi de l'e-mail a échoué. Réessayez dans un instant.",
  sync_unavailable: 'Connexion au serveur impossible pour le moment. Réessayez dans un instant.',
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Netlify, puis redéployez le site.",
  server_error: 'Le serveur a rencontré une erreur. Réessayez dans un instant.',
};

export default function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') ?? '').trim();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!token) {
      setError('invalid_token');
      return;
    }
    if (password.length < 8) {
      setError('weak_password');
      return;
    }
    if (password !== confirm) {
      setError('password_mismatch');
      return;
    }
    setBusy(true);
    const code = await resetPassword(token, password);
    setBusy(false);
    if (code) {
      setError(code);
      return;
    }
    navigate('/', { replace: true });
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

        <h1>Nouveau mot de passe</h1>
        <p className="auth-lede">
          Choisissez un nouveau mot de passe pour votre compte. Le lien ne fonctionne qu'une seule
          fois.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label className="auth-field">
            <span>Nouveau mot de passe</span>
            <div className="auth-input-wrap">
              <KeyRound size={15} />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Au moins 8 caractères"
                autoComplete="new-password"
                maxLength={200}
              />
            </div>
          </label>

          <label className="auth-field">
            <span>Confirmer le mot de passe</span>
            <div className="auth-input-wrap">
              <UserRound size={15} />
              <input
                type="password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Retapez le mot de passe"
                autoComplete="new-password"
                maxLength={200}
              />
            </div>
          </label>

          {errorText && (
            <div className="auth-error" role="alert">
              <AlertTriangle size={14} />
              <span>{errorText}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            <KeyRound size={15} />
            {busy ? 'Veuillez patienter…' : 'Enregistrer le mot de passe'}
          </button>

          <Link to="/" className="btn btn-ghost btn-full">
            <ArrowLeft size={15} />
            Retour à la connexion
          </Link>
        </form>
      </div>
    </div>
  );
}
