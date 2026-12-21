import { useState, type FormEvent } from 'react';
import { Check, Cloud, CloudOff, Copy, Database, KeyRound, RefreshCw } from 'lucide-react';
import { formatSyncCode, useProgress } from '../lib/progress';

const ERROR_MESSAGES: Record<string, string> = {
  database_not_configured:
    "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Netlify, puis redéployez le site.",
  not_found: "Aucune sauvegarde trouvée pour ce code. Vérifiez les 8 caractères.",
  invalid_code: 'Ce code est invalide. Il contient 8 caractères (lettres et chiffres).',
  sync_unavailable: 'Synchronisation impossible pour le moment. Réessayez dans un instant.',
  server_error: 'La base de données a renvoyé une erreur. Réessayez dans un instant.',
};

export default function ProgressSync() {
  const {
    syncCode,
    syncStatus,
    syncError,
    createSyncCode,
    connectSyncCode,
    disconnectSync,
    syncNow,
  } = useProgress();
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const errorMessage = syncError
    ? (ERROR_MESSAGES[syncError] ?? ERROR_MESSAGES.sync_unavailable)
    : null;

  const handleCreate = async () => {
    setBusy(true);
    await createSyncCode();
    setBusy(false);
  };

  const handleConnect = async (event: FormEvent) => {
    event.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true);
    const ok = await connectSyncCode(input);
    setBusy(false);
    if (ok) setInput('');
  };

  const handleSyncNow = async () => {
    if (busy) return;
    setBusy(true);
    await syncNow();
    setBusy(false);
  };

  const handleCopy = async () => {
    if (!syncCode) return;
    try {
      await navigator.clipboard.writeText(formatSyncCode(syncCode));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Le presse-papiers peut être refusé par le navigateur.
    }
  };

  return (
    <section className="sync-card" aria-labelledby="sync-title">
      <div className="sync-card-head">
        <span className="sync-card-icon">
          <Database size={18} />
        </span>
        <div>
          <span className="eyebrow">Base de données</span>
          <h2 id="sync-title">Sauvegarde en ligne de la progression</h2>
          <p>
            Votre progression reste enregistrée dans ce navigateur. Avec un code de sauvegarde, elle
            est aussi rangée dans la base de données du site. Saisissez le même code sur un autre
            appareil pour retrouver vos labs, vos tickets, vos salles et vos leçons.
          </p>
        </div>
      </div>

      {syncCode ? (
        <div className="sync-connected">
          <div className="sync-code-row">
            <div>
              <span className="sync-label">Votre code de sauvegarde</span>
              <code className="sync-code">{formatSyncCode(syncCode)}</code>
            </div>
            <button type="button" className="btn btn-ghost btn-small" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>

          <div className={`sync-status sync-status-${syncStatus}`} role="status">
            {syncStatus === 'saved' && (
              <>
                <Cloud size={14} /> Enregistré dans la base de données
              </>
            )}
            {(syncStatus === 'saving' || syncStatus === 'loading') && (
              <>
                <RefreshCw size={14} className="spin" />
                {syncStatus === 'loading' ? 'Chargement de la sauvegarde…' : 'Enregistrement…'}
              </>
            )}
            {syncStatus === 'error' && (
              <>
                <CloudOff size={14} /> {errorMessage}
              </>
            )}
          </div>

          <div className="sync-actions">
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={handleSyncNow}
              disabled={busy || syncStatus === 'loading' || syncStatus === 'saving'}
            >
              <RefreshCw size={14} /> Synchroniser maintenant
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={disconnectSync} disabled={busy}>
              <KeyRound size={14} /> Retirer ce code de cet appareil
            </button>
          </div>

          <form className="sync-form" onSubmit={handleConnect}>
            <input
              type="text"
              className="sync-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Utiliser un autre code (ex. K7M2-Q9XD)"
              aria-label="Autre code de sauvegarde"
              maxLength={12}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className="btn btn-ghost btn-small"
              disabled={busy || !input.trim()}
            >
              Charger ce code
            </button>
          </form>
        </div>
      ) : (
        <div className="sync-disconnected">
          <div className="sync-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={handleCreate} disabled={busy}>
              <Database size={14} /> Créer mon code de sauvegarde
            </button>
          </div>

          <form className="sync-form" onSubmit={handleConnect}>
            <input
              type="text"
              className="sync-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="J'ai déjà un code (ex. K7M2-Q9XD)"
              aria-label="Code de sauvegarde existant"
              maxLength={12}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className="btn btn-ghost btn-small"
              disabled={busy || !input.trim()}
            >
              Utiliser ce code
            </button>
          </form>

          {errorMessage && (
            <div className="sync-status sync-status-error" role="alert">
              <CloudOff size={14} /> {errorMessage}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
