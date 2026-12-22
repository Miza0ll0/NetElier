import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { authFetch } from '../lib/firebase';

interface AdminUserRow {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  labs: number;
  lessons: number;
  tickets: number;
  cyberRooms: number;
  quizBest: number;
  progressUpdatedAt: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Accès refusé. Cette page est réservée à l'administrateur.",
  unauthenticated: 'Votre session a expiré. Déconnectez-vous puis reconnectez-vous.',
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Netlify, puis redéployez le site.",
  sync_unavailable: 'Impossible de charger les comptes pour le moment. Réessayez dans un instant.',
  server_error: 'La base de données a renvoyé une erreur. Réessayez dans un instant.',
  firebase_not_configured:
    "L'authentification Firebase n'est pas configurée sur le site. Ajoutez les variables VITE_FIREBASE_… dans Netlify, puis redéployez.",
  auth_unavailable: "Le service d'authentification ne répond pas pour le moment. Réessayez dans un instant.",
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Jamais';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Admin() {
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin-users', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        setError(res.status === 503 ? 'database_not_configured' : 'sync_unavailable');
        setLoading(false);
        return;
      }
      if (!res.ok) {
        const code = (payload as { error?: string } | null)?.error;
        setError(code && ERROR_MESSAGES[code] ? code : 'sync_unavailable');
        setLoading(false);
        return;
      }
      const list = (payload as { users?: AdminUserRow[] }).users;
      setUsers(Array.isArray(list) ? list : []);
    } catch {
      setError('sync_unavailable');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.isAdmin) void load();
  }, [user?.isAdmin, load]);

  if (!user?.isAdmin) {
    return (
      <div className="page">
        <div className="admin-denied">
          <ShieldCheck size={22} />
          <div>
            <h1>Accès réservé à l’administrateur</h1>
            <p>
              Cette page liste les comptes créés sur le site et leur progression. Votre compte n’a
              pas ce droit.
            </p>
            <Link to="/" className="btn btn-ghost btn-small">
              Retour à l’accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const errorText = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.sync_unavailable) : null;

  return (
    <div className="page admin-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Administration</span>
          <h1>Utilisateurs inscrits.</h1>
          <p>
            Chaque personne qui a créé un compte sur le site apparaît ici, avec sa progression
            enregistrée dans la base de données.
          </p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Actualiser
          </button>
        </div>
      </header>

      {errorText && (
        <div className="auth-error admin-error" role="alert">
          <AlertTriangle size={14} />
          <span>{errorText}</span>
        </div>
      )}

      {!users && loading && !errorText && (
        <div className="admin-loading">
          <RefreshCw size={16} className="spin" /> Chargement des comptes…
        </div>
      )}

      {users && (
        <>
          <div className="path-overview admin-summary">
            <div className="path-overview-item">
              <span className="path-overview-icon">
                <Users size={17} />
              </span>
              <div>
                <strong>{users.length}</strong>
                <span>{users.length > 1 ? 'comptes créés' : 'compte créé'}</span>
              </div>
            </div>
            <div className="path-overview-item">
              <span className="path-overview-icon violet">
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>{users.filter((row) => row.isAdmin).length}</strong>
                <span>administrateur(s)</span>
              </div>
            </div>
            <div className="path-overview-item">
              <span className="path-overview-icon cyan">
                <RefreshCw size={17} />
              </span>
              <div>
                <strong>{users.filter((row) => row.lastLoginAt).length}</strong>
                <span>comptes déjà connectés</span>
              </div>
            </div>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Rôle</th>
                  <th>Inscription</th>
                  <th>Dernière connexion</th>
                  <th>Labs</th>
                  <th>Leçons</th>
                  <th>Tickets</th>
                  <th>Salles</th>
                  <th>Progression mise à jour</th>
                </tr>
              </thead>
              <tbody>
                {users.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-user">
                        <strong>{row.name}</strong>
                        <span>{row.email}</span>
                      </div>
                    </td>
                    <td>
                      {row.isAdmin ? (
                        <span className="admin-badge admin-badge-admin">
                          <ShieldCheck size={12} /> Admin
                        </span>
                      ) : (
                        <span className="admin-badge">Utilisateur</span>
                      )}
                    </td>
                    <td>{formatDate(row.createdAt)}</td>
                    <td>{formatDateTime(row.lastLoginAt)}</td>
                    <td>{row.labs}</td>
                    <td>{row.lessons}</td>
                    <td>{row.tickets}</td>
                    <td>{row.cyberRooms}</td>
                    <td>{formatDateTime(row.progressUpdatedAt)}</td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={9} className="admin-empty">
                      Aucun compte pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
