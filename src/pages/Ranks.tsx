import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheckBig,
  Flame,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { useProgress } from '../lib/progress';
import { computeXp, getWeekInfo, getWeeklyChallenges, ranks } from '../data/ranks';

export default function Ranks() {
  const progress = useProgress();
  const xp = computeXp(progress);
  const week = getWeekInfo();
  const challenges = getWeeklyChallenges();
  const doneChallenges = challenges.filter((challenge) => challenge.check(progress)).length;
  const rankIndex = ranks.findIndex((rank) => rank.id === xp.rank.id);

  return (
    <div className="page ranks-page">
      <header className="page-head">
        <div className="page-head-copy">
          <span className="eyebrow">Rangs &amp; défis</span>
          <h1>Grimpez les rangs, relevez les défis de la semaine.</h1>
          <p>
            Chaque leçon, lab, ticket, salle et défi vous rapporte de l’expérience. Les rangs
            montrent votre progression, et six défis changent chaque semaine pour vous donner un
            objectif concret.
          </p>
        </div>
        <div className="page-head-stat">
          <span className="page-head-stat-icon violet">
            <Trophy size={20} />
          </span>
          <div>
            <strong>{xp.rank.name}</strong>
            <span>{xp.total} XP · prochain rang : {xp.nextRank ? xp.nextRank.name : 'au sommet'}</span>
          </div>
        </div>
      </header>

      <section className="rank-hero">
        <div className="rank-hero-main">
          <span className="rank-badge">
            <Star size={30} />
          </span>
          <div className="rank-hero-copy">
            <span className="eyebrow">
              Rang {rankIndex + 1} / {ranks.length}
            </span>
            <h2>{xp.rank.name}</h2>
            <p>{xp.rank.tagline}</p>
          </div>
          <div className="rank-hero-xp">
            <strong>{xp.total}</strong>
            <span>XP au total</span>
          </div>
        </div>
        <div className="rank-progress">
          <div className="rank-progress-head">
            <span>
              {xp.nextRank
                ? `${xp.nextRank.minXp - xp.total} XP avant « ${xp.nextRank.name} »`
                : 'Vous avez atteint le rang le plus élevé.'}
            </span>
            <strong>{xp.levelPercent}%</strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${xp.levelPercent}%` }} />
          </div>
        </div>
      </section>

      <div className="rank-layout">
        <section className="rank-ladder">
          <div className="section-heading-row">
            <h2>
              <Sparkles size={16} /> Les rangs
            </h2>
            <span className="rank-section-meta">{ranks.length} paliers</span>
          </div>
          <ol>
            {ranks.map((rank, index) => {
              const reached = xp.total >= rank.minXp;
              const current = rank.id === xp.rank.id;
              return (
                <li key={rank.id} className={`rank-item ${reached ? 'is-reached' : ''} ${current ? 'is-current' : ''}`}>
                  <span className="rank-item-num">{reached ? <Check size={14} strokeWidth={3} /> : index + 1}</span>
                  <div className="rank-item-body">
                    <strong>
                      {rank.name}
                      {current && <em>Rang actuel</em>}
                    </strong>
                    <span>{rank.tagline}</span>
                  </div>
                  <span className="rank-item-xp">{rank.minXp} XP</span>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="rank-aside">
          <div className="rank-card">
            <h3>
              <Target size={16} /> Détail de l’expérience
            </h3>
            <ul className="xp-breakdown">
              {xp.lines.map((line) => (
                <li key={line.key}>
                  <div>
                    <strong>{line.label}</strong>
                    <span>{line.detail}</span>
                  </div>
                  <b>{line.xp} XP</b>
                </li>
              ))}
            </ul>
            <div className="xp-total">
              <span>Total</span>
              <strong>{xp.total} XP</strong>
            </div>
          </div>

          <div className="rank-card rank-tip">
            <h3>
              <Flame size={16} /> Comment gagner de l’XP ?
            </h3>
            <p>
              Terminez les leçons et leurs labs, traitez des tickets d’entreprise, capturez les flags
              des salles cyber et reconstruisez les réseaux dans le constructeur. Le quiz et les
              sous-réseaux rapportent aussi de l’XP à chaque bonne réponse.
            </p>
            <Link to="/constructeur" className="btn btn-secondary btn-small">
              Ouvrir le constructeur
              <ArrowRight size={14} />
            </Link>
          </div>
        </aside>
      </div>

      <section className="weekly-section">
        <div className="section-heading-row">
          <h2>
            <CalendarDays size={16} /> Défis de la semaine
          </h2>
          <span className="weekly-week-chip">
            {week.label} · {doneChallenges}/{challenges.length} réussis
          </span>
        </div>
        <div className="progress-track weekly-progress">
          <span style={{ width: `${Math.round((doneChallenges / challenges.length) * 100)}%` }} />
        </div>
        <div className="weekly-grid">
          {challenges.map((challenge) => {
            const done = challenge.check(progress);
            return (
              <Link
                key={challenge.id}
                to={challenge.to}
                className={`weekly-card ${done ? 'is-done' : ''}`}
              >
                <div className="weekly-card-top">
                  <span className="weekly-kind">{challenge.kind}</span>
                  <span className="weekly-xp">+{challenge.xp} XP</span>
                </div>
                <h3>{challenge.title}</h3>
                <p>{challenge.description}</p>
                <div className="weekly-card-foot">
                  <span className={`weekly-status ${done ? 'done' : ''}`}>
                    {done ? <CircleCheckBig size={14} /> : <Target size={14} />}
                    {done ? 'Défi réussi' : 'À faire cette semaine'}
                  </span>
                  <ArrowRight size={15} />
                </div>
              </Link>
            );
          })}
        </div>
        <p className="weekly-note">
          Les défis changent chaque lundi : un lab, un ticket, une salle cyber, une leçon, le quiz et
          les sous-réseaux. Ce qui est déjà validé compte, revenez chaque semaine pour la nouvelle
          sélection.
        </p>
      </section>
    </div>
  );
}
