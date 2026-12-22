import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import { getMethod, readBodyText, sendJson } from './_lib/http.js';

function initFirebaseAdmin() {
  if (getApps().length > 0) return;
  const projectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const serviceAccountRaw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!serviceAccountRaw) {
    console.error('send-auth-email: FIREBASE_SERVICE_ACCOUNT is missing');
    throw new Error('firebase_service_account_missing');
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(serviceAccountRaw);
  } catch {
    console.error('send-auth-email: FIREBASE_SERVICE_ACCOUNT is not valid JSON');
    throw new Error('invalid_service_account');
  }
  initializeApp({
    credential: cert(serviceAccount),
    projectId: projectId || undefined,
  });
}

function actionCodeSettings() {
  return {
    url: 'https://netelier.vercel.app/auth-action',
    handleCodeInApp: false,
  };
}

function extractParams(generatedLink) {
  const url = new URL(generatedLink);
  const mode = url.searchParams.get('mode') || '';
  const oobCode = url.searchParams.get('oobCode') || '';
  if (!mode || !oobCode) throw new Error('invalid_generated_link');
  return { mode, oobCode };
}

function buildFinalUrl(mode, oobCode) {
  return `https://netelier.vercel.app/auth-action?mode=${encodeURIComponent(mode)}&oobCode=${encodeURIComponent(oobCode)}`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default async function handler(req, res) {
  if (getMethod(req) !== 'POST') {
    return sendJson(res, { error: 'method_not_allowed' }, 405);
  }

  const body = await readBodyText(req, 8 * 1024);
  if (body.error) return sendJson(res, { error: body.error }, 413);

  let payload = {};
  if (body.text) {
    try {
      payload = JSON.parse(body.text);
    } catch {
      return sendJson(res, { error: 'invalid_json' }, 400);
    }
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const requestedType = typeof payload.type === 'string' ? payload.type.trim().toLowerCase() : '';
  const requestedMode = typeof payload.mode === 'string' ? payload.mode.trim().toLowerCase() : '';
  const isReset =
    requestedType === 'reset' ||
    requestedType === 'password_reset' ||
    requestedType === 'reset_password' ||
    requestedMode === 'resetpassword' ||
    requestedMode === 'reset_password';

  if (!email || !isValidEmail(email)) {
    return sendJson(res, { error: 'invalid_email' }, 400);
  }

  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = process.env.SMTP_PASS || '';
  const emailFrom = (process.env.EMAIL_FROM || '').trim();

  if (!smtpHost || !smtpUser || !smtpPass || !emailFrom || !Number.isFinite(smtpPort)) {
    return sendJson(res, { error: 'email_not_configured' }, 503);
  }

  try {
    initFirebaseAdmin();

    const auth = getAuth();
    const generatedLink = isReset
      ? await auth.generatePasswordResetLink(email, actionCodeSettings())
      : await auth.generateEmailVerificationLink(email, actionCodeSettings());

    const { mode, oobCode } = extractParams(generatedLink);
    const link = buildFinalUrl(mode, oobCode);

    const subject = isReset
      ? 'Réinitialisation de votre mot de passe Netelier'
      : 'Vérification de votre adresse e-mail Netelier';
    const text = isReset
      ? `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien :\n${link}\n\nCe lien est valable une heure.`
      : `Bonjour,\n\nPour vérifier votre adresse e-mail, ouvrez ce lien :\n${link}\n`;
    const html = isReset
      ? `<p>Bonjour,</p><p>Pour choisir un nouveau mot de passe, ouvrez ce lien :</p><p><a href="${link}">${link}</a></p><p>Ce lien est valable une heure.</p>`
      : `<p>Bonjour,</p><p>Pour vérifier votre adresse e-mail, ouvrez ce lien :</p><p><a href="${link}">${link}</a></p>`;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: emailFrom,
      to: email,
      subject,
      text,
      html,
    });

    return sendJson(res, { ok: true });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    if (isReset && (code === 'auth/user-not-found' || code === 'auth/invalid-email')) {
      // Ne pas révéler si l'adresse correspond à un compte existant.
      return sendJson(res, { ok: true });
    }
    console.error('send-auth-email function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}