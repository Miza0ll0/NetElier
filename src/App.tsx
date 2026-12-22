import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import Layout from './components/Layout';
import { LogoMark } from './components/Logo';
import Home from './pages/Home';
import Labs from './pages/Labs';
import LabWorkspace from './pages/LabWorkspace';
import Paths from './pages/Paths';
import Sandbox from './pages/Sandbox';
import Builder from './pages/Builder';
import Ranks from './pages/Ranks';
import Training from './pages/Training';
import Repairs from './pages/Repairs';
import RepairWorkspace from './pages/RepairWorkspace';
import CyberHome from './pages/CyberHome';
import CyberRoom from './pages/CyberRoom';
import LinuxHome from './pages/LinuxHome';
import Courses from './pages/Courses';
import CourseLesson from './pages/CourseLesson';
import AuthPage from './pages/AuthPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import Admin from './pages/Admin';
import { useAuth } from './lib/auth';

function NotFound() {
  return (
    <div className="page not-found">
      <span className="eyebrow">Erreur 404</span>
      <h1>Cette page n'existe pas.</h1>
      <p>Le lien est peut-être incomplet, ou la page a changé d'adresse.</p>
      <Link to="/" className="btn btn-primary">
        Retour à l'accueil
      </Link>
    </div>
  );
}

function AuthLoadingScreen() {
  return (
    <div className="auth-shell">
      <div className="auth-card auth-loading">
        <RefreshCw size={20} className="spin" />
        <span>Vérification de votre session…</span>
      </div>
    </div>
  );
}

function AuthErrorScreen({ code, onRetry }: { code: string | null; onRetry: () => void }) {
  const message =
    code === 'database_not_configured'
      ? "La base de données n'est pas encore activée. Ajoutez la variable DATABASE_URL dans Netlify (Site configuration → Environment variables), puis relancez le déploiement."
      : "Impossible de joindre le serveur pour vérifier votre session. Vérifiez votre connexion, puis réessayez.";

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <LogoMark size={42} />
          <div>
            <strong>
              Netelier<span className="brand-dot">.</span>
            </strong>
            <small>L'atelier réseau</small>
          </div>
        </div>
        <h1>Connexion indisponible</h1>
        <p className="auth-lede">{message}</p>
        <p className="auth-note">
          Les comptes et la progression passent par les fonctions Netlify et la base Neon. Si vous
          ouvrez un aperçu sans base de données, utilisez le site déployé sur Netlify.
        </p>
        <button type="button" className="btn btn-primary btn-full" onClick={onRetry}>
          <RefreshCw size={15} /> Réessayer
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const { user, status, error, retry } = useAuth();

  if (status === 'loading') return <AuthLoadingScreen />;
  if (status === 'error') return <AuthErrorScreen code={error} onRetry={retry} />;
  if (!user) {
    return (
      <Routes>
        <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
        <Route path="*" element={<AuthPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/laboratoires" element={<Labs />} />
        <Route path="/laboratoires/:labId" element={<LabWorkspace />} />
        <Route path="/depannage" element={<Repairs />} />
        <Route path="/depannage/:ticketId" element={<RepairWorkspace />} />
        <Route path="/cours" element={<Courses />} />
        <Route path="/cours/:lessonId" element={<CourseLesson />} />
        <Route path="/cybersecurite" element={<CyberHome />} />
        <Route path="/cybersecurite/:roomId" element={<CyberRoom />} />
        <Route path="/linux" element={<LinuxHome />} />
        <Route path="/linux/:roomId" element={<CyberRoom />} />
        <Route path="/parcours" element={<Paths />} />
        <Route path="/simulateur" element={<Sandbox />} />
        <Route path="/constructeur" element={<Builder />} />
        <Route path="/rangs" element={<Ranks />} />
        <Route path="/entrainement" element={<Navigate to="/entrainement/sous-reseaux" replace />} />
        <Route path="/entrainement/sous-reseaux" element={<Training mode="subnet" />} />
        <Route path="/entrainement/quiz-cli" element={<Training mode="quiz" />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
