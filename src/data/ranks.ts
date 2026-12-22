import type { ProgressState } from '../lib/progress';
import { labs } from './labs';
import { tickets } from './tickets';
import { cyberRooms } from './cyber';
import { linuxRooms } from './linuxRooms';
import { allLessons } from './courses';
import { builderScenarios } from './builder';

export interface Rank {
  id: string;
  name: string;
  minXp: number;
  tagline: string;
}

export const ranks: Rank[] = [
  { id: 'novice', name: 'Novice', minXp: 0, tagline: 'Le câble est branché, tout commence ici.' },
  { id: 'stagiaire', name: 'Stagiaire', minXp: 80, tagline: 'Vous connaissez le CLI et les bases IP.' },
  { id: 'technicien', name: 'Technicien réseau', minXp: 250, tagline: 'VLAN, routage et premiers dépannages.' },
  { id: 'admin', name: 'Administrateur réseau', minXp: 600, tagline: 'Vous sécurisez et dépannez en autonomie.' },
  { id: 'ingenieur', name: 'Ingénieur réseau', minXp: 1100, tagline: 'Vous concevez des réseaux d’entreprise.' },
  { id: 'architecte', name: 'Architecte réseau', minXp: 1800, tagline: 'Vous pensez plan d’adressage et résilience.' },
  { id: 'analyste', name: 'Analyste SOC', minXp: 2600, tagline: 'Vous enquêtez et répondez aux incidents.' },
  { id: 'expert', name: 'Expert Netelier', minXp: 3600, tagline: 'Toutes les écoles, tous les défis : bravo !' },
];

export interface XpLine {
  key: string;
  label: string;
  detail: string;
  xp: number;
}

export interface XpSummary {
  total: number;
  lines: XpLine[];
  rank: Rank;
  nextRank?: Rank;
  levelPercent: number;
}

export function computeXp(progress: ProgressState): XpSummary {
  const labsDone = labs.filter((lab) => progress.labs[lab.id]).length;
  const ticketsDone = tickets.filter((ticket) => progress.tickets[ticket.id]).length;
  const cyberDone = cyberRooms.filter((room) => progress.cyberRooms[room.id]);
  const cyberXp = cyberDone.reduce((sum, room) => sum + room.points, 0);
  const linuxDone = linuxRooms.filter((room) => progress.cyberRooms[room.id]).length;
  const lessonsDone = allLessons.filter((lesson) => progress.lessons[lesson.id]).length;
  const buildersDone = builderScenarios.filter((scenario) => progress.builders[scenario.id]).length;
  const quizXp = Math.max(0, progress.quizBest) * 10;
  const subnetXp = Math.max(0, progress.subnetCorrect) * 2;

  const lines: XpLine[] = [
    { key: 'lessons', label: 'Leçons terminées', detail: `${lessonsDone}/${allLessons.length} × 10 XP`, xp: lessonsDone * 10 },
    { key: 'labs', label: 'Laboratoires', detail: `${labsDone}/${labs.length} × 40 XP`, xp: labsDone * 40 },
    { key: 'tickets', label: 'Tickets de dépannage', detail: `${ticketsDone}/${tickets.length} × 40 XP`, xp: ticketsDone * 40 },
    { key: 'cyber', label: 'Salles cybersécurité', detail: `${cyberDone.length}/${cyberRooms.length} · points des salles`, xp: cyberXp },
    { key: 'linux', label: 'Salles Linux', detail: `${linuxDone}/${linuxRooms.length} × 40 XP`, xp: linuxDone * 40 },
    { key: 'builder', label: 'Défis du constructeur', detail: `${buildersDone}/${builderScenarios.length} × 60 XP`, xp: buildersDone * 60 },
    { key: 'quiz', label: 'Quiz CLI', detail: `meilleur score ${progress.quizBest}/${progress.quizTotal || 8} × 10 XP`, xp: quizXp },
    { key: 'subnet', label: 'Sous-réseaux', detail: `${progress.subnetCorrect} bonnes réponses × 2 XP`, xp: subnetXp },
  ];

  const total = lines.reduce((sum, line) => sum + line.xp, 0);
  let rank = ranks[0];
  for (const item of ranks) if (total >= item.minXp) rank = item;
  const nextRank = ranks.find((item) => item.minXp > total);
  const span = nextRank ? nextRank.minXp - rank.minXp : 1;
  const levelPercent = nextRank ? Math.min(100, Math.round(((total - rank.minXp) / span) * 100)) : 100;

  return { total, lines, rank, nextRank, levelPercent };
}

