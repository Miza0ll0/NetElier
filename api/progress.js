import { ensureSchema, getSql, isPlainObject } from './_lib/db.js';
import { authenticate } from './_lib/auth.js';
import { getMethod, readBodyText, sendJson } from './_lib/http.js';

const MAX_BODY_BYTES = 256 * 1024;

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  const method = getMethod(req);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);
    const userId = auth.user.id;

    if (method === 'GET') {
      const rows = await sql`
        SELECT data, updated_at FROM user_progress WHERE user_id = ${userId}
      `;
      if (rows.length === 0) return sendJson(res, { progress: null, updatedAt: null });
      return sendJson(res, { progress: rows[0].data, updatedAt: rows[0].updated_at });
    }

    if (method === 'PUT') {
      const body = await readBodyText(req, MAX_BODY_BYTES);
      if (body.error) return sendJson(res, { error: body.error }, 413);

      let payload;
      try {
        payload = JSON.parse(body.text);
      } catch {
        return sendJson(res, { error: 'invalid_json' }, 400);
      }
      if (!isPlainObject(payload?.progress)) return sendJson(res, { error: 'invalid_progress' }, 400);

      const rows = await sql`
        INSERT INTO user_progress (user_id, data, updated_at)
        VALUES (${userId}, ${JSON.stringify(payload.progress)}::jsonb, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
        RETURNING updated_at
      `;

      return sendJson(res, { saved: true, updatedAt: rows[0]?.updated_at ?? null });
    }

    return sendJson(res, { error: 'method_not_allowed' }, 405);
  } catch (error) {
    console.error('progress function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
