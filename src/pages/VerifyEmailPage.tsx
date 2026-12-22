import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';

const ERROR_MESSAGES: Record<string, string> = {
  not_verified:
    "Votre e-mail n'est pas encore vérifié. Ouvrez le lien reçu dans votre boîte mail, puis réessayez.",
  unauthorized_domain:
    "Le domaine du site n'est pas autorisé dans Firebase. Ajoutez-le dans Authentication → Settings → Authorized domains.",
  too_many_requests: 'Trop de demandes en peu de temps. Réessayez dans quelques minutes.',
  provider_not_enabled:
    "La connexion par e-mail n'est pas activée dans Firebase. Activez E-mail/Password dans Authentication → Sign-in method.",
  sync_unavailable: 'Connexion au serveur impossible pour le moment. Réessayez dans un instant.',
  auth_error: "L'opération a échoué. Réessayez dans un instant.",
  unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
  firebase_not_configured:
    "L'authentification Firebase n'est pas configurée sur le site. Ajoutez les variables VITE_FIREBASE_… dans Netlify, puis redéployez.",
};

export default function VerifyEmailPage() {
  const {
    pendingVerification,
    verificationError,
    resendVerification,
    checkVerification,
    logout,
  } = useAuth();
  const [busy, setBusy] = useState<'check' | 'resend' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  if (!pendingVerification) return null;

  const handleCheck = async () => {
    if (busy) return;
    setBusy('check');
    setNotice(null);
    setResent(false);
    const verified = await checkVerification();
    setBusy(null);
    if (!verified) setNotice('not_verified');
  };

  const handleResend = async () => {
    if (busy) return;
    setBusy('resend');
    setNotice(null);
    setResent(false);
    const code = await resendVerification();
    setBusy(null);
    if (code) setNotice(code);
    else setResent(true);
  };

  const code = notice ?? verificationError;
  const errorText = code ? (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.auth_error) : null;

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

        <h1>Vérifiez votre e-mail</h1>
        <p className="auth-lede">
          Un lien de vérification vient d’être envoyé à <strong>{pendingVerification.email}</strong>.
          Ouvrez ce lien pour activer votre compte. Le lien ne fonctionne qu’une seule fois.
        </p>
        <p className="auth-note">
          <ShieldCheck size={14} /> Pensez à regarder dans les spams si vous ne trouvez pas
          l’e-mail. La connexion reste bloquée tant que l’adresse n’est pas vérifiée.
        </p>

        <div className="auth-form">
          {resent && (
            <div className="auth-success" role="status">
              <CheckCircle2 size={15} />
              <span>Un nouvel e-mail de vérification a été envoyé.</span>
            </div>
          )}

          {errorText && (
            <div className="auth-error" role="alert">
              <AlertTriangle size={14} />
              <span>{errorText}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => void handleCheck()}
            disabled={busy !== null}
          >
            <RefreshCw size={15} className={busy === 'check' ? 'spin' : ''} />
            {busy === 'check' ? 'Vérification…' : "J'ai vérifié mon e-mail"}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => void handleResend()}
            disabled={busy !== null}
          >
            <MailCheck size={15} />
            {busy === 'resend' ? 'Envoi…' : "Renvoyer l'e-mail de vérification"}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-full"
            onClick={() => void logout()}
            disabled={busy !== null}
          >
            <LogOut size={15} />
            Se déconnecter
          </button>
        </div>
      </div>
    </div>
  );
}
