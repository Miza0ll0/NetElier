import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Labs from './pages/Labs';
import LabWorkspace from './pages/LabWorkspace';
import Paths from './pages/Paths';
import Sandbox from './pages/Sandbox';
import Training from './pages/Training';
import Repairs from './pages/Repairs';
import RepairWorkspace from './pages/RepairWorkspace';
import CyberHome from './pages/CyberHome';
import CyberRoom from './pages/CyberRoom';
import LinuxHome from './pages/LinuxHome';
import Courses from './pages/Courses';
import CourseLesson from './pages/CourseLesson';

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

export default function App() {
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
        <Route path="/entrainement" element={<Navigate to="/entrainement/sous-reseaux" replace />} />
        <Route path="/entrainement/sous-reseaux" element={<Training mode="subnet" />} />
        <Route path="/entrainement/quiz-cli" element={<Training mode="quiz" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
