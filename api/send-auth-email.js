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

function parseSender(raw) {
  const value = (raw || '').trim();
  const match = /^"?([^"<]*?)"?\s*<([^>]+)>$/.exec(value);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: '', email: value };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHtml({ isReset, link }) {
  const title = isReset ? 'Réinitialisez votre mot de passe' : 'Vérifiez votre adresse e-mail';
  const intro = isReset
    ? "Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe."
    : "Merci de rejoindre Netelier. Confirmez votre adresse e-mail pour activer votre compte et accéder à votre parcours.";
  const cta = isReset ? 'Réinitialiser mon mot de passe' : 'Vérifier mon e-mail';
  const href = escapeHtml(link);
  const linkHtml = escapeHtml(link);
  const font = "Arial, Helvetica, sans-serif";

  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#090d0c; color:#d1d5db; font-family:${font};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#090d0c" style="background-color:#090d0c; margin:0; padding:0; width:100%;">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; max-width:600px; margin:0 auto;">
          <tr>
            <td bgcolor="#11181c" style="background-color:#11181c; border:1px solid #1f2a2e; border-radius:14px; padding:28px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
                <tr>
                  <td style="padding:0 0 24px 0; border-bottom:1px solid #1f2a2e;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="font-family:${font}; font-size:24px; font-weight:700; letter-spacing:-0.3px; color:#ffffff; line-height:28px;">
                          Net<span style="color:#a3e635;">elier</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top:4px; font-family:${font}; font-size:11px; font-weight:700; letter-spacing:1.6px; text-transform:uppercase; color:#a3e635; line-height:16px;">
                          L'atelier réseau
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:28px 0 0 0;">
                    <h1 style="margin:0 0 14px 0; font-family:${font}; font-size:22px; font-weight:700; line-height:28px; color:#ffffff;">${escapeHtml(title)}</h1>
                    <p style="margin:0 0 24px 0; font-family:${font}; font-size:15px; line-height:23px; color:#d1d5db;">Bonjour,</p>
                    <p style="margin:0 0 28px 0; font-family:${font}; font-size:15px; line-height:23px; color:#d1d5db;">${escapeHtml(intro)}</p>
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
                      <tr>
                        <td align="center" bgcolor="#a3e635" style="border-radius:8px; background-color:#a3e635;">
                          <a href="${href}" target="_blank" style="display:inline-block; padding:14px 26px; font-family:${font}; font-size:15px; font-weight:700; line-height:20px; color:#090d0c; text-decoration:none; border-radius:8px;">${cta}</a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:0 0 8px 0; font-family:${font}; font-size:13px; line-height:20px; color:#9ca3af;">Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :</p>
                    <p style="margin:0; font-family:${font}; font-size:13px; line-height:20px; color:#a3e635; word-break:break-all; overflow-wrap:anywhere;">
                      <a href="${href}" target="_blank" style="color:#a3e635; text-decoration:underline; word-break:break-all; overflow-wrap:anywhere;">${linkHtml}</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 8px 0 8px;">
              <p style="margin:0; font-family:${font}; font-size:12px; line-height:18px; color:#6b7280; text-align:center;">Ce lien expire rapidement et ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildEmailContent({ isReset, link }) {
  const subject = isReset
    ? 'Réinitialisation de votre mot de passe Netelier'
    : 'Vérification de votre adresse e-mail Netelier';
  const text = isReset
    ? `Bonjour,\n\nVous avez demandé à réinitialiser votre mot de passe.\n\nCliquez sur ce lien pour choisir un nouveau mot de passe :\n${link}\n\nCe lien expire rapidement et ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`
    : `Bonjour,\n\nMerci de rejoindre Netelier. Confirmez votre adresse e-mail pour activer votre compte.\n\nOuvrez ce lien pour vérifier votre adresse e-mail :\n${link}\n\nCe lien expire rapidement et ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`;
  return { subject, text, html: buildEmailHtml({ isReset, link }) };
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
  const sender = parseSender(process.env.EMAIL_FROM || '');

  if (!smtpHost || !smtpUser || !smtpPass || !sender.email || !Number.isFinite(smtpPort)) {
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
    const { subject, text, html } = buildEmailContent({ isReset, link });

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: sender.name ? { name: sender.name, address: sender.email } : sender.email,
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
