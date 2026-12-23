import { useState, type ReactNode } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { useInstallPrompt } from '../lib/install';

type Variant = 'full' | 'compact' | 'banner';

interface InstallAppButtonProps {
  variant?: Variant;
  className?: string;
}

export default function InstallAppButton({
  variant = 'full',
  className = '',
}: InstallAppButtonProps) {
  const { isInstalled, canInstall, isIOS, promptInstall } = useInstallPrompt();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
      return;
    }
    setModalOpen(true);
  };

  const modal: ReactNode = modalOpen ? (
    <div
      className="install-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Installer Netelier"
      onClick={() => setModalOpen(false)}
    >
      <div className="install-modal" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="install-modal-close"
          onClick={() => setModalOpen(false)}
          aria-label="Fermer"
        >
          <X size={16} />
        </button>
        <div className="install-modal-icon">
          <Smartphone size={22} />
        </div>
        <h3 className="install-modal-title">Installer Netelier</h3>
        {isIOS ? (
          <>
            <p className="install-modal-text">
              Sur iPhone ou iPad (Safari), l’installation se fait en deux étapes :
            </p>
            <ol className="install-modal-steps">
              <li>
                <span className="install-step-icon">
                  <Share2 size={15} />
                </span>
                <span>Appuie sur le bouton <strong>Partager</strong>.</span>
              </li>
              <li>
                <span className="install-step-icon">
                  <Download size={15} />
                </span>
                <span>Choisis <strong>Sur l’écran d’accueil</strong>.</span>
              </li>
            </ol>
          </>
        ) : (
          <p className="install-modal-text">
            Utilise le menu de ton navigateur, puis choisis « Installer l’application » ou « Ajouter
            à l’écran d’accueil ».
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => setModalOpen(false)}
        >
          Compris
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'banner') {
    return (
      <>
        <div className={`install-banner ${className}`.trim()}>
          <div className="install-banner-copy">
            <span className="install-banner-icon">
              <Smartphone size={18} />
            </span>
            <div>
              <strong>Tu es sur mobile ?</strong>
              <span>Installer Netelier pour y accéder plus vite</span>
            </div>
          </div>
          <button type="button" className="btn btn-install btn-small" onClick={handleClick}>
            <Download size={14} />
            Installer l’app
          </button>
        </div>
        {modal}
      </>
    );
  }

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          className={`btn btn-install-ghost btn-small install-compact ${className}`.trim()}
          onClick={handleClick}
          aria-label="Installer l'application"
        >
          <Download size={14} />
          <span>Installer</span>
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`btn btn-install ${className}`.trim()}
        onClick={handleClick}
      >
        <Download size={16} />
        Installer l’app
      </button>
      {modal}
    </>
  );
}