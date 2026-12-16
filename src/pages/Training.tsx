import { Link } from 'react-router-dom';
import { CircleHelp, Dumbbell, Layers } from 'lucide-react';
import SubnetTrainer from '../components/SubnetTrainer';
import CliQuiz from '../components/CliQuiz';

export default function Training({ mode }: { mode: 'subnet' | 'quiz' }) {
  return (
    <div className="page training-page">
      <header className="page-head training-head">
        <div className="page-head-copy">
          <span className="eyebrow">Entraînement</span>
          <h1>Musclez vos réflexes réseau.</h1>
          <p>
            Des exercices courts, sans chrono ni classement. Chaque réponse est expliquée pour que
            la méthode reste.
          </p>
        </div>
        <div className="page-head-stat training-head-badge">
          <span className="page-head-stat-icon cyan">
            <Dumbbell size={20} />
          </span>
          <div>
            <strong>À volonté</strong>
            <span>questions illimitées, 100 % gratuit</span>
          </div>
        </div>
      </header>

      <div className="training-tabs" role="tablist" aria-label="Choisir un atelier">
        <Link
          to="/entrainement/sous-reseaux"
          className={`training-tab ${mode === 'subnet' ? 'is-active' : ''}`}
          role="tab"
          aria-selected={mode === 'subnet'}
        >
          <Layers size={16} />
          Sous-réseaux
        </Link>
        <Link
          to="/entrainement/quiz-cli"
          className={`training-tab ${mode === 'quiz' ? 'is-active' : ''}`}
          role="tab"
          aria-selected={mode === 'quiz'}
        >
          <CircleHelp size={16} />
          Quiz CLI
        </Link>
      </div>

      {mode === 'subnet' ? <SubnetTrainer /> : <CliQuiz />}
    </div>
  );
}
