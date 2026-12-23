import {
  Award,
  Clock,
  Database,
  Mail,
  Server,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import PublicPageShell from '../components/PublicPageShell';

const DATA_ITEMS = [
  {
    icon: UserRound,
    title: 'Compte et authentification',
    text: 'Nom ou pseudo, adresse e-mail et identifiant Firebase Auth, pour créer et protéger ton compte.',
  },
  {
    icon: Clock,
    title: 'Progression et activité',
    text: 'Leçons ouvertes ou terminées, quiz, tickets résolus, salles complétées, temps actif mesuré uniquement sur Netelier et dernières pages visitées à l’intérieur du site.',
  },
  {
    icon: Award,
    title: 'Certificats',
    text: 'Code unique (NET-XXXX-XXXX), nom affiché, date d’émission et statistiques de réussite, accessibles publiquement sur la page /verify/:code.',
  },
];

const USES = [
  'Gérer ton compte et sécuriser l’accès à ton espace personnel.',
  'Envoyer les e-mails transactionnels nécessaires : vérification d’adresse et réinitialisation de mot de passe, via Brevo.',
  'Assurer le suivi pédagogique : progression, résultats de quiz et activité sur la plateforme.',
  'Calculer les heures de formation et générer les certificats vérifiables.',
];

const SERVICES = [
  { name: 'Vercel', role: 'Hébergement du site et exécution des fonctions API.' },
  { name: 'Firebase Auth', role: 'Authentification et gestion des comptes.' },
  { name: 'Neon PostgreSQL', role: 'Stockage de la base de données : profils, progression, activité et certificats.' },
  { name: 'Brevo', role: 'Envoi des e-mails transactionnels.' },
];

export default function PrivacyPage() {
  return (
    <PublicPageShell>
      <section className="info-hero">
        <span className="info-eyebrow">Politique de confidentialité</span>
        <h1>
          Tes données, en toute <span>clarté</span>.
        </h1>
        <p className="info-lede">
          Cette politique explique simplement quelles données Netelier utilise, pourquoi, où elles
          sont stockées et comment les supprimer.
        </p>
        <p className="info-updated">
          Dernière mise à jour : <time dateTime="2026-12-23">23 décembre 2026</time>
        </p>
      </section>

      <section className="info-card" aria-labelledby="data-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Database size={20} />
          </span>
          <div>
            <span className="info-kicker">01 · Collecte</span>
            <h2 id="data-title">Données collectées</h2>
          </div>
        </div>
        <div className="info-data-list">
          {DATA_ITEMS.map((item) => (
            <div className="info-data-item" key={item.title}>
              <span className="info-feature-icon">
                <item.icon size={18} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="info-note">
          <ShieldCheck size={15} />
          <span>
            Le temps actif est mesuré par un <strong>heartbeat</strong> uniquement lorsque l’onglet
            Netelier est visible. Netelier enregistre les pages visitées à l’intérieur du site,
            mais <strong>ne suit jamais ta navigation sur d’autres sites externes</strong>.
          </span>
        </p>
      </section>

      <section className="info-card" aria-labelledby="uses-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <ShieldCheck size={20} />
          </span>
          <div>
            <span className="info-kicker">02 · Finalités</span>
            <h2 id="uses-title">Utilisation des données</h2>
          </div>
        </div>
        <p className="info-text">
          Tes données sont utilisées uniquement pour le fonctionnement de Netelier :
        </p>
        <ul className="info-list">
          {USES.map((use) => (
            <li key={use}>{use}</li>
          ))}
        </ul>
      </section>

      <section className="info-card" aria-labelledby="services-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Server size={20} />
          </span>
          <div>
            <span className="info-kicker">03 · Hébergement</span>
            <h2 id="services-title">Services tiers et hébergement</h2>
          </div>
        </div>
        <div className="info-stack">
          {SERVICES.map((service) => (
            <div className="info-stack-item" key={service.name}>
              <Database size={15} />
              <div>
                <strong>{service.name}</strong>
                <p>{service.role}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="info-note">
          <ShieldCheck size={15} />
          <span>
            Aucune donnée personnelle n’est vendue, louée ni partagée à des fins publicitaires.
          </span>
        </p>
      </section>

      <section className="info-card" aria-labelledby="rights-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Trash2 size={20} />
          </span>
          <div>
            <span className="info-kicker">04 · Contrôle</span>
            <h2 id="rights-title">Tes droits et la suppression du compte</h2>
          </div>
        </div>
        <p className="info-text">
          Tu disposes d’un droit d’accès, de rectification et de suppression de tes données. La
          suppression complète du compte, disponible depuis la page Profil, efface :
        </p>
        <ul className="info-list">
          <li>ton profil et tes données de progression dans Neon, y compris ton code de certificat ;</li>
          <li>ton historique d’événements d’activité ;</li>
          <li>ton compte dans Firebase Auth.</li>
        </ul>
        <p className="info-text">
          Cette suppression est définitive. Une fois le compte supprimé, la page /verify/:code ne
          retrouve plus le certificat associé et indique qu’il est introuvable.
        </p>
      </section>

      <section className="info-card info-contact" aria-labelledby="privacy-contact-title">
        <div className="info-card-head">
          <span className="info-card-icon">
            <Mail size={20} />
          </span>
          <div>
            <span className="info-kicker">05 · Contact</span>
            <h2 id="privacy-contact-title">Une question sur tes données ?</h2>
          </div>
        </div>
        <p className="info-text">
          Pour toute demande liée aux données personnelles, à l’accès, à la rectification ou à la
          suppression de ton compte, écris à l’adresse ci-dessous.
        </p>
        <div className="info-actions">
          <a href="mailto:misaelnyanja@gmail.com" className="btn btn-primary btn-small">
            <Mail size={15} /> misaelnyanja@gmail.com
          </a>
        </div>
      </section>
    </PublicPageShell>
  );
}
