import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CircleCheckBig,
  Clock,
  Flag,
  GraduationCap,
  ShieldCheck,
  Terminal,
  Trophy,
} from 'lucide-react';
import type { CyberDifficulty } from '../data/cyber';
import { linuxRooms } from '../data/linuxRooms';
import { useProgress } from '../lib/progress';

const DIFFICULTY_CLASS: Record<CyberDifficulty, string> = {
  Facile: 'difficulty-beginner',
  Moyen: 'difficulty-intermediate',
  Difficile: 'difficulty-advanced',
};

export default function LinuxHome() {
  const { isCyberRoomDone, cyberTasks } = useProgress();
  const completedCount = linuxRooms.filter((room) => isCyberRoomDone(room.id)).length;
  const earnedPoints = linuxRooms
    .filter((room) => isCyberRoomDone(room.id))
    .reduce((sum, room) => sum + room.points, 0);
  const totalPoints = linuxRooms.reduce((sum, room) => sum + room.points, 0);
  const totalDone = Object.values(cyberTasks).reduce((sum, tasks) => sum + tasks.length, 0);
  const totalTasks = linuxRooms.reduce((sum, room) => sum + room.tasks.length, 0);

  return (
    <div className="page cyber-home-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Linux &amp; Administration</span>
          <h1>Un terminal Linux réaliste, des missions d’administrateur.</h1>
          <p>
            Déplacez-vous dans les dossiers, cherchez dans les journaux avec grep et les pipes,
            lisez les permissions, inspectez les ports et les services. Chaque salle se valide en
            tapant les bonnes commandes, comme sur un vrai serveur.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon cyan">
            <Terminal size={20} />
          </span>
          <div>
            <strong>
              {earnedPoints} / {totalPoints} pts
            </strong>
            <span>
              {completedCount}/{linuxRooms.length} salles terminées · {totalDone}/{totalTasks} étapes
            </span>
          </div>
        </div>
      </header>

      <div className="cyber-notice">
        <ShieldCheck size={18} />
        <div>
          <strong>Un serveur simulé, sans risque.</strong>
          <span>
            Les machines Linux (srv-atelier, srv-app, srv-web-01…) sont fictives et tournent dans
            votre navigateur. Commandes disponibles : ls, cd, cat, grep, find, pipes (wc, sort, uniq,
            cut), ip a, ss -tulpn, ps aux, nmap, curl, ssh.
          </span>
        </div>
      </div>

      <div className="cyber-grid">
        {linuxRooms.map((room) => {
          const done = isCyberRoomDone(room.id);
          const doneCount = cyberTasks[room.id]?.length ?? 0;
          const percent = Math.round((doneCount / room.tasks.length) * 100);
          return (
            <Link
              to={`/linux/${room.id}`}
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
            <strong>Naviguer</strong>
            <span>pwd, ls, cd, cat, find : se déplacer et lire un fichier.</span>
          </div>
        </div>
        <div className="cyber-how-item">
          <span className="cyber-how-icon cyan">
            <Flag size={18} />
          </span>
          <div>
            <strong>Filtrer</strong>
            <span>grep, wc -l, sort, uniq -c, cut et le pipe | pour fouiller un journal.</span>
          </div>
        </div>
        <div className="cyber-how-item">
          <span className="cyber-how-icon violet">
            <ShieldCheck size={18} />
          </span>
          <div>
            <strong>Administrer</strong>
            <span>ip a, ss -tulpn, ps aux, permissions et comptes : les réflexes de l’admin.</span>
          </div>
        </div>
      </section>

      <div className="sandbox-callout">
        <div className="sandbox-callout-icon">
          <GraduationCap size={22} />
        </div>
        <div className="sandbox-callout-copy">
          <span className="eyebrow">Cours Linux</span>
          <h2>Reliez chaque commande à une leçon.</h2>
          <p>
            L’école Linux &amp; Administration explique en quelques minutes quand utiliser chaque
            commande, avec la salle à faire juste après.
          </p>
        </div>
        <Link to="/cours" className="btn btn-secondary">
          Voir les cours
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
