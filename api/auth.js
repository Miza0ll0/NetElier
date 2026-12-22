import { ensureSchema, getSql } from './_lib/db.js';
import { authenticate } from './_lib/auth.js';
import { getMethod, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  const method = getMethod(req);
  if (method !== 'GET') return sendJson(res, { error: 'method_not_allowed' }, 405);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);

    return sendJson(res, { user: auth.user });
  } catch (error) {
    console.error('auth function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
