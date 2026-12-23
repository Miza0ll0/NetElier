import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  Check,
  CircleHelp,
  Clock,
  GraduationCap,
  Layers,
  ShieldAlert,
  Target,
  Terminal,
  Trophy,
  Wrench,
} from 'lucide-react';
import { labs } from '../data/labs';
import { allLessons, totalLessons } from '../data/courses';
import { linuxRooms } from '../data/linuxRooms';
import { tickets } from '../data/tickets';
import { cyberRooms, totalCyberPoints } from '../data/cyber';
import type { Lab } from '../types';
import { DifficultyBadge } from '../components/LabCard';
import AccountCard from '../components/AccountCard';
import { useProgress } from '../lib/progress';
import { useAuth } from '../lib/auth';
import CertificateModal from '../components/CertificateModal';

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

function courseTracksDone(isLessonDone: (id: string) => boolean): number {
  return allLessons.filter((lesson) => isLessonDone(lesson.id)).length;
}

function labIds(ids: string[]): Lab[] {
  return ids
    .map((id) => labs.find((lab) => lab.id === id))
    .filter((lab): lab is Lab => Boolean(lab));
}

export default function Paths() {
  const { user } = useAuth();
  const {
    isLabDone,
    isTicketDone,
    isCyberRoomDone,
    quizBest,
    quizTotal,
    quizAttempts,
    subnetCorrect,
    subnetAnswered,
    subnetBestStreak,
    isLessonDone,
    syncNow,
  } = useProgress();
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [certificatePreparing, setCertificatePreparing] = useState(false);

  const completed = labs.filter((lab) => isLabDone(lab.id)).length;
  const percent = Math.round((completed / labs.length) * 100);
  const nextLab = labs.find((lab) => !isLabDone(lab.id)) ?? labs[0];
  const allLabsDone = completed === labs.length;
  const subnetAccuracy = subnetAnswered > 0 ? Math.round((subnetCorrect / subnetAnswered) * 100) : 0;
  const ticketsDone = tickets.filter((ticket) => isTicketDone(ticket.id)).length;
  const cyberDone = cyberRooms.filter((room) => isCyberRoomDone(room.id)).length;
  const cyberEarned = cyberRooms
    .filter((room) => isCyberRoomDone(room.id))
    .reduce((sum, room) => sum + room.points, 0);
  const lessonsDone = courseTracksDone(isLessonDone);
  const linuxDone = linuxRooms.filter((room) => isCyberRoomDone(room.id)).length;

  const openCertificate = async () => {
    if (certificatePreparing) return;
    if (allLabsDone && !user?.isAdmin) {
      setCertificatePreparing(true);
      try {
        await syncNow();
      } finally {
        setCertificatePreparing(false);
      }
    }
    setCertificateOpen(true);
  };

  return (
    <div className="page paths-page">
      <header className="page-head paths-head">
        <div className="page-head-copy">
          <span className="eyebrow">Parcours conseillé</span>
          <h1>Du premier VLAN au dépannage.</h1>
          <p>
            Une feuille de route simple : comprendre l’adressage, maîtriser les commutateurs,
            apprendre à router, filtrer, dépanner des incidents réels puis s’entraîner en
            cybersécurité. Chaque étape est indépendante et toujours gratuite.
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
          <div className="certificate-encart" style={{ marginTop: 12 }}>
            <span
              className="certificate-badge"
              style={{
                display: 'inline-block',
                padding: '2px 8px',
                borderRadius: 999,
                border: '1px solid var(--line-strong)',
                fontSize: 12,
                marginBottom: 6,
              }}
            >
              Certificat de réussite
            </span>
            {!allLabsDone && !user?.isAdmin && (
              <p style={{ margin: '6px 0', fontSize: 13 }}>
                Terminez tous les labs (100 %) pour débloquer votre certificat officiel et vérifiable.
              </p>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={(!allLabsDone && !user?.isAdmin) || certificatePreparing}
              onClick={() => void openCertificate()}
            >
              {user?.isAdmin && !allLabsDone
                ? 'Aperçu du certificat (Admin)'
                : allLabsDone
                  ? certificatePreparing
                    ? 'Préparation…'
                    : 'Voir et télécharger mon certificat'
                  : `Certificat verrouillé (${percent} %)`}
            </button>
          </div>
        </div>
      </header>

      <div className="path-overview">
        <div className="path-overview-item">
          <span className="path-overview-icon">
            <Trophy size={17} />
          </span>
          <div>
            <strong>
              {completed} / {labs.length}
            </strong>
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

      <AccountCard />

      <div className="path-modules">
        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">00</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Partir de zéro</span>
              <h2>Les cours et les salles Linux</h2>
              <p>
                Quatre écoles (Réseau &amp; CCNA, Linux, Cybersécurité, Dépannage) avec des leçons
                de 5 minutes qui se terminent toujours par un lab. Et un terminal Linux réaliste
                pour s’entraîner à administrer un serveur.
              </p>
            </div>
            <div className="path-tools">
              <Link to="/cours" className="path-step path-tool-step">
                <span className={`path-step-bullet ${lessonsDone > 0 ? 'is-done' : ''}`}>
                  {lessonsDone > 0 ? <Check size={15} strokeWidth={3} /> : <GraduationCap size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">
                    {lessonsDone}/{totalLessons()} leçons · 4 écoles
                  </span>
                  <h4>Cours &amp; labs</h4>
                  <p>
                    Réseau &amp; CCNA, Linux &amp; administration, cybersécurité, dépannage
                    d’entreprise : le vocabulaire en 5 minutes, puis le lab juste après.
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
              <Link to="/linux" className="path-step path-tool-step">
                <span className={`path-step-bullet ${linuxDone > 0 ? 'is-done' : ''}`}>
                  {linuxDone > 0 ? <Check size={15} strokeWidth={3} /> : <Terminal size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">
                    {linuxDone}/{linuxRooms.length} salles · terminal Linux simulé
                  </span>
                  <h4>Linux &amp; Administration</h4>
                  <p>
                    pwd, ls, cat, grep, pipes, permissions, ip a, ss -tulpn, ps aux : les commandes
                    d’un administrateur système, sur des serveurs simulés.
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
            </div>
          </div>
        </section>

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
              <h2>Commutateurs &amp; VLAN</h2>
              <p>
                Isolez des services, faites traverser plusieurs VLAN sur un trunk et mettez en
                service un commutateur neuf.
              </p>
            </div>
            <div className="path-steps">
              {labIds(['isolation-vlan', 'trunk-8021q', 'mise-en-service']).map((lab, index) => (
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
              <span className="eyebrow">Niveau 2 · Dépannage</span>
              <h2>Réparer un réseau commuté</h2>
              <p>
                Un port égaré, un VLAN oublié sur un trunk, un site à raccorder : diagnostiquez et
                corrigez sans interrompre le service.
              </p>
            </div>
            <div className="path-steps">
              {labIds(['depannage-vlan', 'trunk-repair', 'capstone-switch']).map((lab, index) => (
                <PathLabStep lab={lab} index={index} key={lab.id} />
              ))}
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">04</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Niveau 3</span>
              <h2>Routage IP</h2>
              <p>
                Reliez deux sites, comprenez la route de retour, sortez vers Internet avec une route
                par défaut et corrigez un mauvais masque.
              </p>
            </div>
            <div className="path-steps">
              {labIds(['routage-statique', 'route-retour', 'route-defaut', 'depannage-masque']).map((lab, index) => (
                <PathLabStep lab={lab} index={index} key={lab.id} />
              ))}
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">05</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Sécurité réseau</span>
              <h2>Filtrer et protéger les accès</h2>
              <p>
                Restreignez les adresses MAC autorisées, écrivez des ACL standard et étendues, et
                vérifiez qu’elles bloquent uniquement ce qu’il faut.
              </p>
            </div>
            <div className="path-steps">
              {labIds(['port-security', 'acl-standard', 'acl-etendue']).map((lab, index) => (
                <PathLabStep lab={lab} index={index} key={lab.id} />
              ))}
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">06</span>
            <span className="path-module-line" />
          </div>
          <div className="path-module-content">
            <div className="path-module-head">
              <span className="eyebrow">Terrain &amp; enquête</span>
              <h2>Dépannage entreprise &amp; cybersécurité</h2>
              <p>
                Passez de l’autre côté du helpdesk avec des tickets réalistes, puis menez l’enquête
                dans des salles cybersécurité guidées.
              </p>
            </div>
            <div className="path-tools">
              <Link to="/depannage" className="path-step path-tool-step">
                <span className={`path-step-bullet ${ticketsDone > 0 ? 'is-done' : ''}`}>
                  {ticketsDone > 0 ? <Check size={15} strokeWidth={3} /> : <Wrench size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">{tickets.length} tickets d’entreprise</span>
                  <h4>Dépannage entreprise</h4>
                  <p>
                    Port coupé, VLAN oublié, ACL trop large, route de retour manquante : traitez des
                    incidents réels avec leur impact métier.
                    {ticketsDone > 0
                      ? ` ${ticketsDone}/${tickets.length} incidents résolus.`
                      : ' Aucun ticket traité pour le moment.'}
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
              <Link to="/cybersecurite" className="path-step path-tool-step">
                <span className={`path-step-bullet ${cyberDone > 0 ? 'is-done' : ''}`}>
                  {cyberDone > 0 ? <Check size={15} strokeWidth={3} /> : <ShieldAlert size={16} />}
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">
                    {cyberRooms.length} salles · {totalCyberPoints()} pts
                  </span>
                  <h4>Cybersécurité</h4>
                  <p>
                    Reconnaissance, clé exposée, portail vulnérable, analyse de journaux : capturez
                    des flags dans un environnement simulé.
                    {cyberDone > 0
                      ? ` ${cyberDone}/${cyberRooms.length} salles terminées · ${cyberEarned} pts.`
                      : ' Aucune salle terminée pour le moment.'}
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
            </div>
          </div>
        </section>

        <section className="path-module">
          <div className="path-module-rail">
            <span className="path-module-number">07</span>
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
              <Link to="/constructeur" className="path-step path-tool-step sandbox-step">
                <span className="path-step-bullet">
                  <Boxes size={16} />
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">Façon Packet Tracer · 3 défis</span>
                  <h4>Constructeur réseau</h4>
                  <p>
                    Ajoutez postes, commutateurs et routeurs, câblez-les, configurez-les et construisez
                    de zéro un réseau d’école, une PME ou une agence multi-sites.
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
              <Link to="/rangs" className="path-step path-tool-step sandbox-step">
                <span className="path-step-bullet">
                  <Trophy size={16} />
                </span>
                <div className="path-step-body">
                  <span className="path-step-kicker">XP · rangs · défis hebdo</span>
                  <h4>Rangs &amp; défis</h4>
                  <p>
                    Gagnez de l’expérience à chaque activité, grimpez les rangs et relevez les défis
                    qui changent chaque semaine.
                  </p>
                </div>
                <ArrowRight size={16} className="path-step-arrow" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {certificateOpen && <CertificateModal onClose={() => setCertificateOpen(false)} />}
    </div>
  );
}
