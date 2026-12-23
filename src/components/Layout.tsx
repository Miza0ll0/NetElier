import { useEffect, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Boxes,
  Cable,
  ChevronRight,
  CircleCheckBig,
  Dumbbell,
  FlaskConical,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trophy,
  UserRound,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { labs } from '../data/labs';
import { tickets } from '../data/tickets';
import { cyberRooms } from '../data/cyber';
import { linuxRooms } from '../data/linuxRooms';
import { getLessonById } from '../data/courses';
import { useProgress } from '../lib/progress';
import { useAuth } from '../lib/auth';
import { useActivityHeartbeat } from '../lib/activity';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number | string; strokeWidth?: number }>;
  match?: string;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/cours', label: 'Cours & labs', icon: GraduationCap },
  { to: '/laboratoires', label: 'Laboratoires', icon: FlaskConical },
  { to: '/linux', label: 'Linux', icon: Terminal },
  { to: '/cybersecurite', label: 'Cybersécurité', icon: ShieldAlert },
  { to: '/depannage', label: 'Dépannage', icon: Wrench },
  { to: '/parcours', label: 'Parcours', icon: RouteIcon },
  { to: '/simulateur', label: 'Simulateur libre', icon: Boxes },
  { to: '/constructeur', label: 'Constructeur réseau', icon: Cable },
  { to: '/entrainement/sous-reseaux', label: 'Entraînement', icon: Dumbbell, match: '/entrainement' },
  { to: '/rangs', label: 'Rangs & défis', icon: Trophy },
  { to: '/classement', label: 'Classement', icon: Trophy },
  { to: '/profil', label: 'Profil', icon: UserRound },
];

const ADMIN_NAV: NavItem = { to: '/admin', label: 'Utilisateurs', icon: Users };

function GithubMark({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function getCrumbs(pathname: string): string[] {
  if (pathname === '/') return ['Accueil'];
  if (pathname === '/laboratoires') return ['Laboratoires'];
  if (pathname.startsWith('/laboratoires/')) {
    const id = decodeURIComponent(pathname.split('/')[2] ?? '');
    const lab = labs.find((item) => item.id === id);
    return ['Laboratoires', lab?.title ?? 'Laboratoire introuvable'];
  }
  if (pathname === '/depannage') return ['Dépannage'];
  if (pathname.startsWith('/depannage/')) {
    const id = decodeURIComponent(pathname.split('/')[2] ?? '');
    const ticket = tickets.find((item) => item.id === id);
    return ['Dépannage', ticket ? `${ticket.number} — ${ticket.title}` : 'Ticket introuvable'];
  }
  if (pathname === '/cybersecurite') return ['Cybersécurité'];
  if (pathname.startsWith('/cybersecurite/')) {
    const id = decodeURIComponent(pathname.split('/')[2] ?? '');
    const room = cyberRooms.find((item) => item.id === id);
    return ['Cybersécurité', room?.title ?? 'Salle introuvable'];
  }
  if (pathname === '/linux') return ['Linux'];
  if (pathname.startsWith('/linux/')) {
    const id = decodeURIComponent(pathname.split('/')[2] ?? '');
    const room = linuxRooms.find((item) => item.id === id);
    return ['Linux', room?.title ?? 'Salle introuvable'];
  }
  if (pathname === '/cours') return ['Cours & labs'];
  if (pathname.startsWith('/cours/')) {
    const id = decodeURIComponent(pathname.split('/')[2] ?? '');
    const found = getLessonById(id);
    return ['Cours & labs', found?.lesson.title ?? 'Leçon introuvable'];
  }
  if (pathname === '/parcours') return ['Parcours'];
  if (pathname === '/admin') return ['Administration', 'Utilisateurs'];
  if (pathname === '/simulateur') return ['Simulateur libre'];
  if (pathname === '/constructeur') return ['Constructeur réseau'];
  if (pathname === '/rangs') return ['Rangs & défis'];
  if (pathname === '/profil') return ['Profil'];
  if (pathname === '/classement') return ['Classement'];
  if (pathname.startsWith('/entrainement')) {
    return ['Entraînement', pathname.includes('quiz') ? 'Quiz CLI' : 'Sous-réseaux'];
  }
  return ['Page introuvable'];
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { isLabDone } = useProgress();
  const { user } = useAuth();
  const completedLabs = labs.filter((lab) => isLabDone(lab.id)).length;
  const percent = Math.round((completedLabs / labs.length) * 100);
  const navItems = user?.isAdmin ? [...NAV_ITEMS, ADMIN_NAV] : NAV_ITEMS;

  return (
    <div className="sidebar-inner">
      <div className="sidebar-top">
        <Logo onClick={onNavigate} />
        {onNavigate && (
          <button type="button" className="icon-btn drawer-close" onClick={onNavigate} aria-label="Fermer le menu">
            <X size={18} />
          </button>
        )}
      </div>

      <div className="sidebar-label">Explorer</div>
      <nav className="sidebar-nav" aria-label="Navigation principale">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.match
            ? pathname.startsWith(item.match)
            : item.end
              ? pathname === item.to
              : pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={`nav-item ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={17} strokeWidth={2} />
              <span>{item.label}</span>
              {active && <span className="nav-active-dot" />}
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-spacer" />

      <Link to="/parcours" className="sidebar-progress" onClick={onNavigate}>
        <div className="sidebar-progress-head">
          <span>Votre progression</span>
          <strong>
            {completedLabs}/{labs.length}
          </strong>
        </div>
        <div className="progress-track">
          <span style={{ width: `${percent}%` }} />
        </div>
        <span className="sidebar-progress-foot">
          {completedLabs === labs.length
            ? 'Tous les labs sont terminés. Bravo !'
            : `${labs.length - completedLabs} lab${labs.length - completedLabs > 1 ? 's' : ''} à explorer`}
        </span>
      </Link>

      <div className="sidebar-free sidebar-account">
        <div className="sidebar-free-icon">
          <UserRound size={16} />
        </div>
        <div>
          <strong>{user?.name ?? 'Compte'}</strong>
          <span>{user?.isAdmin ? 'Administrateur' : 'Compte gratuit'}</span>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { isLabDone } = useProgress();
  const { user, logout } = useAuth();
  const completedLabs = labs.filter((lab) => isLabDone(lab.id)).length;
  const crumbs = getCrumbs(pathname);
  useActivityHeartbeat(pathname, Boolean(user));

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="app-shell">
      <aside className="sidebar desktop-sidebar">
        <SidebarContent />
      </aside>

      {drawerOpen && (
        <div className="drawer-layer">
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Fermer le menu"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Menu de navigation">
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="app-main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb" aria-label="Fil d'Ariane">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="breadcrumb-part">
                {index > 0 && <ChevronRight size={13} />}
                <span className={index === crumbs.length - 1 ? 'current' : ''}>{crumb}</span>
              </span>
            ))}
          </div>
          <div className="topbar-meta">
            <span className="topbar-chip">
              <ShieldCheck size={14} />
              {user?.name ?? 'Compte'}
            </span>
            <span className="topbar-chip accent">
              <CircleCheckBig size={14} />
              {completedLabs}/{labs.length} labs
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => void logout()}
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className="main-area">
          <Outlet />
        </main>
        <footer className="site-credit">
          <span>
            Développé par <strong>Andriatantely Ny Anja Misaël</strong>
          </span>
          <a
            href="https://github.com/Miza0ll0/NetElier"
            target="_blank"
            rel="noopener noreferrer"
          >
            <GithubMark size={14} />
            GitHub
          </a>
        </footer>
      </div>
    </div>
  );
}
