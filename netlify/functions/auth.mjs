import { ensureSchema, getSql, json } from '../lib/db.mjs';
import {
  SESSION_MAX_AGE,
  adminEmailFromEnv,
  clearSessionCookie,
  createSession,
  destroySession,
  getSession,
  hashPassword,
  publicUser,
  readJson,
  sessionCookie,
  verifyPassword,
} from '../lib/auth.mjs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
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
