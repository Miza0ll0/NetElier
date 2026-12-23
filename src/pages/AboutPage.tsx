import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Database,
  HelpCircle,
  Mail,
  Network,
  Server,
  ShieldCheck,
  UserRound,
  Wrench,
} from 'lucide-react';
import PublicPageShell from '../components/PublicPageShell';
import GithubMark from '../components/GithubMark';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Leçons interactives',
    text: 'Comprendre les réseaux, Linux, la cybersécurité et le dépannage, étape par étape.',
  },
  {
    icon: Wrench,
    title: 'Tickets de dépannage',
    text: 'Diagnostiquer des pannes réalistes et justifier chaque action.',
  },
  {
    icon: Network,
    title: 'Salles pratiques',
    text: "S'entraîner dans des environnements guidés de cybersécurité et de Linux.",
  },
  {
    icon: HelpCircle,
    title: 'Quiz',
    text: 'Valider les acquis avec des questions concrètes et un score suivi.',
  },
  {
    icon: Award,
    title: 'Certificats vérifiables',
    text: 'Obtenir un certificat avec un code unique et un QR code vers une page de vérification publique.',
  },
];

const STACK = [
  { name: 'React + Vite', role: "Interface rapide et lisible, côté navigateur." },
  { name: 'Vercel', role: 'Hébergement du site et des fonctions API.' },
  { name: 'Firebase Auth', role: 'Création de compte, connexion et vérification e-mail.' },
  { name: 'Neon PostgreSQL', role: 'Progression, activité et certificats.' },
  { name: 'Brevo', role: 'Envoi des e-mails transactionnels.' },
];

export default function AboutPage() {
  return (
    <PublicPageShell>
      <section className="info-hero">
        <span className="info-eyebrow">À propos</span>
        <h1>
          Netelier, l'atelier réseau pour apprendre en <span>pratiquant</span>.
        </h1>
        <p className="info-lede">
          Une plateforme d'apprentissage pratique dédiée aux réseaux, à Linux, à la cybersécurité
          et au dépannage. Ici, on manipule, on cherche, on résout — puis on valide.
        </p>
      </section>

      <section className="info-card" aria-labelledby="mission-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <ShieldCheck size={20} />
          </span>
          <div>
            <span className="info-kicker">Notre mission</span>
            <h2 id="mission-title">L'atelier réseau</h2>
          </div>
        </div>
        <p className="info-text">
          Netelier est une plateforme d'apprentissage pratique dédiée aux réseaux, à Linux, à la
          cybersécurité et au dépannage. Elle réunit des leçons interactives, des tickets de
          dépannage, des salles pratiques, des quiz et des certificats de compétences vérifiables
          par QR code. L'objectif est simple : transformer chaque notion en geste utile et chaque
          exercice en preuve de compétence.
        </p>

        <div className="info-features">
          {FEATURES.map((feature) => (
            <div className="info-feature" key={feature.title}>
              <span className="info-feature-icon">
                <feature.icon size={18} />
              </span>
              <div>
                <strong>{feature.title}</strong>
                <p>{feature.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="info-card info-creator" aria-labelledby="creator-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <UserRound size={20} />
          </span>
          <div>
            <span className="info-kicker">Le créateur</span>
            <h2 id="creator-title">Andriatantely Ny Anja Misaël</h2>
          </div>
        </div>
        <p className="info-text">
          Andriatantely Ny Anja Misaël est le fondateur et le développeur de Netelier. Il conçoit
          la plateforme, ses contenus et son interface, avec une idée directrice : offrir un
          endroit sérieux et accessible pour s'entraîner concrètement aux métiers des réseaux et
          de la sécurité informatique.
        </p>
        <div className="info-actions">
          <a
            href="https://github.com/Miza0ll0"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-small"
          >
            <GithubMark size={15} /> Profil GitHub
          </a>
          <Link to="/confidentialite" className="btn btn-ghost btn-small">
            Politique de confidentialité <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section className="info-card" aria-labelledby="stack-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Server size={20} />
          </span>
          <div>
            <span className="info-kicker">Stack &amp; transparence technique</span>
            <h2 id="stack-title">Des outils simples et reconnus</h2>
          </div>
        </div>
        <p className="info-text">
          Netelier repose sur des technologies éprouvées, choisies pour leur fiabilité et leur
          transparence. Voici ce qui fait tourner la plateforme :
        </p>
        <div className="info-stack">
          {STACK.map((item) => (
            <div className="info-stack-item" key={item.name}>
              <Database size={15} />
              <div>
                <strong>{item.name}</strong>
                <p>{item.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="info-card info-contact" aria-labelledby="contact-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Mail size={20} />
          </span>
          <div>
            <span className="info-kicker">Contact</span>
            <h2 id="contact-title">Un bug, une idée, une question ?</h2>
          </div>
        </div>
        <p className="info-text">
          Signale un bug, propose une amélioration ou contacte simplement le créateur de Netelier.
          Chaque retour aide à rendre la plateforme plus claire et plus utile.
        </p>
        <div className="info-actions">
          <a href="mailto:misaelnyanja@gmail.com" className="btn btn-primary btn-small">
            <Mail size={15} /> misaelnyanja@gmail.com
          </a>
          <a
            href="https://github.com/Miza0ll0/NetElier"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-small"
          >
            <GithubMark size={15} /> Code source sur GitHub
          </a>
        </div>
      </section>
    </PublicPageShell>
  );
}
