const RESEND_API_URL = 'https://api.resend.com/emails';

function apiKey() {
  return (process.env.RESEND_API_KEY || '').trim();
}

function fromAddress() {
  return (process.env.MAIL_FROM || '').trim();
}

export function isMailConfigured() {
  return Boolean(apiKey() && fromAddress());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes }) {
  const key = apiKey();
  const from = fromAddress();
  if (!key || !from) return { ok: false, error: 'email_not_configured' };

  const safeName = escapeHtml(name || '');
  const safeUrl = escapeHtml(resetUrl);
  const subject = 'Réinitialiser votre mot de passe Netelier';

  const text = [
    `Bonjour ${name || ''},`,
    '',
    'Vous avez demandé à réinitialiser votre mot de passe Netelier.',
    'Ouvrez ce lien pour choisir un nouveau mot de passe :',
    resetUrl,
    '',
    `Ce lien est valable ${expiresMinutes} minutes et ne fonctionne qu'une seule fois.`,
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
    '',
    "L'équipe Netelier",
  ].join('\n');

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #1f2937;">
      <p>Bonjour ${safeName},</p>
      <p>Vous avez demandé à réinitialiser votre mot de passe Netelier.</p>
      <p>
        <a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; border-radius: 8px; background: #0f766e; color: #ffffff; text-decoration: none; font-weight: 600;">
          Choisir un nouveau mot de passe
        </a>
      </p>
      <p>Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br />
        <a href="${safeUrl}">${safeUrl}</a>
      </p>
      <p>Ce lien est valable ${expiresMinutes} minutes et ne fonctionne qu'une seule fois.</p>
      <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.</p>
      <p>L'équipe Netelier</p>
    </div>
  `.trim();

  try {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!res.ok) {
      const details = await res.text().catch(() => '');
      console.error('resend error', res.status, details);
      return { ok: false, error: 'email_send_failed' };
    }
    return { ok: true };
  } catch (error) {
    console.error('resend request failed', error);
    return { ok: false, error: 'email_send_failed' };
  }
}
