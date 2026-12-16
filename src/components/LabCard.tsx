import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheckBig, Clock, Target } from 'lucide-react';
import type { Difficulty, Lab } from '../types';
import { useProgress } from '../lib/progress';

const DIFFICULTY_CLASS: Record<Difficulty, string> = {
  Débutant: 'beginner',
  Intermédiaire: 'intermediate',
  Avancé: 'advanced',
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return <span className={`difficulty difficulty-${DIFFICULTY_CLASS[difficulty]}`}>{difficulty}</span>;
}

export default function LabCard({ lab }: { lab: Lab }) {
  const { isLabDone } = useProgress();
  const done = isLabDone(lab.id);

  return (
    <Link to={`/laboratoires/${lab.id}`} className={`lab-card ${done ? 'is-done' : ''}`}>
      <div className="lab-card-top">
        <div className="lab-card-badges">
          <DifficultyBadge difficulty={lab.difficulty} />
          <span className="lab-card-duration">
            <Clock size={13} />
            {lab.duration}
          </span>
        </div>
        <span className="lab-card-number">{String(lab.number).padStart(2, '0')}</span>
      </div>

      <div className="lab-card-content">
        <h3>{lab.title}</h3>
        <p>{lab.description}</p>
      </div>

      <div className="tag-row">
        {lab.topics.map((topic) => (
          <span className="tag" key={topic}>
            {topic}
          </span>
        ))}
      </div>

      <div className="lab-card-footer">
        <span className={`lab-card-status ${done ? 'done' : ''}`}>
          {done ? <CircleCheckBig size={15} /> : <Target size={15} />}
          {done ? 'Terminé' : `${lab.objectives.length} objectifs`}
        </span>
        <span className="lab-card-open">
          Ouvrir
          <ArrowRight size={15} />
        </span>
      </div>
    </Link>
  );
}