/* -------------------------------------------------------------------------- */
/*  Défis hebdomadaires (sélection tournante selon la semaine ISO)            */
/* -------------------------------------------------------------------------- */

export interface WeeklyChallenge {
  id: string;
  kind: string;
  title: string;
  description: string;
  to: string;
  xp: number;
  check: (progress: ProgressState) => boolean;
}

export interface WeekInfo {
  key: string;
  year: number;
  week: number;
  label: string;
  shortLabel: string;
}

export function getWeekInfo(date = new Date()): WeekInfo {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7;
  const monday = new Date(day);
  monday.setUTCDate(day.getUTCDate() - weekday + 1);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const year = thursday.getUTCFullYear();
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((thursday.getTime() - jan1.getTime()) / 86400000 + 1) / 7);
  const format = (value: Date) =>
    value.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const shortFormat = (value: Date) =>
    value.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return {
    key: `${year}-W${String(week).padStart(2, '0')}`,
    year,
    week,
    label: `Semaine du ${format(monday)} au ${format(sunday)} ${sunday.getUTCFullYear()}`,
    shortLabel: `S${week} · ${shortFormat(monday)} – ${shortFormat(sunday)}`,
  };
}

function pickIndex(poolSize: number, year: number, week: number, salt: number): number {
  return Math.abs((year * 53 + week) * 131 + salt * 977 + ((year + week) % 7) * 19) % poolSize;
}

export function getWeeklyChallenges(date = new Date()): WeeklyChallenge[] {
  const info = getWeekInfo(date);
  const lab = labs[pickIndex(labs.length, info.year, info.week, 1)];
  const ticket = tickets[pickIndex(tickets.length, info.year, info.week, 2)];
  const room = cyberRooms[pickIndex(cyberRooms.length, info.year, info.week, 3)];
  const lesson = allLessons[pickIndex(allLessons.length, info.year, info.week, 4)];

  return [
    {
      id: `${info.key}-lab`,
      kind: 'Laboratoire',
      title: lab.title,
      description: lab.tagline,
      to: `/laboratoires/${lab.id}`,
      xp: 40,
      check: (progress) => Boolean(progress.labs[lab.id]),
    },
    {
      id: `${info.key}-ticket`,
      kind: 'Ticket entreprise',
      title: ticket.title,
      description: `${ticket.company} · ${ticket.category}`,
      to: `/depannage/${ticket.id}`,
      xp: 40,
      check: (progress) => Boolean(progress.tickets[ticket.id]),
    },
    {
      id: `${info.key}-room`,
      kind: 'Salle cybersécurité',
      title: room.title,
      description: room.tagline,
      to: `/cybersecurite/${room.id}`,
      xp: room.points,
      check: (progress) => Boolean(progress.cyberRooms[room.id]),
    },
    {
      id: `${info.key}-lesson`,
      kind: 'Leçon',
      title: lesson.title,
      description: `Cours & labs · ${lesson.duration}`,
      to: `/cours/${lesson.id}`,
      xp: 10,
      check: (progress) => Boolean(progress.lessons[lesson.id]),
    },
    {
      id: `${info.key}-quiz`,
      kind: 'Entraînement',
      title: 'Obtenir au moins 7/8 au quiz CLI',
      description: 'Les questions changent à chaque quiz : de quoi prouver vos réflexes.',
      to: '/entrainement/quiz-cli',
      xp: 20,
      check: (progress) => progress.quizBest >= 7,
    },
    {
      id: `${info.key}-subnet`,
      kind: 'Entraînement',
      title: 'Réussir 10 calculs de sous-réseaux',
      description: 'Atelier illimité : réseau, diffusion, plage utilisable.',
      to: '/entrainement/sous-reseaux',
      xp: 20,
      check: (progress) => progress.subnetCorrect >= 10,
    },
  ];
}
