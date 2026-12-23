import * as QRCode from 'qrcode';
import { authFetch } from './firebase';
import { trackActivityEvent } from './activity';

export const CERTIFICATE_SITE_URL = 'https://netelier.vercel.app';

export interface CertificateMetrics {
  labs: number;
  lessons: number;
  tickets: number;
  rooms: number;
  quizBest: number;
  quizTotal: number;
  quizAttempts: number;
}

export interface CertificateData {
  code: string;
  name: string;
  issuedAt: string | null;
  verificationUrl: string;
  verifyPath: string;
  totalActiveSeconds: number;
  trainingHours: number;
  trainingHoursLabel: string;
  trainingTimeLabel: string;
  metrics: CertificateMetrics;
}

export class CertificateApiError extends Error {
  code: string;

  constructor(code: string) {
    super(code);
    this.name = 'CertificateApiError';
    this.code = code;
  }
}

export async function fetchCertificate(
  userId?: number,
): Promise<{ certificate: CertificateData; preview: boolean }> {
  const query = userId ? `?userId=${encodeURIComponent(String(userId))}` : '';
  let res: Response;
  try {
    res = await authFetch(`/api/certificate${query}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
  } catch {
    throw new CertificateApiError('sync_unavailable');
  }

  let payload: { certificate?: CertificateData; preview?: boolean; error?: string } | null = null;
  try {
    payload = (await res.json()) as { certificate?: CertificateData; preview?: boolean; error?: string };
  } catch {
    // Réponse non JSON.
  }

  if (!res.ok || !payload?.certificate) {
    throw new CertificateApiError(payload?.error || 'sync_unavailable');
  }

  const certificate = payload.certificate;
  if (!certificate.verificationUrl) {
    certificate.verificationUrl = `${CERTIFICATE_SITE_URL}/verify/${certificate.code}`;
  }
  if (!certificate.verifyPath) {
    certificate.verifyPath = `/verify/${certificate.code}`;
  }
  return { certificate, preview: Boolean(payload.preview) };
}

export function formatCertificateDate(value: string | null | undefined): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  }
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

/* -------------------------------------------------------------------------- */
/*  Rendu du certificat (canvas → aperçu + PDF paysage A4)                     */
/* -------------------------------------------------------------------------- */

const BASE_W = 1684;
const BASE_H = 1191;

const FONT_DISPLAY = '"Space Grotesk Variable", "Space Grotesk", "Inter Variable", sans-serif';
const FONT_SANS = '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

const COLORS = {
  bg: '#090d0c',
  bgSoft: '#0d1513',
  lime: '#a3e635',
  limeBright: '#c8f75a',
  teal: '#38e2c4',
  anthracite: '#2f3a37',
  text: '#f4f9f2',
  textSoft: '#c8d5cd',
  muted: '#93a39a',
  mutedDim: '#687a70',
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: 'left' | 'center' | 'right' = 'left',
): number {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, chars.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const previousAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((ch, index) => {
    ctx.fillText(ch, cursor, y);
    cursor += widths[index] + spacing;
  });
  ctx.textAlign = previousAlign;
  return total;
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  maxSize: number,
  minSize: number,
  maxWidth: number,
  family: string,
): number {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load(`700 82px ${FONT_DISPLAY}`),
      document.fonts.load(`500 22px ${FONT_SANS}`),
      document.fonts.load(`600 14px ${FONT_MONO}`),
    ]);
    await document.fonts.ready;
  } catch {
    // Polices de secours : le rendu reste lisible.
  }
}

function drawBackground(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  const limeGlow = ctx.createRadialGradient(
    BASE_W * 0.86,
    BASE_H * 0.06,
    0,
    BASE_W * 0.86,
    BASE_H * 0.06,
    BASE_W * 0.58,
  );
  limeGlow.addColorStop(0, 'rgba(163, 230, 53, 0.17)');
  limeGlow.addColorStop(0.42, 'rgba(163, 230, 53, 0.045)');
  limeGlow.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = limeGlow;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  const tealGlow = ctx.createRadialGradient(
    BASE_W * 0.08,
    BASE_H * 0.94,
    0,
    BASE_W * 0.08,
    BASE_H * 0.94,
    BASE_W * 0.5,
  );
  tealGlow.addColorStop(0, 'rgba(56, 226, 196, 0.11)');
  tealGlow.addColorStop(0.5, 'rgba(56, 226, 196, 0.025)');
  tealGlow.addColorStop(1, 'rgba(56, 226, 196, 0)');
  ctx.fillStyle = tealGlow;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  // Grille technique très discrète.
  ctx.save();
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= BASE_W; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, BASE_H);
    ctx.stroke();
  }
  for (let y = 0; y <= BASE_H; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(BASE_W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Anneaux géométriques dans les angles.
  ctx.save();
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.07)';
  ctx.lineWidth = 1.4;
  [230, 340, 450, 560].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(BASE_W - 40, -20, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(56, 226, 196, 0.06)';
  [170, 280, 390].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(0, BASE_H, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // Watermark monogramme réseau.
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.strokeStyle = COLORS.lime;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  const wx = BASE_W - 250;
  const wy = BASE_H - 140;
  ctx.beginPath();
  ctx.moveTo(wx, wy);
  ctx.lineTo(wx, wy - 230);
  ctx.lineTo(wx + 170, wy);
  ctx.lineTo(wx + 170, wy - 230);
  ctx.stroke();
  [
    [wx, wy],
    [wx, wy - 230],
    [wx + 170, wy],
    [wx + 170, wy - 230],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D): void {
  // Bordure extérieure anthracite.
  roundRectPath(ctx, 30, 30, BASE_W - 60, BASE_H - 60, 22);
  ctx.strokeStyle = '#2d3835';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Double bordure néon.
  const inset = 46;
  ctx.save();
  ctx.shadowColor = 'rgba(163, 230, 53, 0.55)';
  ctx.shadowBlur = 20;
  roundRectPath(ctx, inset, inset, BASE_W - inset * 2, BASE_H - inset * 2, 16);
  ctx.strokeStyle = COLORS.lime;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  const innerInset = inset + 12;
  roundRectPath(
    ctx,
    innerInset,
    innerInset,
    BASE_W - innerInset * 2,
    BASE_H - innerInset * 2,
    10,
  );
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Équerres géométriques aux quatre coins.
  const drawCorner = (x: number, y: number, sx: number, sy: number) => {
    ctx.save();
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 5;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.shadowColor = 'rgba(163, 230, 53, 0.5)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(x + sx * 86, y);
    ctx.lineTo(x + sx * 18, y);
    ctx.lineTo(x, y + sy * 18);
    ctx.lineTo(x, y + sy * 86);
    ctx.stroke();
    ctx.restore();
  };
  drawCorner(inset, inset, 1, 1);
  drawCorner(BASE_W - inset, inset, -1, 1);
  drawCorner(inset, BASE_H - inset, 1, -1);
  drawCorner(BASE_W - inset, BASE_H - inset, -1, -1);
}

function drawLogoMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  roundRectPath(ctx, x, y, size, size, size * 0.24);
  ctx.fillStyle = 'rgba(163, 230, 53, 0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const p = size / 64;
  const a: [number, number] = [x + 17 * p, y + 45 * p];
  const b: [number, number] = [x + 17 * p, y + 19 * p];
  const c: [number, number] = [x + 47 * p, y + 45 * p];
  const d: [number, number] = [x + 47 * p, y + 19 * p];

  ctx.save();
  ctx.strokeStyle = COLORS.lime;
  ctx.lineWidth = 4.2 * p;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.stroke();
  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.arc(a[0], a[1], 4.4 * p, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.lime;
  ctx.beginPath();
  ctx.arc(d[0], d[1], 4.4 * p, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeader(ctx: CanvasRenderingContext2D, data: CertificateData): void {
  const left = 108;
  const right = BASE_W - 108;

  drawLogoMark(ctx, left, 92, 64);

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 42px ${FONT_DISPLAY}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText('Netelier', left + 82, 136);
  const wordWidth = ctx.measureText('Netelier').width;
  ctx.fillStyle = COLORS.lime;
  ctx.fillText('.', left + 82 + wordWidth, 136);

  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.muted;
  drawTrackedText(ctx, "L'ATELIER RÉSEAU", left + 84, 164, 2.6, 'left');
  ctx.restore();

  // Pastille « Certificat officiel ».
  const chipW = 240;
  const chipH = 38;
  const chipX = right - chipW;
  const chipY = 92;
  roundRectPath(ctx, chipX, chipY, chipW, chipH, chipH / 2);
  ctx.fillStyle = 'rgba(163, 230, 53, 0.09)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  ctx.font = `600 11.5px ${FONT_MONO}`;
  ctx.fillStyle = '#d9ff8a';
  ctx.textBaseline = 'alphabetic';
  drawTrackedText(ctx, 'CERTIFICAT OFFICIEL', chipX + chipW / 2, chipY + 25, 2.2, 'center');
  ctx.restore();

  // Numéro unique.
  ctx.save();
  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const prefix = 'N° ';
  const totalWidth = ctx.measureText(prefix + data.code).width;
  const startX = right - totalWidth;
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(prefix, startX, 167);
  ctx.fillStyle = COLORS.lime;
  ctx.fillText(data.code, startX + ctx.measureText(prefix).width, 167);
  ctx.restore();

  // Filet de séparation.
  const line = ctx.createLinearGradient(left, 0, right, 0);
  line.addColorStop(0, 'rgba(163, 230, 53, 0)');
  line.addColorStop(0.18, 'rgba(163, 230, 53, 0.28)');
  line.addColorStop(0.82, 'rgba(163, 230, 53, 0.28)');
  line.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = line;
  ctx.fillRect(left, 197, right - left, 1.4);
}

function drawBody(ctx: CanvasRenderingContext2D, data: CertificateData): void {
  const center = BASE_W / 2;

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.lime;
  drawTrackedText(
    ctx,
    'RÉSEAUX · LINUX · CYBERSÉCURITÉ · DÉPANNAGE',
    center,
    252,
    4.2,
    'center',
  );
  ctx.restore();

  // Titre principal.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  fitFont(ctx, 'Certificat de Compétences', 700, 82, 54, 1340, FONT_DISPLAY);
  const titleGradient = ctx.createLinearGradient(0, 272, 0, 345);
  titleGradient.addColorStop(0, '#ffffff');
  titleGradient.addColorStop(0.62, '#f2ffd9');
  titleGradient.addColorStop(1, '#c7ee7f');
  ctx.fillStyle = titleGradient;
  ctx.shadowColor = 'rgba(163, 230, 53, 0.22)';
  ctx.shadowBlur = 28;
  ctx.fillText('Certificat de Compétences', center, 338);
  ctx.restore();

  // Ornement sous le titre.
  ctx.save();
  const ornament = ctx.createLinearGradient(center - 210, 0, center + 210, 0);
  ornament.addColorStop(0, 'rgba(163, 230, 53, 0)');
  ornament.addColorStop(0.5, 'rgba(163, 230, 53, 0.65)');
  ornament.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = ornament;
  ctx.fillRect(center - 210, 371, 184, 1.5);
  ctx.fillRect(center + 26, 371, 184, 1.5);
  ctx.fillStyle = COLORS.lime;
  ctx.save();
  ctx.translate(center, 372);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-4.5, -4.5, 9, 9);
  ctx.restore();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 12.5px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.muted;
  drawTrackedText(ctx, 'DÉCERNÉ À', center, 428, 4, 'center');
  ctx.restore();

  // Nom de l'apprenant.
  const name = (data.name || 'Apprenant').trim();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  fitFont(ctx, name, 700, 90, 42, 1280, FONT_DISPLAY);
  const nameWidth = ctx.measureText(name).width;
  const nameGradient = ctx.createLinearGradient(0, 450, 0, 530);
  nameGradient.addColorStop(0, '#ffffff');
  nameGradient.addColorStop(1, '#e4ffb8');
  ctx.fillStyle = nameGradient;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 18;
  ctx.fillText(name, center, 522);
  ctx.restore();

  // Ligne néon sous le nom.
  const underlineWidth = Math.min(520, Math.max(280, nameWidth * 0.5));
  const underline = ctx.createLinearGradient(
    center - underlineWidth / 2,
    0,
    center + underlineWidth / 2,
    0,
  );
  underline.addColorStop(0, 'rgba(163, 230, 53, 0)');
  underline.addColorStop(0.5, COLORS.lime);
  underline.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = underline;
  ctx.fillRect(center - underlineWidth / 2, 552, underlineWidth, 2.4);

  // Texte officiel.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 22px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.textSoft;
  ctx.fillText(
    "Pour avoir complété avec succès l'ensemble du parcours pratique Netelier",
    center,
    606,
  );
  ctx.fillText(
    'et démontré ses compétences en réseaux, sécurité, Linux et dépannage.',
    center,
    640,
  );
  ctx.restore();
}

function drawMetrics(ctx: CanvasRenderingContext2D, data: CertificateData): void {
  const metrics = data.metrics;
  const quizValue =
    metrics.quizAttempts > 0 && metrics.quizTotal > 0
      ? `${metrics.quizBest}/${metrics.quizTotal}`
      : metrics.quizTotal > 0
        ? `0/${metrics.quizTotal}`
        : '—';

  const cards = [
    { label: 'Leçons complétées', value: String(metrics.lessons) },
    { label: 'Tickets résolus', value: String(metrics.tickets) },
    { label: 'Salles terminées', value: String(metrics.rooms) },
    { label: 'Quiz réussi', value: quizValue },
    { label: 'Heures de pratique', value: data.trainingHoursLabel || '0 h' },
  ];

  const margin = 108;
  const gap = 16;
  const cardW = (BASE_W - margin * 2 - gap * (cards.length - 1)) / cards.length;
  const cardH = 146;
  const y = 700;

  cards.forEach((card, index) => {
    const x = margin + index * (cardW + gap);

    roundRectPath(ctx, x, y, cardW, cardH, 16);
    const fill = ctx.createLinearGradient(x, y, x, y + cardH);
    fill.addColorStop(0, 'rgba(163, 230, 53, 0.09)');
    fill.addColorStop(1, 'rgba(255, 255, 255, 0.018)');
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.26)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Petit index décoratif.
    ctx.save();
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(index + 1).padStart(2, '0'), x + 20, y + 28);
    ctx.restore();

    // Valeur.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    fitFont(ctx, card.value, 700, 46, 24, cardW - 40, FONT_DISPLAY);
    ctx.fillStyle = COLORS.limeBright;
    ctx.shadowColor = 'rgba(163, 230, 53, 0.3)';
    ctx.shadowBlur = 12;
    ctx.fillText(card.value, x + 20, y + 88);
    ctx.restore();

    // Libellé.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillStyle = '#a9b9af';
    ctx.fillText(card.label, x + 20, y + 122);
    ctx.restore();
  });
}

function drawSignature(ctx: CanvasRenderingContext2D, cx: number, topY: number): void {
  ctx.save();
  ctx.strokeStyle = COLORS.lime;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(163, 230, 53, 0.45)';
  ctx.shadowBlur = 10;

  // Écriture stylisée (boucles façon signature manuscrite).
  ctx.beginPath();
  ctx.moveTo(cx - 128, topY + 58);
  ctx.bezierCurveTo(cx - 112, topY + 18, cx - 86, topY + 6, cx - 80, topY + 44);
  ctx.bezierCurveTo(cx - 76, topY + 68, cx - 68, topY + 62, cx - 62, topY + 38);
  ctx.bezierCurveTo(cx - 54, topY + 4, cx - 36, topY + 4, cx - 30, topY + 42);
  ctx.bezierCurveTo(cx - 26, topY + 66, cx - 18, topY + 62, cx - 12, topY + 34);
  ctx.bezierCurveTo(cx - 4, topY + 2, cx + 14, topY + 2, cx + 20, topY + 42);
  ctx.bezierCurveTo(cx + 24, topY + 66, cx + 34, topY + 62, cx + 40, topY + 30);
  ctx.bezierCurveTo(cx + 46, topY + 2, cx + 66, topY + 4, cx + 72, topY + 40);
  ctx.bezierCurveTo(cx + 78, topY + 66, cx + 92, topY + 60, cx + 96, topY + 26);
  ctx.bezierCurveTo(cx + 100, topY + 4, cx + 122, topY + 8, cx + 128, topY + 34);
  ctx.stroke();

  // Paraphe final.
  ctx.beginPath();
  ctx.moveTo(cx - 144, topY + 66);
  ctx.bezierCurveTo(cx - 60, topY + 86, cx + 50, topY + 74, cx + 150, topY + 54);
  ctx.bezierCurveTo(cx + 162, topY + 51, cx + 148, topY + 70, cx + 112, topY + 74);
  ctx.stroke();
  ctx.restore();
}

interface SignatureImage {
  source: HTMLCanvasElement;
  width: number;
  height: number;
}

let signatureImagePromise: Promise<SignatureImage | null> | null = null;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = src;
  });
}

/**
 * Charge public/signature.png en Data URL (Base64), retire le fond clair,
 * teinte la signature en vert néon et recadre sur l'encre utile.
 */
async function loadSignatureImage(): Promise<SignatureImage | null> {
  if (signatureImagePromise) return signatureImagePromise;
  signatureImagePromise = (async () => {
    try {
      const response = await fetch('/signature.png', { cache: 'force-cache' });
      if (!response.ok) return null;
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) return null;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('signature_read_failed'));
        reader.readAsDataURL(blob);
      });
      if (!dataUrl.startsWith('data:image/')) return null;
      const image = await loadImageElement(dataUrl);
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) return null;

      const work = document.createElement('canvas');
      work.width = width;
      work.height = height;
      const workCtx = work.getContext('2d');
      if (!workCtx) return null;
      workCtx.drawImage(image, 0, 0, width, height);

      const pixels = workCtx.getImageData(0, 0, width, height);
      const data = pixels.data;
      const lime = { r: 163, g: 230, b: 53 };
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        const ink = Math.max(0, Math.min(1, (242 - luminance) / 190));
        const alpha = (data[i + 3] / 255) * ink;
        if (alpha < 0.06) {
          data[i + 3] = 0;
          continue;
        }
        data[i] = lime.r;
        data[i + 1] = lime.g;
        data[i + 2] = lime.b;
        data[i + 3] = Math.round(alpha * 255);
        const pixel = i / 4;
        const px = pixel % width;
        const py = Math.floor(pixel / width);
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      workCtx.putImageData(pixels, 0, 0);
      if (maxX < minX || maxY < minY) return null;

      const pad = 4;
      const cropX = Math.max(0, minX - pad);
      const cropY = Math.max(0, minY - pad);
      const cropW = Math.min(width, maxX + pad + 1) - cropX;
      const cropH = Math.min(height, maxY + pad + 1) - cropY;
      const cropped = document.createElement('canvas');
      cropped.width = cropW;
      cropped.height = cropH;
      const croppedCtx = cropped.getContext('2d');
      if (!croppedCtx) return null;
      croppedCtx.drawImage(work, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      return { source: cropped, width: cropW, height: cropH };
    } catch {
      return null;
    }
  })();
  return signatureImagePromise;
}

async function createQrImage(text: string): Promise<HTMLImageElement> {
  const dataUrl = await QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 480,
    color: { dark: '#090d0c', light: '#ffffff' },
  });
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('qr_generation_failed'));
    img.src = dataUrl;
  });
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  data: CertificateData,
  qrImage: HTMLImageElement,
  signature: SignatureImage | null,
): void {
  const left = 108;
  const right = BASE_W - 108;

  // Filet supérieur du pied de page.
  const divider = ctx.createLinearGradient(left, 0, right, 0);
  divider.addColorStop(0, 'rgba(163, 230, 53, 0.04)');
  divider.addColorStop(0.5, 'rgba(163, 230, 53, 0.22)');
  divider.addColorStop(1, 'rgba(163, 230, 53, 0.04)');
  ctx.fillStyle = divider;
  ctx.fillRect(left, 886, right - left, 1.2);

  // Date d'émission.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 11.5px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.muted;
  drawTrackedText(ctx, "DATE D'ÉMISSION", left, 936, 2.4, 'left');

  ctx.font = `600 25px ${FONT_DISPLAY}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(formatCertificateDate(data.issuedAt), left, 974);

  ctx.font = `500 14px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("Netelier · L'atelier réseau", left, 1004);
  ctx.fillStyle = COLORS.mutedDim;
  ctx.fillText('Certificat délivré électroniquement', left, 1028);
  ctx.restore();

  // Signature du fondateur.
  const center = BASE_W / 2;
  if (signature) {
    const maxW = 268;
    const maxH = 76;
    const ratio = Math.min(maxW / signature.width, maxH / signature.height);
    const drawW = signature.width * ratio;
    const drawH = signature.height * ratio;
    ctx.save();
    ctx.shadowColor = 'rgba(163, 230, 53, 0.35)';
    ctx.shadowBlur = 12;
    ctx.drawImage(signature.source, center - drawW / 2, 1006 - drawH, drawW, drawH);
    ctx.restore();
  } else {
    drawSignature(ctx, center, 922);
  }
  ctx.fillStyle = 'rgba(163, 230, 53, 0.32)';
  ctx.fillRect(center - 140, 1016, 280, 1.2);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  fitFont(ctx, 'Andriatantely Ny Anja Misaël', 600, 20, 13, 360, FONT_DISPLAY);
  ctx.fillStyle = COLORS.text;
  ctx.fillText('Andriatantely Ny Anja Misaël', center, 1046);
  ctx.font = `500 12.5px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.muted;
  ctx.fillText('Fondateur — Netelier', center, 1070);
  ctx.restore();

  // Bloc QR code.
  const qrSize = 146;
  const qrX = right - qrSize;
  const qrY = 916;
  ctx.save();
  ctx.shadowColor = 'rgba(163, 230, 53, 0.28)';
  ctx.shadowBlur = 26;
  roundRectPath(ctx, qrX, qrY, qrSize, qrSize, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.drawImage(qrImage, qrX + 10, qrY + 10, qrSize - 20, qrSize - 20);

  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 11.5px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.muted;
  drawTrackedText(ctx, 'VÉRIFICATION PUBLIQUE', qrX - 24, 960, 2, 'right');

  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.lime;
  ctx.fillText(data.code, qrX - 24, 990);

  ctx.font = `500 13.5px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.muted;
  ctx.fillText('Scanner le QR code', qrX - 24, 1016);

  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.mutedDim;
  ctx.fillText('netelier.vercel.app/verify', qrX - 24, 1040);
  ctx.restore();

  // Mention de bas de page.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.mutedDim;
  drawTrackedText(
    ctx,
    'DOCUMENT ÉLECTRONIQUE · AUTHENTICITÉ VÉRIFIABLE SUR NETELIER.VERCEL.APP/VERIFY',
    BASE_W / 2,
    1110,
    1.4,
    'center',
  );
  ctx.restore();
}

export async function renderCertificateCanvas(
  data: CertificateData,
  scale = 1,
): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const [qrImage, signature] = await Promise.all([
    createQrImage(data.verificationUrl || `${CERTIFICATE_SITE_URL}/verify/${data.code}`),
    loadSignatureImage(),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(BASE_W * scale);
  canvas.height = Math.round(BASE_H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');

  ctx.scale(scale, scale);
  drawBackground(ctx);
  drawFrame(ctx);
  drawHeader(ctx, data);
  drawBody(ctx, data);
  drawMetrics(ctx, data);
  drawFooter(ctx, data, qrImage, signature);
  return canvas;
}

export async function renderCertificatePreview(data: CertificateData): Promise<string> {
  const canvas = await renderCertificateCanvas(data, 1);
  return canvas.toDataURL('image/jpeg', 0.93);
}

/* -------------------------------------------------------------------------- */
/*  PDF paysage A4 (image JPEG intégrée, sans dépendance PDF)                 */
/* -------------------------------------------------------------------------- */

const PDF_PAGE_WIDTH = 841.89;
const PDF_PAGE_HEIGHT = 595.28;

function buildLandscapePdf(
  jpegBytes: Uint8Array,
  width: number,
  height: number,
): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let total = 0;

  const pushText = (text: string) => {
    const bytes = encoder.encode(text);
    chunks.push(bytes);
    total += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    total += bytes.length;
  };

  pushText('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const offsets: number[] = [];
  const addObject = (
    id: number,
    opening: string,
    stream?: Uint8Array,
    closing = '',
  ) => {
    offsets[id] = total;
    pushText(`${id} 0 obj\n${opening}`);
    if (stream) pushBytes(stream);
    pushText(`${closing}endobj\n`);
  };

  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>\n');
  addObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>\n');
  addObject(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\n`,
  );
  addObject(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
    jpegBytes,
    '\nendstream\n',
  );
  const content = `q ${PDF_PAGE_WIDTH} 0 0 ${PDF_PAGE_HEIGHT} 0 0 cm /Im0 Do Q\n`;
  addObject(5, `<< /Length ${content.length} >>\nstream\n${content}endstream\n`);

  const xrefStart = total;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let id = 1; id <= 5; id += 1) {
    xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  pushText(xref);

  const pdf = new Uint8Array(new ArrayBuffer(total));
  let cursor = 0;
  chunks.forEach((chunk) => {
    pdf.set(chunk, cursor);
    cursor += chunk.length;
  });
  return pdf;
}

export async function downloadCertificatePdf(data: CertificateData): Promise<void> {
  const canvas = await renderCertificateCanvas(data, 2);
  const jpegBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.95);
  });
  if (!jpegBlob) throw new Error('pdf_generation_failed');

  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildLandscapePdf(jpegBytes, canvas.width, canvas.height);
  const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(pdfBlob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `certificat-netelier-${data.code || 'netelier'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  trackActivityEvent('certificate_downloaded', `certificat-${data.code}.pdf`, {
    code: data.code,
    name: data.name,
  });
}
