import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CircleCheckBig,
  CircleHelp,
  GraduationCap,
  Layers,
  Network,
  Play,
  Terminal,
  Trophy,
  Zap,
} from 'lucide-react';
import { labs } from '../data/labs';
import { cyberRooms } from '../data/cyber';
import { linuxRooms } from '../data/linuxRooms';
import { totalLessons } from '../data/courses';
import { useProgress } from '../lib/progress';
import LabCard from '../components/LabCard';
import { Logo } from '../components/Logo';
import InstallAppButton from '../components/InstallAppButton';

const HERO_LINES: { prompt: string; text: string; tone: 'cmd' | 'out' | 'ok' | 'dim' }[] = [
  { prompt: 'SW1#', text: 'configure terminal', tone: 'cmd' },
  { prompt: 'SW1(config)#', text: 'vlan 10', tone: 'cmd' },
  { prompt: 'SW1(config-vlan)#', text: 'name VENTES', tone: 'cmd' },
  { prompt: 'SW1(config)#', text: 'interface fa0/1', tone: 'cmd' },
  { prompt: 'SW1(config-if)#', text: 'switchport mode access', tone: 'cmd' },
  { prompt: 'SW1(config-if)#', text: 'switchport access vlan 10', tone: 'cmd' },
  { prompt: 'SW1(config-if)#', text: 'end', tone: 'cmd' },
  { prompt: 'SW1#', text: 'show vlan brief', tone: 'cmd' },
  { prompt: '', text: 'VLAN  Name     Status   Ports', tone: 'out' },
  { prompt: '', text: '10    VENTES   active   Fa0/1', tone: 'ok' },
  { prompt: 'SW1#', text: 'ping 192.168.10.12', tone: 'cmd' },
  { prompt: '', text: '.....  Success rate is 0 percent', tone: 'dim' },
];

