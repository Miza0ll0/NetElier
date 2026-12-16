import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  Check,
  CircleHelp,
  Clock,
  Layers,
  Target,
  Trophy,
} from 'lucide-react';
import { labs } from '../data/labs';
import type { Lab } from '../types';
import { DifficultyBadge } from '../components/LabCard';
import { useProgress } from '../lib/progress';

interface PathLabStepProps {
  lab: Lab;
  index: number;
}

function PathLabStep({ lab, index }: PathLabStepProps) {
  const { isLabDone } = useProgress();
  const done = isLabDone(lab.id);

  return (
    <Link to={`/laboratoires/${lab.id}`} className={`path-step path-lab-step ${done ? 'is-done' : ''}`}>
      <span className="path-step-bullet">{done ? <Check size={15} strokeWidth={3} /> : index + 1}</span>
      <div className="path-step-body">
        <div className="path-step-top">
          <DifficultyBadge difficulty={lab.difficulty} />
          <span className="path-step-duration">
            <Clock size={12} />
            {lab.duration}
          </span>
        </div>
        <h4>{lab.title}</h4>
        <p>{lab.tagline}</p>
        <span className="path-step-meta">
          <Target size={13} />
          {lab.objectives.length} objectifs
          {done ? ' · terminé' : ''}
        </span>
      </div>
      <ArrowRight size={16} className="path-step-arrow" />
    </Link>
  );
}

export default function Paths() {
  const { isLabDone, quizBest, quizTotal, quizAttempts, subnetCorrect, subnetAnswered, subnetBestStreak } =
    useProgress();

  const completed = labs.filter((lab) => isLabDone(lab.id)).length;
  const percent = Math.round((completed / labs.length) * 100);
  const nextLab = labs.find((lab) => !isLabDone(lab.id)) ?? labs[0];
  const allLabsDone = completed === labs.length;
  const subnetAccuracy = subnetAnswered > 0 ? Math.round((subnetCorrect / subnetAnswered) * 100) : 0;

  return (
    <div className="page paths-page">
      <header className="page-head paths-head">
        <div className="page-head-copy">
          <span className="eyebrow">Parcours conseillé</span>
          <h1>Du premier VLAN au dépannage.</h1>
          <p>
            Une feuille de route simple : comprendre l'adressage, maîtriser les commutateurs,
            apprendre à router, puis diagnostiquer. Chaque étape est indépendante et toujours
            gratuite.
          </p>
        </div>
        <div className="paths-head-card">
          <div className="paths-head-card-top">
            <span>Votre avancement</span>
            <strong>{percent}%</strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${percent}%` }} />
          </div>
          <Link to={`/laboratoires/${nextLab.id}`} className="btn btn-primary btn-small">
            {allLabsDone ? 'Revoir un lab' : 'Continuer le parcours'}
            <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <div className="path-overview">
        <div className="path-overview-item">
          <span className="path-overview-icon">
            <Trophy size={17} />
          </span>
          <div>
            <strong>{completed} / {labs.length}</strong>
            <span>labs terminés</span>
          </div>
        </div>
        <div className="path-overview-item">
          <span className="path-overview-icon cyan">
            <Layers size={17} />
          </span>
          <div>
            <strong>{subnetAnswered > 0 ? `${subnetCorrect}/${subnetAnswered}` : '—'}</strong>
            <span>
              sous-réseaux réussis{subnetAnswered > 0 ? ` · ${subnetAccuracy}%` : ' · à commencer'}
            </span>
          </div>
        </div>
        <div className="path-overview-item">
          <span className="path-overview-icon violet">
            <CircleHelp size={17} />
          </span>
          <div>
            <strong>{quizAttempts > 0 ? `${quizBest}/${quizTotal || 8}` : '—'}</strong>
            <span>meilleur score au quiz CLI</span>
          </div>
        </div>
      </div>

      <div className="path-modules">
        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">01</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Échauffement</span>
              <h2>Les fondamentaux</h2>
              <p>
                Avant de configurer, prenez les réflexes : découper un sous-réseau et reconnaître la
                bonne commande.
              </p>
            </div>
            <div className="path-tools">
              <Link to="/entrainement/sous-reseaux" className="path-step path-tool-step">
                <span className={`path-step-bullet ${subnetAnswered > 0 ? 'is-done' : ''}`}>
                  {subnetAnswered > 0 ? <Check size={15} strokeWidth={3} /> : <Layers size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">Atelier illimité</span>
                  <h4>Sous-réseaux</h4>
                  <p>
                    Réseau, diffusion, plage utilisable : calculez juste, à votre rythme.
                    {subnetAnswered > 0
                      ? ` Meilleure série : ${subnetBestStreak}.`
                      : ' Aucune question répondue pour le moment.'}
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
              <Link to="/entrainement/quiz-cli" className="path-step path-tool-step">
                <span className={`path-step-bullet ${quizAttempts > 0 ? 'is-done' : ''}`}>
                  {quizAttempts > 0 ? <Check size={15} strokeWidth={3} /> : <CircleHelp size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">8 questions</span>
                  <h4>Quiz CLI</h4>
                  <p>
                    Choisissez la bonne commande et comprenez pourquoi les autres ne conviennent
                    pas.
                    {quizAttempts > 0
                      ? ` Meilleur score : ${quizBest}/${quizTotal || 8}.`
                      : ' Testez vos réflexes en deux minutes.'}
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">02</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Niveau 2</span>
              <h2>Commutateurs & VLAN</h2>
              <p>
                Isolez des services, faites traverser plusieurs VLAN sur un trunk, puis dépannez un
                port égaré.
              </p>
            </div>
            <div className="path-steps">
              {labs
                .filter((lab) => ['isolation-vlan', 'trunk-8021q', 'depannage-vlan'].includes(lab.id))
                .map((lab, index) => (
                  <PathLabStep lab={lab} index={index} key={lab.id} />
                ))}
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">03</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Niveau 3</span>
              <h2>Routage IP</h2>
              <p>
                Reliez deux sites, puis comprenez pourquoi un ping a besoin d'une route à l'aller
                comme au retour.
              </p>
            </div>
            <div className="path-steps">
              {labs
                .filter((lab) => ['routage-statique', 'route-retour'].includes(lab.id))
                .map((lab, index) => (
                  <PathLabStep lab={lab} index={index} key={lab.id} />
                ))}
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">04</span>
            <span className="path-module-line last" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Terrain de jeu</span>
              <h2>Expérimentez librement</h2>
              <p>
                Un réseau complet, déjà fonctionnel, à modifier sans consigne. Le meilleur endroit
                pour tester vos propres hypothèses.
              </p>
            </div>
            <div className="path-tools">
              <Link to="/simulateur" className="path-step path-tool-step sandbox-step">
                <span className="path-step-bullet">
                  <Boxes size={16} />
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">Bac à sable</span>
                  <h4>Simulateur libre</h4>
                  <p>
                    Trois postes, un commutateur, deux routeurs. Supprimez une route, déplacez un
                    port, testez, recommencez.
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
