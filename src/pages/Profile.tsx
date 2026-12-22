import { useState, type FormEvent } from 'react';
import { AlertTriangle, RefreshCw, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { authFetch } from '../lib/firebase';
import { getFirebaseAuth } from '../lib/firebase';
import { updateProfile } from 'firebase/auth';

export default function Profile() {
  const { user, logout, retry } = useAuth();
  const progress = useProgress();
  const { resetProgress, saveStatus, streakCount, lastActiveDate } = progress;
  const [name, setName] = useState(user?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const created = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const auth = getFirebaseAuth();
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, { displayName: name.trim() });
      }
      const res = await authFetch('/api/auth', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) {
        setError('sync_unavailable');
        return;
      }
      await retry();
      setSuccess('Nom mis à jour.');
    } catch {
      setError('sync_unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleResetProgress = async () => {
    if (!window.confirm('Réinitialiser toute votre progression ?')) return;
    if (!window.confirm('Cette action est définitive. Confirmer ?')) return;
    setBusy(true);
    setError(null);
    try {
      await resetProgress();
      setSuccess('Progression réinitialisée.');
    } catch {
      setError('sync_unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Supprimer votre compte et toute votre progression ?')) return;
    if (!window.confirm('Cette action est définitive. Confirmer ?')) return;
    setBusy(true);
    setError(null);
    try {
      const auth = getFirebaseAuth();
      const uid = auth?.currentUser?.uid;
      if (!uid) {
        setError('unauthenticated');
        return;
      }
      const res = await authFetch('/api/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ uid }),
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
      await logout();
    } catch {
      setError('sync_unavailable');
    } finally {
      setBusy(false);
    }
  };

  const labsDone = Object.keys(progress.labs).length;
  const ticketsDone = Object.keys(progress.tickets).length;
  const lessonsDone = Object.keys(progress.lessons).length;
  const cyberDone = Object.keys(progress.cyberRooms).length;
  const badges = [
    { id: 'first-lab', label: 'Premier lab terminé', earned: labsDone >= 1 },
    { id: 'ten-tickets', label: '10 tickets résolus', earned: ticketsDone >= 10 },
    { id: 'perfect-quiz', label: 'Score parfait au quiz', earned: progress.quizBest > 0 && progress.quizBest === progress.quizTotal },
    { id: 'cyber-explorer', label: 'Explorateur cyber', earned: cyberDone >= 1 },
    { id: 'first-lesson', label: 'Première leçon terminée', earned: lessonsDone >= 1 },
  ];
  const xp =
    labsDone * 10 + ticketsDone * 15 + lessonsDone * 5 + cyberDone * 20 + progress.quizBest * 5 + progress.subnetCorrect * 2;

  if (!user) return null;

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Mon profil</span>
          <h1>Votre compte.</h1>
          <p>Gérez vos informations et votre progression.</p>
        </div>
      </header>

      {error && (
        <div className="auth-error" role="alert">
          <AlertTriangle size={14} />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="auth-success" role="status">
          <ShieldCheck size={14} />
          <span>{success}</span>
        </div>
      )}

      <section className="sync-card">
        <div className="sync-card-head">
          <span className="sync-card-icon">
            <UserRound size={18} />
          </span>
          <div>
            <span className="eyebrow">Informations</span>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
            {created && <span className="account-since">Membre depuis le {created}</span>}
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSaveName}>
          <label className="auth-field">
            <span>Nom affiché</span>
            <div className="auth-input-wrap">
              <UserRound size={15} />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
            </div>
          </label>
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? <RefreshCw size={15} className="spin" /> : null}
            Enregistrer le nom
          </button>
        </form>
      </section>

      <section className="sync-card" style={{ marginTop: 16 }}>
        <div className="sync-card-head">
          <span className="sync-card-icon">
            <ShieldCheck size={18} />
          </span>
          <div>
            <span className="eyebrow">Gamification</span>
            <h2>XP, badges et série</h2>
            <p>
              XP : {xp} · Série : {streakCount} jour{streakCount > 1 ? 's' : ''}
              {lastActiveDate ? ` (dernière activité ${lastActiveDate})` : ''}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {badges.map((badge) => (
            <span
              key={badge.id}
              className={`admin-badge ${badge.earned ? 'admin-badge-admin' : ''}`}
              style={{ opacity: badge.earned ? 1 : 0.45 }}
            >
              {badge.label}
            </span>
          ))}
        </div>
      </section>

      <section className="sync-card" style={{ marginTop: 16 }}>
        <div className="sync-card-head">
          <span className="sync-card-icon">
            <RefreshCw size={18} />
          </span>
          <div>
            <span className="eyebrow">Progression</span>
            <h2>Réinitialiser</h2>
            <p>Efface tous les labs, leçons, tickets, salles et scores.</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-full"
          onClick={() => void handleResetProgress()}
          disabled={busy || saveStatus === 'saving' || saveStatus === 'loading'}
        >
          <RefreshCw size={15} /> Réinitialiser ma progression
        </button>
      </section>

      <section className="sync-card" style={{ marginTop: 16 }}>
        <div className="sync-card-head">
          <span className="sync-card-icon">
            <Trash2 size={18} />
          </span>
          <div>
            <span className="eyebrow">Compte</span>
            <h2>Supprimer mon compte</h2>
            <p>Supprime votre compte et votre progression. Action définitive.</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-full"
          onClick={() => void handleDeleteAccount()}
          disabled={busy}
        >
          <Trash2 size={15} /> Supprimer mon compte
        </button>
      </section>
    </div>
  );
}