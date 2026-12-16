import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Target,
  Trophy,
} from 'lucide-react';
import type { Lab, NetworkState } from '../types';
import { getLabById } from '../data/labs';
import { useProgress } from '../lib/progress';
import { DifficultyBadge } from './LabCard';

interface MissionPanelProps {
  lab: Lab;
  state: NetworkState;
  onReset: () => void;
}

export default function MissionPanel({ lab, state, onReset }: MissionPanelProps) {
  const { markLabComplete } = useProgress();
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const results = lab.objectives.map((objective) => ({
    ...objective,
    done: objective.check(state),
  }));
  const doneCount = results.filter((item) => item.done).length;
  const allDone = doneCount === lab.objectives.length;
  const percent = Math.round((doneCount / lab.objectives.length) * 100);
  const nextLab = getLabById(lab.nextLabId);

  useEffect(() => {
    if (allDone) markLabComplete(lab.id);
  }, [allDone, lab.id, markLabComplete]);

  const handleReset = () => {
    if (window.confirm('Réinitialiser ce laboratoire ? Les configurations en cours seront perdues.')) {
      setHintsShown(0);
      setShowSolution(false);
      onReset();
    }
  };

  return (
    <div className="mission-content">
      <div className="mission-topline">
        <span className="eyebrow">Laboratoire {String(lab.number).padStart(2, '0')}</span>
        <button type="button" className="reset-button" onClick={handleReset}>
          <RotateCcw size={13} />
          Réinitialiser
        </button>
      </div>

      {allDone && (
        <div className="success-card" role="status">
          <span className="success-icon">
            <Trophy size={18} />
          </span>
          <div className="success-copy">
            <strong>Mission accomplie !</strong>
            <p>
              {lab.objectives.length} objectif{lab.objectives.length > 1 ? 's' : ''} validé
              {lab.objectives.length > 1 ? 's' : ''}.
            </p>
          </div>
          {nextLab ? (
            <Link to={`/laboratoires/${nextLab.id}`} className="btn btn-primary btn-small success-action">
              Lab suivant
              <ArrowRight size={14} />
            </Link>
          ) : (
            <Link to="/laboratoires" className="btn btn-primary btn-small success-action">
              Tous les labs
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}

      <h1 className="mission-title">{lab.title}</h1>
      <p className="mission-brief">{lab.brief}</p>

      <div className="mission-meta">
        <DifficultyBadge difficulty={lab.difficulty} />
        <span className="mission-duration">
          <Clock size={13} />
          {lab.duration}
        </span>
      </div>

      <section className="mission-section">
        <div className="section-heading-row">
          <h2>
            <Target size={15} />
            Objectifs
          </h2>
          <span className="count-pill">
            {doneCount}/{lab.objectives.length}
          </span>
        </div>
        <div className="progress-track">
          <span style={{ width: `${percent}%` }} />
        </div>
        <ul className="objectives-list">
          {results.map((objective) => (
            <li key={objective.id} className={objective.done ? 'is-done' : ''}>
              <span className="objective-check" aria-hidden="true">
                {objective.done && <Check size={12} strokeWidth={3} />}
              </span>
              <span>{objective.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {lab.addresses.length > 0 && (
        <details className="mission-accordion" open>
          <summary>
            Plan d'adressage
            <span>{lab.addresses.length}</span>
          </summary>
          <div className="address-list">
            {lab.addresses.map((address, index) => (
              <div className="address-item" key={`${address.device}-${address.iface}-${index}`}>
                <div className="address-main">
                  <strong>{address.device}</strong>
                  <span className="mono-chip">{address.iface}</span>
                </div>
                <div className="address-sub">
                  <span className="mono">{address.ip}</span>
                  {address.vlan && <span className="address-vlan">{address.vlan}</span>}
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      <section className="mission-section hints-section">
        <div className="section-heading-row">
          <h2>
            <Lightbulb size={15} />
            Indices
          </h2>
          <span className="count-pill">
            {hintsShown}/{lab.hints.length}
          </span>
        </div>

        {hintsShown > 0 && (
          <div className="hint-list">
            {lab.hints.slice(0, hintsShown).map((hint, index) => (
              <div className="hint-item" key={hint}>
                <span className="hint-number">{index + 1}</span>
                <p>{hint}</p>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="btn btn-ghost btn-small btn-full"
          onClick={() => setHintsShown((count) => Math.min(lab.hints.length, count + 1))}
          disabled={hintsShown >= lab.hints.length}
        >
          <Lightbulb size={14} />
          {hintsShown === 0
            ? 'Afficher un indice'
            : hintsShown >= lab.hints.length
              ? 'Tous les indices sont affichés'
              : 'Indice suivant'}
        </button>
      </section>

      <section className="mission-section solution-section">
        <button
          type="button"
          className="solution-toggle"
          onClick={() => setShowSolution((value) => !value)}
          aria-expanded={showSolution}
        >
          <span>
            {showSolution ? <EyeOff size={15} /> : <Eye size={15} />}
            {showSolution ? 'Masquer la solution' : 'Voir la solution'}
          </span>
          <span className="solution-toggle-hint">après avoir essayé</span>
        </button>

        {showSolution && (
          <div className="solution-body">
            {lab.solution.map((group) => (
              <div className="solution-group" key={group.device}>
                <div className="solution-device">{group.device}</div>
                <pre>
                  {group.commands.map((command) => (
                    <div key={command}>{command}</div>
                  ))}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
