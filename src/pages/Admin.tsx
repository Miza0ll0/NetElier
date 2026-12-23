import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, Award, Download, RefreshCw, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { authFetch } from '../lib/firebase';
import CertificateModal from '../components/CertificateModal';

interface AdminUserRow {
  id: number;
  firebaseUid: string | null;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  totalActiveSeconds: number;
  lastSeenAt: string | null;
  lastPath: string | null;
  labs: number;
  lessons: number;
  tickets: number;
  cyberRooms: number;
  quizBest: number;
  progressUpdatedAt: string | null;
}

interface AdminActivityEvent {
  id: number;
  eventType: string;
  resource: string | null;
  durationSeconds: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const EVENT_LABELS: Record<string, string> = {
  lesson_opened: 'Leçon ouverte',
  lesson_completed: 'Leçon terminée',
  quiz_attempt: 'Tentative de quiz',
  ticket_solved: 'Ticket résolu',
  certificate_downloaded: 'Certificat téléchargé',
};

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Accès refusé. Cette page est réservée à l'administrateur.",
  unauthenticated: 'Votre session a expiré. Déconnectez-vous puis reconnectez-vous.',
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Vercel, puis redéployez le site.",
  sync_unavailable: 'Impossible de charger les comptes pour le moment. Réessayez dans un instant.',
  server_error: 'La base de données a renvoyé une erreur. Réessayez dans un instant.',
  cannot_delete_self: 'Vous ne pouvez pas supprimer votre propre compte.',
  not_found: 'Utilisateur introuvable.',
  invalid_id: 'Identifiant invalide.',
  firebase_not_configured:
    "L'authentification Firebase n'est pas configurée sur le site. Ajoutez les variables VITE_FIREBASE_… dans Vercel, puis redéployez.",
  auth_unavailable: "Le service d'authentification ne répond pas pour le moment. Réessayez dans un instant.",
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${hours}h ${minutes}m`;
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
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'lastLoginAt' | 'quizBest'>('lastLoginAt');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [activityUser, setActivityUser] = useState<AdminUserRow | null>(null);
  const [certificateUser, setCertificateUser] = useState<AdminUserRow | null>(null);
  const [activityEvents, setActivityEvents] = useState<AdminActivityEvent[] | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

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

  const openActivity = useCallback(async (row: AdminUserRow) => {
    setActivityUser(row);
    setActivityEvents(null);
    setActivityError(null);
    setActivityLoading(true);
    try {
      const res = await authFetch(`/api/admin-users?activityFor=${row.id}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        setActivityError('sync_unavailable');
        setActivityLoading(false);
        return;
      }
      const payload = (await res.json()) as { events?: AdminActivityEvent[] };
      setActivityEvents(Array.isArray(payload?.events) ? payload.events : []);
    } catch {
      setActivityError('sync_unavailable');
    }
    setActivityLoading(false);
  }, []);

  const closeActivity = useCallback(() => {
    setActivityUser(null);
    setActivityEvents(null);
    setActivityError(null);
    setActivityLoading(false);
  }, []);

  const filteredUsers = (users ?? [])
    .filter((row) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return row.name.toLowerCase().includes(q) || row.email.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'quizBest') return b.quizBest - a.quizBest;
      const ta = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
      const tb = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
      return tb - ta;
    });

  const exportCsv = () => {
    if (!users || users.length === 0) return;
    const header = [
      'id',
      'name',
      'email',
      'isAdmin',
      'createdAt',
      'lastLoginAt',
      'totalActiveSeconds',
      'lastPath',
      'lastSeenAt',
      'labs',
      'lessons',
      'tickets',
      'cyberRooms',
      'quizBest',
    ];
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [header.join(',')];
    filteredUsers.forEach((row) => {
      lines.push(
        [
          row.id,
          row.name,
          row.email,
          row.isAdmin,
          row.createdAt,
          row.lastLoginAt,
          row.totalActiveSeconds,
          row.lastPath,
          row.lastSeenAt,
          row.labs,
          row.lessons,
          row.tickets,
          row.cyberRooms,
          row.quizBest,
        ]
          .map(escape)
          .join(','),
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'utilisateurs-netelier.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteUser = async (id: number, firebaseUid: string | null) => {
    if (!window.confirm('Supprimer cet utilisateur et toute sa progression ?')) return;
    setDeletingId(id);
    setError(null);
    try {
      const res = await authFetch('/api/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ uid: firebaseUid ?? undefined, id }),
      });
      if (!res.ok) {
        let code = 'sync_unavailable';
        try {
          const payload = (await res.json()) as { error?: string };
          if (payload?.error) code = payload.error;
        } catch {
          // ignore
        }
        setError(code);
        return;
      }
      setUsers((prev) => (prev ? prev.filter((row) => row.id !== id) : prev));
    } catch {
      setError('sync_unavailable');
    } finally {
      setDeletingId(null);
    }
  };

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
        <div className="admin-head-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="search"
            placeholder="Rechercher nom ou e-mail"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line-strong)', background: 'rgba(8,13,22,0.55)', color: '#eef5ff', minWidth: 200 }}
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'lastLoginAt' | 'quizBest')}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line-strong)', background: 'rgba(8,13,22,0.55)', color: '#eef5ff' }}
          >
            <option value="lastLoginAt">Dernière connexion</option>
            <option value="quizBest">Meilleur score quiz</option>
          </select>
          <button type="button" className="btn btn-ghost btn-small" onClick={exportCsv} disabled={!users || users.length === 0}>
            <Download size={14} /> Exporter CSV
          </button>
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
                  <th>Temps total</th>
                  <th>Dernière page</th>
                  <th>Dernière activité</th>
                  <th>Labs</th>
                  <th>Leçons</th>
                  <th>Tickets</th>
                  <th>Salles</th>
                  <th>Quiz</th>
                  <th>Progression mise à jour</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((row) => (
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
                    <td>{formatDuration(row.totalActiveSeconds)}</td>
                    <td>{row.lastPath ?? '—'}</td>
                    <td>{formatDateTime(row.lastSeenAt)}</td>
                    <td>{row.labs}</td>
                    <td>{row.lessons}</td>
                    <td>{row.tickets}</td>
                    <td>{row.cyberRooms}</td>
                    <td>{row.quizBest}</td>
                    <td>{formatDateTime(row.progressUpdatedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => void openActivity(row)}
                          title="Voir l'activité"
                        >
                          <Activity size={13} /> Voir l'activité
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => setCertificateUser(row)}
                          title="Aperçu et téléchargement du certificat"
                        >
                          <Award size={13} /> Certificat
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => void deleteUser(row.id, row.firebaseUid)}
                          disabled={deletingId === row.id || row.id === user?.id}
                          title="Supprimer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={14} className="admin-empty">
                      Aucun compte pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activityUser && (
        <div className="activity-drawer-layer">
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Fermer l'activité"
            onClick={closeActivity}
          />
          <aside
            className="activity-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Activité de ${activityUser.name}`}
          >
            <header className="activity-drawer-head">
              <div>
                <span className="eyebrow">Activité</span>
                <h2>{activityUser.name}</h2>
                <p>
                  {activityUser.email} · Temps total : {formatDuration(activityUser.totalActiveSeconds)}
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={closeActivity} aria-label="Fermer">
                <X size={18} />
              </button>
            </header>
            <div className="activity-drawer-body">
              {activityLoading && <p className="activity-empty">Chargement des événements…</p>}
              {activityError && !activityLoading && (
                <p className="activity-empty">Impossible de charger l'activité pour le moment.</p>
              )}
              {activityEvents && !activityLoading && activityEvents.length === 0 && (
                <p className="activity-empty">Aucun événement enregistré pour ce compte.</p>
              )}
              {activityEvents &&
                !activityLoading &&
                activityEvents.map((event) => (
                  <div className="activity-event" key={event.id}>
                    <div className="activity-event-top">
                      <strong>{EVENT_LABELS[event.eventType] ?? event.eventType}</strong>
                      <span>{formatDateTime(event.createdAt)}</span>
                    </div>
                    <span className="activity-event-resource">{event.resource ?? '—'}</span>
                  </div>
                ))}
            </div>
          </aside>
        </div>
      )}

      {certificateUser && (
        <CertificateModal
          userId={certificateUser.id}
          name={certificateUser.name}
          onClose={() => setCertificateUser(null)}
        />
      )}
    </div>
  );
}
