import { ensureSchema, getSql, isPlainObject, json } from '../lib/db.mjs';
import { authenticate } from '../lib/auth.mjs';

const MAX_BODY_BYTES = 256 * 1024;

export default async function handler(request) {
  const sql = getSql();
  if (!sql) return json({ error: 'database_not_configured' }, 503);

  const method = request.method.toUpperCase();

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, request);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const userId = auth.user.id;

    if (method === 'GET') {
      const rows = await sql`
        SELECT data, updated_at FROM user_progress WHERE user_id = ${userId}
      `;
      if (rows.length === 0) return json({ progress: null, updatedAt: null });
      return json({ progress: rows[0].data, updatedAt: rows[0].updated_at });
    }

    if (method === 'PUT') {
      const rawBody = await request.text();
      if (rawBody.length > MAX_BODY_BYTES) return json({ error: 'payload_too_large' }, 413);

      let payload;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return json({ error: 'invalid_json' }, 400);
      }
      if (!isPlainObject(payload?.progress)) return json({ error: 'invalid_progress' }, 400);

      const rows = await sql`
        INSERT INTO user_progress (user_id, data, updated_at)
        VALUES (${userId}, ${JSON.stringify(payload.progress)}::jsonb, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
        RETURNING updated_at
      `;

      return json({ saved: true, updatedAt: rows[0]?.updated_at ?? null });
    }

    return json({ error: 'method_not_allowed' }, 405);
  } catch (error) {
    console.error('progress function error', error);
    return json({ error: 'server_error' }, 500);
  }
}
