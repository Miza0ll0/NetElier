import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CircleCheckBig,
  Clock,
  Flag,
  ShieldCheck,
  Terminal,
  Trophy,
} from 'lucide-react';
import type { CyberDifficulty } from '../data/cyber';
import { cyberRooms, totalCyberPoints } from '../data/cyber';
import { useProgress } from '../lib/progress';

const DIFFICULTY_CLASS: Record<CyberDifficulty, string> = {
  Facile: 'difficulty-beginner',
  Moyen: 'difficulty-intermediate',
  Difficile: 'difficulty-advanced',
};

export default function CyberHome() {
  const { isCyberRoomDone, cyberTasks, cyberRooms: completedRooms } = useProgress();
  const completedCount = cyberRooms.filter((room) => isCyberRoomDone(room.id)).length;
  const earnedPoints = cyberRooms
    .filter((room) => isCyberRoomDone(room.id))
    .reduce((sum, room) => sum + room.points, 0);
  const totalPoints = totalCyberPoints();
  const totalDone = Object.values(cyberTasks).reduce((sum, tasks) => sum + tasks.length, 0);
  const totalTasks = cyberRooms.reduce((sum, room) => sum + room.tasks.length, 0);

  return (
    <div className="page cyber-home-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Cybersécurité</span>
          <h1>Apprenez en attaquant, pensez en défenseur.</h1>
          <p>
            Des salles courtes façon laboratoire de cybersécurité : explorez une machine simulée,
            trouvez des indices, capturez des flags et corrigez la faille. Aucune cible réelle,
            aucun compte, 100 % dans le navigateur.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon cyan">
            <ShieldCheck size={20} />
          </span>
          <div>
            <strong>
              {earnedPoints} / {totalPoints} pts
            </strong>
            <span>
              {completedCount}/{cyberRooms.length} salles terminées · {totalDone}/{totalTasks} étapes
            </span>
          </div>
        </div>
      </header>

      <div className="cyber-notice">
        <ShieldCheck size={18} />
        <div>
          <strong>Un espace 100 % simulé et légal.</strong>
          <span>
            Les machines, journaux, sites web et clés présentés ici sont fictifs. Tout se passe
            dans votre navigateur : utilisez ces méthodes uniquement sur des systèmes dont vous
            avez l’autorisation.
          </span>
        </div>
      </div>

      <div className="cyber-grid">
        {cyberRooms.map((room) => {
          const done = isCyberRoomDone(room.id);
          const doneCount = cyberTasks[room.id]?.length ?? 0;
          const percent = Math.round((doneCount / room.tasks.length) * 100);
          return (
            <Link
              to={`/cybersecurite/${room.id}`}
              className={`lab-card cyber-card ${done ? 'is-done' : ''}`}
              key={room.id}
            >
              <div className="lab-card-top">
                <div className="lab-card-badges">
                  <span className={`difficulty ${DIFFICULTY_CLASS[room.difficulty]}`}>{room.difficulty}</span>
                  <span className="cyber-points-chip">
                    <Trophy size={12} />
                    {room.points} pts
                  </span>
                  <span className="lab-card-duration">
                    <Clock size={13} />
                    {room.duration}
                  </span>
                </div>
                <span className="lab-card-number">{String(room.number).padStart(2, '0')}</span>
              </div>

              <div className="lab-card-content">
                <h3>{room.title}</h3>
                <p>{room.description}</p>
              </div>

              <div className="tag-row">
                {room.topics.map((topic) => (
                  <span className="tag" key={topic}>
                    {topic}
                  </span>
                ))}
              </div>

              <div className="cyber-card-progress">
                <div className="progress-track">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <span>
                  {doneCount}/{room.tasks.length} étapes
                </span>
              </div>

              <div className="lab-card-footer">
                <span className={`lab-card-status ${done ? 'done' : ''}`}>
                  {done ? <CircleCheckBig size={15} /> : <Flag size={15} />}
                  {done ? 'Salle terminée' : `${room.tasks.length} étapes · ${room.points} points`}
                </span>
                <span className="lab-card-open">
                  Ouvrir la salle
                  <ArrowRight size={15} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="cyber-how">
        <div className="cyber-how-item">
          <span className="cyber-how-icon">
            <Terminal size={18} />
          </span>
          <div>
            <strong>Explorez</strong>
            <span>Un terminal Linux simulé : ls, cat, grep, nmap, curl, ssh…</span>
          </div>
        </div>
        <div className="cyber-how-item">
          <span className="cyber-how-icon cyan">
            <Flag size={18} />
          </span>
          <div>
            <strong>Prouvez</strong>
            <span>Répondez aux questions et soumettez les flags NETELIER&#123;…&#125;.</span>
          </div>
        </div>
        <div className="cyber-how-item">
          <span className="cyber-how-icon violet">
            <ShieldCheck size={18} />
          </span>
          <div>
            <strong>Corrigez</strong>
            <span>Chaque étape expliquée se termine par la bonne remédiation.</span>
          </div>
        </div>
      </section>

      {completedRooms && completedCount === cyberRooms.length && (
        <div className="cyber-all-done">
          <Trophy size={18} />
          Toutes les salles sont terminées. Beau travail d’enquête !
        </div>
      )}
    </div>
  );
}
