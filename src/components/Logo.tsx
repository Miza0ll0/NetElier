import { useId } from 'react';
import { Link } from 'react-router-dom';

export function LogoMark({ size = 38 }: { size?: number }) {
  const rawId = useId();
  const gradientId = `logo-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b8f135" />
          <stop offset="1" stopColor="#2dd4bf" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="#0d1524" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" fill="none" stroke="rgba(184,241,53,0.3)" strokeWidth="1.5" />
      <path
        d="M12 14h16M12 26h16M15 14v12M25 14v12"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="12" cy="14" r="3.5" fill="#2dd4bf" />
      <circle cx="28" cy="26" r="3.5" fill="#b8f135" />
      <circle cx="15" cy="26" r="2.3" fill="#0d1524" stroke="#2dd4bf" strokeWidth="1.6" />
      <circle cx="25" cy="14" r="2.3" fill="#0d1524" stroke="#b8f135" strokeWidth="1.6" />
    </svg>
  );
}

export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="brand" onClick={onClick} aria-label="Netelier — accueil">
      <LogoMark />
      <span className="brand-text">
        <strong>
          Netelier<span className="brand-dot">.</span>
        </strong>
        <small>L'atelier réseau</small>
      </span>
    </Link>
  );
}
