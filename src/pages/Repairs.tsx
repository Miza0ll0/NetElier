import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheckBig, Clock, Target, Wrench } from 'lucide-react';
import type { TicketPriority } from '../types';
import { tickets } from '../data/tickets';
import { useProgress } from '../lib/progress';
import { DifficultyBadge } from '../components/LabCard';

const PRIORITY_CLASS: Record<TicketPriority, string> = {
  Critique: 'priority-critical',
  Haute: 'priority-high',
  Moyenne: 'priority-medium',
};

export default function Repairs() {
  const { isTicketDone } = useProgress();
  const completed = tickets.filter((ticket) => isTicketDone(ticket.id)).length;

  return (
    <div className="page repairs-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Dépannage entreprise</span>
          <h1>Le helpdesk réseau, sans le stress.</h1>
          <p>
            Des tickets d’incidents inspirés du terrain : un port coupé, un VLAN oublié, une règle
            de pare-feu trop large, une route de retour manquante. Lisez le ticket, ouvrez le
            terminal, diagnostiquez et rétablissez le service.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon">
            <Wrench size={20} />
          </span>
          <div>
            <strong>
              {completed}/{tickets.length}
            </strong>
            <span>incidents résolus</span>
          </div>
        </div>
      </header>

      <div className="ticket-grid">
        {tickets.map((ticket) => {
          const done = isTicketDone(ticket.id);
          return (
            <Link
              to={`/depannage/${ticket.id}`}
              className={`ticket-list-card ${done ? 'is-done' : ''}`}
              key={ticket.id}
            >
              <div className="ticket-list-top">
                <div className="ticket-list-badges">
                  <span className={`ticket-priority ${PRIORITY_CLASS[ticket.priority]}`}>
                    {ticket.priority}
                  </span>
                  <span className="ticket-number">{ticket.number}</span>
                  <span className="ticket-category">{ticket.category}</span>
                </div>
                <span className="lab-card-number">{String(ticket.order).padStart(2, '0')}</span>
              </div>

              <div className="ticket-list-body">
                <span className="ticket-company">
                  {ticket.company} · {ticket.service}
                </span>
                <h3>{ticket.title}</h3>
                <p>{ticket.description}</p>
                <p className="ticket-list-impact">
                  <strong>Impact :</strong> {ticket.impact}
                </p>
              </div>

              <div className="tag-row">
                {ticket.topics.map((topic) => (
                  <span className="tag" key={topic}>
                    {topic}
                  </span>
                ))}
              </div>

              <div className="ticket-list-meta">
                <DifficultyBadge difficulty={ticket.difficulty} />
                <span className="mission-duration">
                  <Clock size={13} />
                  {ticket.duration}
                </span>
              </div>

              <div className="lab-card-footer">
                <span className={`lab-card-status ${done ? 'done' : ''}`}>
                  {done ? <CircleCheckBig size={15} /> : <Target size={15} />}
                  {done ? 'Ticket clôturé' : `${ticket.objectives.length} objectifs`}
                </span>
                <span className="lab-card-open">
                  Ouvrir le ticket
                  <ArrowRight size={15} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="sandbox-callout">
        <div className="sandbox-callout-icon">
          <Wrench size={22} />
        </div>
        <div className="sandbox-callout-copy">
          <span className="eyebrow">Envie de plus de pratique ?</span>
          <h2>Les labs classiques complètent le terrain.</h2>
          <p>
            Chaque ticket utilise les mêmes équipements simulés que les laboratoires : VLAN,
            trunks, ACL, port-security et routage. Vous pouvez tout casser et recommencer.
          </p>
        </div>
        <Link to="/laboratoires" className="btn btn-secondary">
          Voir les laboratoires
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
