import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, Trophy } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { authFetch } from '../lib/firebase';

interface LeaderboardRow {
  name: string;
  labs: number;
  tickets: number;
  quizBest: number;
  cyberRooms: number;
}

export default function Leaderboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/leaderboard', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        setError('sync_unavailable');
        setLoading(false);
        return;
      }
      const payload = (await res.json()) as { users?: LeaderboardRow[] };
      setRows(Array.isArray(payload.users) ? payload.users : []);
    } catch {
      setError('sync_unavailable');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Classement</span>
          <h1>Top 10 des apprenants.</h1>
          <p>Classement basé sur les labs, tickets et scores au quiz.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Actualiser
        </button>
      </header>

      {error && (
        <div className="auth-error" role="alert">
          <AlertTriangle size={14} />
          <span>{error}</span>
        </div>
      )}

      {rows && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Rang</th>
                <th>Nom</th>
                <th>Labs</th>
                <th>Tickets</th>
                <th>Quiz</th>
                <th>Salles cyber</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.name}-${index}`}>
                  <td>
                    <strong>{index + 1}</strong>
                    {index === 0 && <Trophy size={14} style={{ marginLeft: 6, color: '#fbbf24' }} />}
                  </td>
                  <td>{row.name}</td>
                  <td>{row.labs}</td>
                  <td>{row.tickets}</td>
                  <td>{row.quizBest}</td>
                  <td>{row.cyberRooms}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    Aucun utilisateur pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}