export default function Home() {
  const { isLabDone } = useProgress();
  const firstLab = labs[0];
  const featuredLabs = labs.slice(0, 3);
  const labsDone = labs.filter((lab) => isLabDone(lab.id)).length;
  const labsPercent = Math.round((labsDone / labs.length) * 100);
  const stats = [
    { value: String(totalLessons()), label: 'leçons avec lab obligatoire' },
    { value: String(labs.length), label: 'labs réseau guidés' },
    { value: String(cyberRooms.length + linuxRooms.length), label: 'salles Linux & cyber' },
    { value: '0 €', label: 'aujourd’hui et pour toujours' },
  ];

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow-pill">
              <span className="pulse-dot" />
              100 % gratuit · sans compte · dans le navigateur
            </span>
            <h1>
              Le réseau, ça s'apprend <span className="hl">en le manipulant.</span>
            </h1>
            <p className="hero-lead">
              Quatre écoles pour partir de zéro et devenir administrateur système, réseau et
              cybersécurité : cours courts, labs Cisco, terminal Linux réaliste, salles cyber et
              tickets d’entreprise. Tout se passe dans votre navigateur — sans installation, sans
              compte, sans payer.
            </p>
            <div className="hero-actions">
              <Link to={`/laboratoires/${firstLab.id}`} className="btn btn-primary btn-lg">
                Ouvrir le premier lab
                <ArrowRight size={17} />
              </Link>
              <InstallAppButton variant="full" />
              <Link to="/cours" className="btn btn-ghost btn-lg">
                <GraduationCap size={15} />
                Voir les cours (4 écoles)
              </Link>
              <Link to="/simulateur" className="btn btn-ghost btn-lg">
                <Play size={15} />
                Explorer le simulateur
              </Link>
            </div>
            <ul className="hero-checks">
              <li>
                <Check size={14} />
                Aucune installation
              </li>
              <li>
                <Check size={14} />
                Progression sauvegardée localement
              </li>
              <li>
                <Check size={14} />
                Cours + {labs.length} labs + Linux + cybersécurité
              </li>
            </ul>
          </div>

          <div className="hero-visual" aria-label="Aperçu d'une console de configuration réseau">
            <div className="hero-glow" aria-hidden="true" />

            <div className="hero-terminal">
              <div className="hero-term-head">
                <div className="term-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="hero-term-title">SW1 — console</span>
                <span className="hero-term-live">
                  <i />
                  en direct
                </span>
              </div>
              <div className="hero-term-body" aria-hidden="true">
                {HERO_LINES.map((line, index) => (
                  <div className={`hero-line tone-${line.tone}`} key={`${line.text}-${index}`}>
                    {line.prompt && <span className="hero-prompt">{line.prompt} </span>}
                    <span>{line.text}</span>
                  </div>
                ))}
                <div className="hero-line">
                  <span className="hero-prompt">SW1# </span>
                  <span className="hero-caret" />
                </div>
              </div>
            </div>

            <div className="hero-float-card hero-float-top">
              <span className="float-icon lime">
                <CircleCheckBig size={15} />
              </span>
              <div>
                <strong>Mission 3/3</strong>
                <small>Isolation par VLAN</small>
              </div>
            </div>

            <div className="hero-topo-card">
              <div className="hero-topo-copy">
                <span className="hero-topo-eyebrow">Topologie en direct</span>
                <strong>Chaque lien réagit au ping.</strong>
              </div>
              <svg viewBox="0 0 214 74" className="hero-topo-svg" aria-hidden="true">
                <line x1="34" y1="37" x2="107" y2="37" className="mini-link teal" />
                <line x1="107" y1="37" x2="180" y2="37" className="mini-link lime" />
                <circle r="3" className="mini-packet">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M 34 37 L 107 37" />
                </circle>
                <circle r="3" className="mini-packet lime">
                  <animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite" path="M 180 37 L 107 37" />
                </circle>
                <g className="mini-node">
                  <rect x="2" y="23" width="66" height="28" rx="8" />
                  <text x="35" y="40" textAnchor="middle">
                    PC-VENTES
                  </text>
                </g>
                <g className="mini-node switch">
                  <rect x="83" y="23" width="48" height="28" rx="8" />
                  <text x="107" y="40" textAnchor="middle">
                    SW1
                  </text>
                </g>
                <g className="mini-node">
                  <rect x="146" y="23" width="66" height="28" rx="8" />
                  <text x="179" y="40" textAnchor="middle">
                    PC-COMPTA
                  </text>
                </g>
                <text x="70" y="16" textAnchor="middle" className="mini-vlan">
                  VLAN 10
                </text>
                <text x="152" y="16" textAnchor="middle" className="mini-vlan">
                  VLAN 20
                </text>
                <text x="107" y="67" textAnchor="middle" className="mini-caption">
                  isolés ✓
                </text>
              </svg>
            </div>
          </div>
        </div>

        <div className="hero-stats">
          {stats.map((stat) => (
            <div className="hero-stat" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section features-section">
        <div className="section-heading">
          <span className="eyebrow">Pensé pour pratiquer</span>
          <h2>Moins de diapos. Plus de commandes.</h2>
          <p>
            Les concepts rentrent quand on les tape, qu'on les casse et qu'on les répare. Netelier
            recrée l'atelier réseau dans un onglet.
          </p>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <div className="feature-icon">
              <Terminal size={20} />
            </div>
            <span className="feature-index">01</span>
            <h3>Un vrai CLI, sans matériel</h3>
            <p>
              Passez de <code>&gt;</code> à <code>#</code> puis à <code>(config)#</code>. Les
              abréviations IOS comme <code>en</code>, <code>conf t</code> ou <code>sh run</code>{' '}
              fonctionnent comme sur un équipement réel.
            </p>
            <div className="feature-snippet">
              <span>SW1(config-if)#</span> switchport trunk allowed vlan 10,20
            </div>
          </article>

          <article className="feature-card">
            <div className="feature-icon cyan">
              <Network size={20} />
            </div>
            <span className="feature-index">02</span>
            <h3>Une topologie qui réagit</h3>
            <p>
              Cliquez un équipement, lancez un ping : le chemin s'illumine, les échecs s'expliquent.
              VLAN, trunk, passerelle ou route de retour : vous voyez où ça bloque.
            </p>
            <div className="feature-topo">
              <span className="mini-pill">
                <i className="legend-dot switch" /> SW1
              </span>
              <span className="feature-link" />
              <span className="mini-pill">
                <i className="legend-dot router" /> R1
              </span>
              <span className="feature-link amber" />
              <span className="mini-pill">
                <i className="legend-dot host" /> PC-B
              </span>
            </div>
          </article>

          <article className="feature-card">
            <div className="feature-icon violet">
              <Trophy size={20} />
            </div>
            <span className="feature-index">03</span>
            <h3>Votre progression reste à vous</h3>
            <p>
              Objectifs validés, lab terminé, meilleur score : tout est enregistré dans votre
              navigateur. Aucun compte, aucune limite, aucune donnée envoyée.
            </p>
            <div className="feature-progress">
              <div className="feature-progress-row">
                <span>Laboratoires terminés</span>
                <strong>
                  {labsDone} / {labs.length}
                </strong>
              </div>
              <div className="progress-track">
                <span style={{ width: `${labsPercent}%` }} />
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="section featured-section">
        <div className="section-heading-row section-heading-row-wide">
          <div>
            <span className="eyebrow">Vos premières missions</span>
            <h2>Choisissez un lab. Ouvrez le terminal.</h2>
          </div>
          <Link to="/laboratoires" className="text-link">
            Voir les {labs.length} laboratoires
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="labs-grid labs-grid-home">
          {featuredLabs.map((lab) => (
            <LabCard lab={lab} key={lab.id} />
          ))}
        </div>
      </section>

      <section className="section training-preview">
        <div className="section-heading">
          <span className="eyebrow">Entraînement express</span>
          <h2>Deux ateliers pour muscler les réflexes.</h2>
          <p>
            Pas de chrono, pas de classement. Des exercices courts, corrigés et expliqués, à faire
            entre deux labs.
          </p>
        </div>

        <div className="tool-grid">
          <Link to="/entrainement/sous-reseaux" className="tool-card">
            <div className="tool-icon">
              <Layers size={20} />
            </div>
            <div className="tool-copy">
              <span className="tool-kicker">Atelier 01 · illimité</span>
              <h3>Sous-réseaux</h3>
              <p>
                Trouvez le réseau, la diffusion et les hôtes utilisables. Une nouvelle adresse à
                chaque question, avec la correction détaillée.
              </p>
            </div>
            <div className="tool-visual subnet-visual" aria-hidden="true">
              <div className="subnet-ip">
                <span>192.168.10.77</span>
                <b>/26</b>
              </div>
              <div className="subnet-rows">
                <span>
                  Réseau <b>?</b>
                </span>
                <span>
                  Diffusion <b>?</b>
                </span>
                <span>
                  Hôtes <b>?</b>
                </span>
              </div>
            </div>
            <span className="tool-cta">
              S'entraîner au subnetting
              <ArrowRight size={15} />
            </span>
          </Link>

          <Link to="/entrainement/quiz-cli" className="tool-card">
            <div className="tool-icon violet">
              <CircleHelp size={20} />
            </div>
            <div className="tool-copy">
              <span className="tool-kicker">Atelier 02 · 8 questions</span>
              <h3>Quiz CLI</h3>
              <p>
                Choisissez la bonne commande, vérifiez quels VLAN passent sur un trunk, expliquez une
                panne : chaque réponse est décortiquée.
              </p>
            </div>
            <div className="tool-visual quiz-visual" aria-hidden="true">
              <div className="quiz-question">Quelle commande affiche les VLAN et leurs ports ?</div>
              <div className="quiz-option is-correct">
                <span>A</span> show vlan brief <Check size={13} />
              </div>
              <div className="quiz-option">
                <span>B</span> show ip route
              </div>
            </div>
            <span className="tool-cta">
              Lancer le quiz CLI
              <ArrowRight size={15} />
            </span>
          </Link>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-glow" aria-hidden="true" />
        <div className="cta-band-copy">
          <span className="eyebrow">Gratuit, pour de vrai</span>
          <h2>Votre premier lab vous attend.</h2>
          <p>
            Pas de carte bancaire, pas d'inscription, pas de version « pro ». Ouvrez un terminal et
            commencez.
          </p>
        </div>
        <div className="cta-band-actions">
          <Link to={`/laboratoires/${firstLab.id}`} className="btn btn-primary btn-lg">
            Commencer maintenant
            <ArrowRight size={17} />
          </Link>
          <Link to="/parcours" className="btn btn-ghost btn-lg">
            Voir le parcours
          </Link>
        </div>
      </section>

      <footer className="site-footer">
        <div className="site-footer-brand">
          <Logo />
          <p>
            L'atelier réseau gratuit, dans votre navigateur. Fait pour apprendre en configurant,
            vérifiant et recommençant.
          </p>
        </div>
        <div className="site-footer-links">
          <Link to="/laboratoires">Laboratoires</Link>
          <Link to="/depannage">Dépannage</Link>
          <Link to="/cybersecurite">Cybersécurité</Link>
          <Link to="/parcours">Parcours</Link>
          <Link to="/simulateur">Simulateur libre</Link>
          <Link to="/entrainement/sous-reseaux">Sous-réseaux</Link>
          <Link to="/entrainement/quiz-cli">Quiz CLI</Link>
        </div>
        <div className="site-footer-meta">
          <span>
            <Zap size={13} />
            Aucun compte · données locales
          </span>
          <span>Netelier · simulateur pédagogique</span>
        </div>
      </footer>
    </div>
  );
}

