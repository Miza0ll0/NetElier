import { randomBytes } from 'node:crypto';
import { isPlainObject } from './db.js';

export const SITE_URL = 'https://netelier.vercel.app';

// Nombre de labs du parcours (voir src/data/labs.ts). À mettre à jour si le catalogue change.
export const TOTAL_LABS = 16;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeCertificateCode(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

export function isValidCertificateCode(code) {
  return /^NET-\d{4}-[A-Z0-9]{4}$/.test(code);
}

export function generateCertificateCode(year = new Date().getFullYear()) {
  const bytes = randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `NET-${year}-${suffix}`;
}

export function countDone(value) {
  return isPlainObject(value) ? Object.keys(value).length : 0;
}

export function trainingHours(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.round((safe / 3600) * 10) / 10;
}

export function trainingHoursLabel(seconds) {
  const hours = trainingHours(seconds);
  const text = Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace('.', ',');
  return `${text} h`;
}

export function trainingTimeLabel(seconds) {
  const totalMinutes = Math.round(Math.max(0, Number(seconds) || 0) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${String(minutes).padStart(2, '0')}`;
}

/** Données publiques d'un certificat (aucune donnée sensible : ni e-mail, ni identifiant interne). */
export function buildCertificatePayload(row) {
  const progress = isPlainObject(row.progress) ? row.progress : {};
  const code = normalizeCertificateCode(row.certificate_code);
  const seconds = Number(row.total_active_seconds ?? 0);
  const quizBest = typeof progress.quizBest === 'number' ? progress.quizBest : 0;
  const quizTotal = typeof progress.quizTotal === 'number' ? progress.quizTotal : 0;
  const quizAttempts = typeof progress.quizAttempts === 'number' ? progress.quizAttempts : 0;

  return {
    code,
    name: row.name,
    issuedAt: row.certificate_issued_at ? new Date(row.certificate_issued_at).toISOString() : null,
    verificationUrl: `${SITE_URL}/verify/${code}`,
    verifyPath: `/verify/${code}`,
    totalActiveSeconds: seconds,
    trainingHours: trainingHours(seconds),
    trainingHoursLabel: trainingHoursLabel(seconds),
    trainingTimeLabel: trainingTimeLabel(seconds),
    metrics: {
      labs: countDone(progress.labs),
      lessons: countDone(progress.lessons),
      tickets: countDone(progress.tickets),
      rooms: countDone(progress.cyberRooms),
      quizBest,
      quizTotal,
      quizAttempts,
    },
  };
}
