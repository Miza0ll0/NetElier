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
import type { NetworkState, Ticket, TicketPriority } from '../types';
import { getTicketById } from '../data/tickets';
import { useProgress } from '../lib/progress';
import { trackActivityEvent } from '../lib/activity';
import { DifficultyBadge } from './LabCard';

const PRIORITY_CLASS: Record<TicketPriority, string> = {
  Critique: 'priority-critical',
  Haute: 'priority-high',
  Moyenne: 'priority-medium',
};

interface TicketPanelProps {
  ticket: Ticket;
  state: NetworkState;
  onReset: () => void;
}

export default function TicketPanel({ ticket, state, onReset }: TicketPanelProps) {
  const { markTicketComplete } = useProgress();
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const results = ticket.objectives.map((objective) => ({
    ...objective,
    done: objective.check(state),
  }));
  const doneCount = results.filter((item) => item.done).length;
  const allDone = doneCount === ticket.objectives.length;
  const percent = Math.round((doneCount / ticket.objectives.length) * 100);
  const nextTicket = getTicketById(ticket.nextTicketId);

  useEffect(() => {
    if (!allDone) return;
    markTicketComplete(ticket.id);
    trackActivityEvent('ticket_solved', ticket.id, { number: ticket.number });
  }, [allDone, ticket.id, ticket.number, markTicketComplete]);

  const handleReset = () => {
    if (window.confirm('Réinitialiser ce ticket ? Les configurations en cours seront perdues.')) {
      setHintsShown(0);
      setShowSolution(false);
      onReset();
    }
  };

  return (
    <div className="mission-content ticket-content">
      <div className="mission-topline">
        <span className="eyebrow">Ticket {ticket.number}</span>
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
            <strong>Incident résolu !</strong>
            <p>
              {ticket.objectives.length} objectif{ticket.objectives.length > 1 ? 's' : ''} validé
              {ticket.objectives.length > 1 ? 's' : ''} · ticket {ticket.number} clôturé.
            </p>
          </div>
          {nextTicket ? (
            <Link to={`/depannage/${nextTicket.id}`} className="btn btn-primary btn-small success-action">
              Ticket suivant
              <ArrowRight size={14} />
            </Link>
          ) : (
            <Link to="/depannage" className="btn btn-primary btn-small success-action">
              Tous les tickets
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}

      <div className="ticket-card">
        <div className="ticket-card-row">
          <span className={`ticket-priority ${PRIORITY_CLASS[ticket.priority]}`}>
            Priorité {ticket.priority}
          </span>
          <span className="ticket-category">{ticket.category}</span>
        </div>
        <div className="ticket-field">
          <span>Entreprise</span>
          <strong>{ticket.company}</strong>
        </div>
        <div className="ticket-field">
          <span>Service touché</span>
          <strong>{ticket.service}</strong>
        </div>
        <div className="ticket-field">
          <span>Signalé par</span>
          <strong>{ticket.requester}</strong>
        </div>
        <div className="ticket-field ticket-impact">
          <span>Impact métier</span>
          <p>{ticket.impact}</p>
        </div>
      </div>

      <h1 className="mission-title">{ticket.title}</h1>
      <p className="mission-brief">{ticket.description}</p>

      <div className="mission-meta">
        <DifficultyBadge difficulty={ticket.difficulty} />
        <span className="mission-duration">
          <Clock size={13} />
          {ticket.duration}
        </span>
      </div>

      <section className="mission-section">
        <div className="section-heading-row">
          <h2>
            <Target size={15} />
            Objectifs de résolution
          </h2>
          <span className="count-pill">
            {doneCount}/{ticket.objectives.length}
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

      {ticket.addresses.length > 0 && (
        <details className="mission-accordion">
          <summary>
            Plan d&apos;adressage
            <span>{ticket.addresses.length}</span>
          </summary>
          <div className="address-list">
            {ticket.addresses.map((item, index) => (
              <div className="address-item" key={`${item.device}-${item.iface}-${index}`}>
                <div className="address-main">
                  <strong>{item.device}</strong>
                  <span className="mono-chip">{item.iface}</span>
                </div>
                <div className="address-sub">
                  <span className="mono">{item.ip}</span>
                  {item.vlan && <span className="address-vlan">{item.vlan}</span>}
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
            Pistes de diagnostic
          </h2>
          <span className="count-pill">
            {hintsShown}/{ticket.hints.length}
          </span>
        </div>

        {hintsShown > 0 && (
          <div className="hint-list">
            {ticket.hints.slice(0, hintsShown).map((hint, index) => (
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
          onClick={() => setHintsShown((count) => Math.min(ticket.hints.length, count + 1))}
          disabled={hintsShown >= ticket.hints.length}
        >
          <Lightbulb size={14} />
          {hintsShown === 0
            ? 'Afficher une piste'
            : hintsShown >= ticket.hints.length
              ? 'Toutes les pistes sont affichées'
              : 'Piste suivante'}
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
          <span className="solution-toggle-hint">après avoir tenté</span>
        </button>

        {showSolution && (
          <div className="solution-body">
            {ticket.solution.map((group) => (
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
