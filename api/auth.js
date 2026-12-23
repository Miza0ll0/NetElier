import { ensureSchema, getSql } from './_lib/db.js';
import { authenticate, publicUser } from './_lib/auth.js';
import { getMethod, readBodyText, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  const method = getMethod(req);
  if (method !== 'GET' && method !== 'PUT' && method !== 'DELETE') {
    return sendJson(res, { error: 'method_not_allowed' }, 405);
  }

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);

    if (method === 'PUT') {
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
      const name = typeof payload.name === 'string' ? payload.name.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
      if (name.length < 2) return sendJson(res, { error: 'invalid_name' }, 400);
      const rows = await sql`
        UPDATE users SET name = ${name} WHERE id = ${auth.user.id}
        RETURNING id, name, email, is_admin, created_at
      `;
      if (rows.length === 0) return sendJson(res, { error: 'not_found' }, 404);
      return sendJson(res, { user: publicUser(rows[0]) });
    }

    if (method === 'DELETE') {
      await sql`DELETE FROM user_events WHERE user_id = ${auth.user.id}`;
      await sql`DELETE FROM user_progress WHERE user_id = ${auth.user.id}`;
      await sql`DELETE FROM users WHERE id = ${auth.user.id}`;
      return sendJson(res, { deleted: true });
    }

    return sendJson(res, { user: auth.user });
  } catch (error) {
    console.error('auth function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
