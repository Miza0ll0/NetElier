import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, Trophy } from 'lucide-react';
import { labs } from '../data/labs';
import type { Difficulty } from '../types';
import LabCard from '../components/LabCard';
import { useProgress } from '../lib/progress';

type Filter = 'Tous' | Difficulty;
const FILTERS: Filter[] = ['Tous', 'Débutant', 'Intermédiaire', 'Avancé'];

export default function Labs() {
  const { isLabDone } = useProgress();
  const [filter, setFilter] = useState<Filter>('Tous');
  const completed = labs.filter((lab) => isLabDone(lab.id)).length;
  const filtered = filter === 'Tous' ? labs : labs.filter((lab) => lab.difficulty === filter);

  const countFor = (value: Filter) =>
    value === 'Tous' ? labs.length : labs.filter((lab) => lab.difficulty === value).length;

  return (
    <div className="page labs-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Laboratoires</span>
          <h1>Apprenez en faisant.</h1>
          <p>
            Choisissez une mission, ouvrez le terminal et configurez un réseau simulé. Chaque lab
            est court, concret et vos objectifs se valident automatiquement.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon">
            <Trophy size={20} />
          </span>
          <div>
            <strong>
              {completed}/{labs.length}
            </strong>
            <span>labs terminés</span>
          </div>
        </div>
      </header>

      <div className="filter-bar" role="tablist" aria-label="Filtrer les laboratoires par niveau">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`filter-chip ${filter === value ? 'is-active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {value}
            <span>{countFor(value)}</span>
          </button>
        ))}
      </div>

      <div className="labs-grid labs-grid-all">
        {filtered.map((lab) => (
          <LabCard lab={lab} key={lab.id} />
        ))}
      </div>

      <div className="sandbox-callout">
        <div className="sandbox-callout-icon">
          <Boxes size={22} />
        </div>
        <div className="sandbox-callout-copy">
          <span className="eyebrow">Envie de liberté ?</span>
          <h2>Ouvrez le simulateur libre.</h2>
          <p>
            Un réseau complet est déjà préconfiguré : trois postes, un commutateur, deux routeurs et
            leurs routes statiques. Modifiez-le, cassez-le, réparez-le. Aucune consigne, aucun
            verrou.
          </p>
        </div>
        <Link to="/simulateur" className="btn btn-secondary">
          Ouvrir le simulateur
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
