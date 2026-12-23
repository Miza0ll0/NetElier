import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  HelpCircle,
  Network,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { formatCertificateDate, type CertificateData } from '../lib/certificate';

type VerifyState = 'loading' | 'ok' | 'not_found' | 'error';

export default function VerifyCertificatePage() {
  const { code = '' } = useParams();
  const normalized = code.trim().toUpperCase();
  const [state, setState] = useState<VerifyState>('loading');
  const [certificate, setCertificate] = useState<CertificateData | null>(null);

  const load = useCallback(async () => {
    if (!normalized) {
      setState('not_found');
      return;
    }
    setState('loading');
    try {
      const res = await fetch(
        `/api/verify-certificate?code=${encodeURIComponent(normalized)}`,
        { headers: { Accept: 'application/json' }, cache: 'no-store' },
      );
      if (res.status === 404 || res.status === 400) {
        setCertificate(null);
        setState('not_found');
        return;
      }
      if (!res.ok) {
        setState('error');
        return;
      }
      const payload = (await res.json()) as {
        verified?: boolean;
        certificate?: CertificateData;
      };
      if (!payload?.verified || !payload.certificate) {
        setCertificate(null);
        setState('not_found');
        return;
      }
      setCertificate(payload.certificate);
      setState('ok');
    } catch {
      setState('error');
    }
  }, [normalized]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = certificate
    ? (() => {
        const m = certificate.metrics;
        const quiz =
          m.quizAttempts > 0 && m.quizTotal > 0 ? `${m.quizBest}/${m.quizTotal}` : '—';
        return [
          { icon: BookOpen, label: 'Leçons complétées', value: String(m.lessons) },
          { icon: Wrench, label: 'Tickets résolus', value: String(m.tickets) },
          { icon: Network, label: 'Salles terminées', value: String(m.rooms) },
          { icon: HelpCircle, label: 'Quiz réussi', value: quiz },
          { icon: Clock, label: 'Heures de pratique', value: certificate.trainingHoursLabel },
        ];
      })()
    : [];

  return (
    <div className="verify-page">
      <div className="verify-glow verify-glow-a" aria-hidden="true" />
      <div className="verify-glow verify-glow-b" aria-hidden="true" />

      <header className="verify-topbar">
        <Link to="/" className="verify-brand" aria-label="Netelier — accueil">
          <LogoMark size={36} />
          <span className="verify-brand-text">
            <strong>
              Netelier<span>.</span>
            </strong>
            <small>L'atelier réseau</small>
          </span>
        </Link>
        <Link to="/" className="btn btn-ghost btn-small">
          <ArrowLeft size={14} /> Retour au site
        </Link>
      </header>

      <main className="verify-main">
        {state === 'loading' && (
          <section className="verify-card verify-card-state" aria-live="polite">
            <RefreshCw size={22} className="spin" />
            <p>Vérification du certificat…</p>
          </section>
        )}

        {state === 'not_found' && (
          <section className="verify-card verify-card-state">
            <span className="verify-state-icon error">
              <AlertTriangle size={26} />
            </span>
            <span className="eyebrow">Vérification publique</span>
            <h1>Certificat introuvable</h1>
            <p>
              Aucun certificat Netelier ne correspond au code{' '}
              <code>{normalized || '—'}</code>. Vérifiez le code ou le lien, puis réessayez.
            </p>
            <Link to="/" className="btn btn-ghost btn-small">
              <ArrowLeft size={14} /> Retour à Netelier
            </Link>
          </section>
        )}

        {state === 'error' && (
          <section className="verify-card verify-card-state" role="alert">
            <span className="verify-state-icon">
              <AlertTriangle size={26} />
            </span>
            <h1>Vérification indisponible</h1>
            <p>
              Le service de vérification ne répond pas pour le moment. Réessayez dans un instant.
            </p>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()}>
              <RefreshCw size={14} /> Réessayer
            </button>
          </section>
        )}

        {state === 'ok' && certificate && (
          <section className="verify-card">
            <div className="verify-badge">
              <ShieldCheck size={18} /> Certificat authentique vérifié
            </div>

            <span className="verify-eyebrow">Certificat de Compétences · Netelier</span>
            <h1>{certificate.name}</h1>
            <p className="verify-lede">
              a complété le parcours pratique Netelier et obtenu son certificat le{' '}
              <strong>{formatCertificateDate(certificate.issuedAt)}</strong>.
            </p>

            <div className="verify-code-row">
              <span>N° de certificat</span>
              <strong>{certificate.code}</strong>
            </div>

            <div className="verify-metrics">
              {metrics.map((metric) => (
                <div className="verify-metric" key={metric.label}>
                  <metric.icon size={18} />
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                </div>
              ))}
            </div>

            <div className="verify-details">
              <div className="verify-detail">
                <span>Date d'obtention</span>
                <strong>{formatCertificateDate(certificate.issuedAt)}</strong>
              </div>
              <div className="verify-detail">
                <span>Temps de formation</span>
                <strong>{certificate.trainingTimeLabel}</strong>
              </div>
              <div className="verify-detail">
                <span>Score au quiz</span>
                <strong>
                  {certificate.metrics.quizAttempts > 0 && certificate.metrics.quizTotal > 0
                    ? `${certificate.metrics.quizBest}/${certificate.metrics.quizTotal}`
                    : '—'}
                </strong>
              </div>
              <div className="verify-detail">
                <span>Laboratoires validés</span>
                <strong>{certificate.metrics.labs}</strong>
              </div>
            </div>

            <div className="verify-actions">
              <Link to="/" className="btn btn-primary btn-small">
                Découvrir Netelier <ArrowRight size={14} />
              </Link>
            </div>

            <p className="verify-note">
              <CalendarDays size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              Page de vérification publique Netelier. Aucune donnée personnelle sensible n'est
              affichée.
            </p>
          </section>
        )}
      </main>

      <footer className="verify-footer">
        Netelier · L'atelier réseau — Vérification publique des certificats
      </footer>
    </div>
  );
}
