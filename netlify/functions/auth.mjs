import { ensureSchema, getSql, json } from '../lib/db.mjs';
import { authenticate } from '../lib/auth.mjs';

export default async function handler(request) {
  const sql = getSql();
  if (!sql) return json({ error: 'database_not_configured' }, 503);

  const method = request.method.toUpperCase();
  if (method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, request);
    if (auth.error) return json({ error: auth.error }, auth.status);

    return json({ user: auth.user });
  } catch (error) {
    console.error('auth function error', error);
    return json({ error: 'server_error' }, 500);
  }
}
