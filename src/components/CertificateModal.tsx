import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CertificateApiError,
  downloadCertificatePdf,
  fetchCertificate,
  renderCertificatePreview,
  type CertificateData,
} from '../lib/certificate';

interface CertificateModalProps {
  userId?: number;
  name?: string;
  onClose: () => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  certificate_locked:
    'Le certificat se débloque quand tous les labs du parcours sont terminés.',
  not_found: 'Compte introuvable.',
  forbidden: "Vous n'avez pas accès à ce certificat.",
  unauthenticated: 'Votre session a expiré. Reconnectez-vous puis réessayez.',
  database_not_configured: "La base de données n'est pas encore activée.",
  server_error: 'Le serveur a rencontré une erreur. Réessayez dans un instant.',
  sync_unavailable: 'Impossible de générer le certificat pour le moment. Réessayez.',
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // On tente l'ancienne méthode ci-dessous.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

type TiltStyle = CSSProperties & Record<'--glare-x' | '--glare-y' | '--glare-o', string>;

export default function CertificateModal({ userId, name, onClose }: CertificateModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCertificate(null);
    setPreviewUrl(null);
    setPreviewError(false);
    setDownloadError(null);
    setCopyError(false);
    setCopied(false);

    try {
      const result = await fetchCertificate(userId);
      setCertificate(result.certificate);
      setIsPreview(result.preview);
      setLoading(false);
      try {
        const url = await renderCertificatePreview(result.certificate);
        setPreviewUrl(url);
      } catch {
        setPreviewError(true);
      }
    } catch (err) {
      setError(err instanceof CertificateApiError ? err.code : 'sync_unavailable');
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const handleMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    setTilt({
      rx: (0.5 - py) * 9,
      ry: (px - 0.5) * 11,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const handleDownload = async () => {
    if (!certificate || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadCertificatePdf(certificate);
    } catch {
      setDownloadError('download_failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!certificate) return;
    setCopyError(false);
    const ok = await copyText(certificate.verificationUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      setCopyError(true);
    }
  };

  const handleLinkedIn = () => {
    if (!certificate) return;
    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
      certificate.verificationUrl,
    )}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  const cardStyle: TiltStyle = {
    transform: tilt.active
      ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.01)`
      : 'rotateX(0deg) rotateY(0deg) scale(1)',
    '--glare-x': `${tilt.gx}%`,
    '--glare-y': `${tilt.gy}%`,
    '--glare-o': tilt.active ? '1' : '0',
  };

  const actionError = copyError
    ? `La copie a échoué. Copiez le lien manuellement : ${certificate?.verificationUrl ?? ''}`
    : downloadError
      ? 'La génération du PDF a échoué. Réessayez.'
      : null;

  return (
    <div className="cert-modal-layer">
      <button
        type="button"
        className="cert-modal-backdrop"
        aria-label="Fermer l'aperçu du certificat"
        onClick={onClose}
      />
      <div
        className="cert-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Aperçu du certificat"
      >
        <header className="cert-modal-head">
          <div>
            <span className="eyebrow">Certificat de compétences</span>
            <h2>{name ? `Aperçu — ${name}` : 'Aperçu avant téléchargement'}</h2>
          </div>
          <button
            type="button"
            className="icon-btn cert-modal-close"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </header>

        <div className="cert-modal-body">
          {loading && (
            <div className="cert-modal-state">
              <RefreshCw size={20} className="spin" />
              <span>Génération du certificat…</span>
            </div>
          )}

          {!loading && error && (
            <div className="cert-modal-state cert-modal-state-error" role="alert">
              <AlertTriangle size={22} />
              <strong>Certificat indisponible</strong>
              <p>{ERROR_MESSAGES[error] ?? ERROR_MESSAGES.sync_unavailable}</p>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()}>
                <RefreshCw size={14} /> Réessayer
              </button>
            </div>
          )}

          {!loading && !error && certificate && (
            <>
              <div className="cert-tilt-scene">
                {previewUrl ? (
                  <div
                    className="cert-tilt-card"
                    style={cardStyle}
                    onMouseMove={handleMove}
                    onMouseLeave={handleLeave}
                  >
                    <img
                      src={previewUrl}
                      alt={`Aperçu du certificat de ${certificate.name}`}
                      draggable={false}
                    />
                    <span className="cert-tilt-glare" aria-hidden="true" />
                  </div>
                ) : previewError ? (
                  <div className="cert-preview-skeleton">
                    <AlertTriangle size={20} />
                    <span>Impossible de générer l'aperçu. Le téléchargement PDF reste disponible.</span>
                  </div>
                ) : (
                  <div className="cert-preview-skeleton">
                    <RefreshCw size={20} className="spin" />
                    <span>Préparation de l'aperçu…</span>
                  </div>
                )}
              </div>

              <div className="cert-modal-meta">
                <div className="cert-modal-code">
                  <span>Numéro unique</span>
                  <strong>{certificate.code}</strong>
                </div>
                <a
                  href={certificate.verifyPath}
                  target="_blank"
                  rel="noreferrer"
                  className="cert-verify-link"
                >
                  <ShieldCheck size={14} /> Page de vérification <ExternalLink size={12} />
                </a>
              </div>

              {isPreview && (
                <p className="cert-preview-note">
                  Aperçu administrateur : la progression de cet apprenant n'est pas encore à 100 %.
                </p>
              )}

              {actionError && (
                <div className="cert-action-error" role="alert">
                  <AlertTriangle size={14} />
                  <span>{actionError}</span>
                </div>
              )}

              <div className="cert-modal-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                >
                  {downloading ? <RefreshCw size={16} className="spin" /> : <Download size={16} />}
                  {downloading ? 'Génération du PDF…' : 'Télécharger le PDF'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void handleCopy()}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Lien copié !' : 'Copier le lien de vérification'}
                </button>
                <button type="button" className="btn cert-btn-linkedin" onClick={handleLinkedIn}>
                  <Share2 size={16} /> Partager sur LinkedIn
                </button>
              </div>

              <p className="cert-modal-hint">
                Survolez le certificat pour l'incliner. Le QR code permet de vérifier son
                authenticité en ligne.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
