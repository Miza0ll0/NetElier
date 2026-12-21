import { useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';

const ERROR_MESSAGES: Record<string, string> = {
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Netlify, puis redéployez le site.",
  unauthenticated: 'Votre session a expiré. Déconnectez-vous puis reconnectez-vous.',
  sync_unavailable: 'Enregistrement impossible pour le moment. Réessayez dans un instant.',
  server_error: 'La base de données a renvoyé une erreur. Réessayez dans un instant.',
};

export default function AccountCard() {
  const { user, logout } = useAuth();
  const { saveStatus, saveError, syncNow } = useProgress();
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const errorMessage = saveError
    ? (ERROR_MESSAGES[saveError] ?? ERROR_MESSAGES.sync_unavailable)
    : null;

  const created = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const handleSyncNow = async () => {
    if (busy) return;
    setBusy(true);
    await syncNow();
    setBusy(false);
  };

  return (
    <section className="sync-card" aria-labelledby="account-title">
      <div className="sync-card-head">
        <span className="sync-card-icon">
          <UserRound size={18} />
        </span>
        <div>
          <span className="eyebrow">Votre compte</span>
          <h2 id="account-title">Progression enregistrée dans votre compte</h2>
          <p>
            Votre progression est liée à votre compte : labs terminés, leçons, tickets, salles et
            scores. Connectez-vous avec le même e-mail sur un autre appareil pour la retrouver.
          </p>
        </div>
      </div>

      <div className="sync-connected">
        <div className="sync-code-row">
          <div>
            <span className="sync-label">Compte connecté</span>
            <div className="account-identity">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              {user.isAdmin && (
                <span className="account-role">
                  <ShieldCheck size={12} /> Administrateur
                </span>
              )}
            </div>
            {created && <span className="account-since">Membre depuis le {created}</span>}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void logout()}
          >
            <LogOut size={14} /> Se déconnecter
          </button>
        </div>

        <div className={`sync-status sync-status-${saveStatus}`} role="status">
          {saveStatus === 'saved' && (
            <>
              <Cloud size={14} /> Enregistré dans la base de données
            </>
          )}
          {(saveStatus === 'saving' || saveStatus === 'loading') && (
            <>
              <RefreshCw size={14} className="spin" />
              {saveStatus === 'loading'
                ? 'Chargement de votre progression…'
                : 'Enregistrement…'}
            </>
          )}
          {saveStatus === 'error' && (
            <>
              <CloudOff size={14} /> {errorMessage}
            </>
          )}
          {saveStatus === 'off' && (
            <>
              <CloudOff size={14} /> Progression non synchronisée
            </>
          )}
        </div>

        <div className="sync-actions">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={handleSyncNow}
            disabled={busy || saveStatus === 'loading' || saveStatus === 'saving'}
          >
            <RefreshCw size={14} /> Synchroniser maintenant
          </button>
        </div>
      </div>
    </section>
  );
}
