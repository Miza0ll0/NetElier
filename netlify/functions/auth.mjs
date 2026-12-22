import { ensureSchema, getSql, json } from '../lib/db.mjs';
import {
  PASSWORD_RESET_TTL_MINUTES,
  SESSION_MAX_AGE,
  adminEmailFromEnv,
  clearSessionCookie,
  createPasswordReset,
  createSession,
  destroySession,
  getSession,
  hashPassword,
  hashToken,
  passwordResetMinIntervalSeconds,
  publicUser,
  readJson,
  sessionCookie,
  verifyPassword,
} from '../lib/auth.mjs';
import { isMailConfigured, sendPasswordResetEmail } from '../lib/mail.mjs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESET_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function siteOrigin(request) {
  const configured = (process.env.URL || process.env.DEPLOY_PRIME_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  try {
    return new URL(request.url).origin;
  } catch {
    return '';
  }
}

export default async function handler(request) {
  const sql = getSql();
  if (!sql) return json({ error: 'database_not_configured' }, 503);

  const method = request.method.toUpperCase();

  try {
    await ensureSchema(sql);

    if (method === 'GET') {
      const session = await getSession(sql, request);
      if (!session) return json({ error: 'unauthenticated' }, 401);
      return json({ user: session.user });
    }

    if (method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    const parsed = await readJson(request);
    if ('error' in parsed) {
      return json({ error: parsed.error }, parsed.error === 'payload_too_large' ? 413 : 400);
    }

    const payload = parsed.payload;
    const action = typeof payload.action === 'string' ? payload.action : '';

    if (action === 'register') {
      const name = typeof payload.name === 'string' ? payload.name.trim().replace(/\s+/g, ' ') : '';
      const email = normalizeEmail(payload.email);
      const password = typeof payload.password === 'string' ? payload.password : '';

      if (name.length < 2 || name.length > 60) return json({ error: 'invalid_name' }, 400);
      if (!EMAIL_PATTERN.test(email) || email.length > 254) return json({ error: 'invalid_email' }, 400);
      if (password.length < 8 || password.length > 200) return json({ error: 'weak_password' }, 400);

      const existing = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`;
      if (existing.length > 0) return json({ error: 'email_taken' }, 409);

      const countRows = await sql`SELECT COUNT(*)::int AS count FROM users`;
      const isFirst = Number(countRows[0]?.count ?? 0) === 0;
      const adminEmail = adminEmailFromEnv();
      const isAdmin = isFirst || (adminEmail !== '' && adminEmail === email);

      let rows;
      try {
        rows = await sql`
          INSERT INTO users (name, email, password_hash, is_admin, last_login_at)
          VALUES (${name}, ${email}, ${hashPassword(password)}, ${isAdmin}, NOW())
          RETURNING id, name, email, is_admin, created_at
        `;
      } catch (error) {
        if (error?.code === '23505' || String(error?.message ?? '').includes('duplicate key')) {
          return json({ error: 'email_taken' }, 409);
        }
        throw error;
      }

      const user = publicUser(rows[0]);
      const token = await createSession(sql, user.id);
      return json({ user }, 201, { 'Set-Cookie': sessionCookie(token, SESSION_MAX_AGE) });
    }

    if (action === 'login') {
      const email = normalizeEmail(payload.email);
      const password = typeof payload.password === 'string' ? payload.password : '';
      if (!email || !password) return json({ error: 'invalid_credentials' }, 401);

      const rows = await sql`
        SELECT id, name, email, password_hash, is_admin, created_at
        FROM users
        WHERE email = ${email}
        LIMIT 1
      `;
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return json({ error: 'invalid_credentials' }, 401);
      }

      const adminEmail = adminEmailFromEnv();
      let isAdmin = Boolean(rows[0].is_admin);
      if (!isAdmin && adminEmail !== '' && adminEmail === email) {
        await sql`UPDATE users SET is_admin = TRUE WHERE id = ${rows[0].id}`;
        isAdmin = true;
      }
      await sql`UPDATE users SET last_login_at = NOW() WHERE id = ${rows[0].id}`;
      await sql`DELETE FROM sessions WHERE expires_at < NOW()`;

      const token = await createSession(sql, rows[0].id);
      return json(
        { user: publicUser({ ...rows[0], is_admin: isAdmin }) },
        200,
        { 'Set-Cookie': sessionCookie(token, SESSION_MAX_AGE) },
      );
    }

    if (action === 'request-password-reset') {
      const email = normalizeEmail(payload.email);
      if (!EMAIL_PATTERN.test(email) || email.length > 254) return json({ error: 'invalid_email' }, 400);
      if (!isMailConfigured()) return json({ error: 'email_not_configured' }, 503);

      const rows = await sql`SELECT id, name FROM users WHERE email = ${email} LIMIT 1`;
      if (rows.length > 0) {
        const userId = rows[0].id;
        const recent = await sql`
          SELECT 1 FROM password_resets
          WHERE user_id = ${userId}
            AND created_at > NOW() - (${passwordResetMinIntervalSeconds()} * INTERVAL '1 second')
          LIMIT 1
        `;
        if (recent.length === 0) {
          const token = await createPasswordReset(sql, userId);
          const origin = siteOrigin(request);
          const resetUrl = `${origin}/reinitialiser-mot-de-passe?token=${encodeURIComponent(token)}`;
          const sent = await sendPasswordResetEmail({
            to: email,
            name: rows[0].name,
            resetUrl,
            expiresMinutes: PASSWORD_RESET_TTL_MINUTES,
          });
          if (!sent.ok) {
            return json({ error: sent.error === 'email_not_configured' ? 'email_not_configured' : 'email_send_failed' }, 502);
          }
        }
      }
      // Réponse identique que le compte existe ou non, pour ne pas révéler les e-mails inscrits.
      return json({ ok: true }, 200);
    }

    if (action === 'reset-password') {
      const token = typeof payload.token === 'string' ? payload.token.trim() : '';
      const password = typeof payload.password === 'string' ? payload.password : '';
      if (!RESET_TOKEN_PATTERN.test(token)) return json({ error: 'invalid_token' }, 400);
      if (password.length < 8 || password.length > 200) return json({ error: 'weak_password' }, 400);

      const rows = await sql`
        SELECT user_id FROM password_resets
        WHERE token_hash = ${hashToken(token)} AND expires_at > NOW()
        LIMIT 1
      `;
      if (rows.length === 0) return json({ error: 'invalid_token' }, 400);

      const userId = rows[0].user_id;
      await sql`UPDATE users SET password_hash = ${hashPassword(password)} WHERE id = ${userId}`;
      // Jeton à usage unique : on supprime tous les jetons du compte, et on ferme les sessions ouvertes.
      await sql`DELETE FROM password_resets WHERE user_id = ${userId}`;
      await sql`DELETE FROM sessions WHERE user_id = ${userId}`;

      const userRows = await sql`
        SELECT id, name, email, is_admin, created_at FROM users WHERE id = ${userId} LIMIT 1
      `;
      if (userRows.length === 0) return json({ error: 'invalid_token' }, 400);

      const user = publicUser(userRows[0]);
      const sessionToken = await createSession(sql, userId);
      return json({ user }, 200, { 'Set-Cookie': sessionCookie(sessionToken, SESSION_MAX_AGE) });
    }

    if (action === 'logout') {
      await destroySession(sql, request);
      return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
    }

    return json({ error: 'invalid_action' }, 400);
  } catch (error) {
    console.error('auth function error', error);
    return json({ error: 'server_error' }, 500);
  }
}
