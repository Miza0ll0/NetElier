import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LogoMark } from './Logo';
import GithubMark from './GithubMark';

export default function PublicPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="info-page">
      <div className="info-glow info-glow-a" aria-hidden="true" />
      <div className="info-glow info-glow-b" aria-hidden="true" />

      <header className="info-topbar">
        <Link to="/" className="info-brand" aria-label="Netelier — accueil">
          <LogoMark size={36} />
          <span className="info-brand-text">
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

      <main className="info-main">{children}</main>

      <footer className="info-footer">
        <span>Netelier · L'atelier réseau</span>
        <nav className="info-footer-links" aria-label="Informations">
          <Link to="/a-propos">À propos</Link>
          <Link to="/confidentialite">Confidentialité</Link>
          <a
            href="https://github.com/Miza0ll0/NetElier"
            target="_blank"
            rel="noopener noreferrer"
          >
            <GithubMark size={13} /> GitHub
          </a>
        </nav>
      </footer>
    </div>
  );
}
