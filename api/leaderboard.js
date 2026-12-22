import { ensureSchema, getSql, isPlainObject } from './_lib/db.js';
import { authenticate } from './_lib/auth.js';
import { getMethod, sendJson } from './_lib/http.js';

function countEntries(value) {
  return isPlainObject(value) ? Object.keys(value).length : 0;
}

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  const method = getMethod(req);
  if (method !== 'GET') return sendJson(res, { error: 'method_not_allowed' }, 405);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);

    const rows = await sql`
      SELECT u.name, p.data AS progress
      FROM users u
      LEFT JOIN user_progress p ON p.user_id = u.id
    `;

    const users = rows
      .map((row) => {
        const progress = isPlainObject(row.progress) ? row.progress : {};
        return {
          name: row.name,
          labs: countEntries(progress.labs),
          tickets: countEntries(progress.tickets),
          quizBest: typeof progress.quizBest === 'number' ? progress.quizBest : 0,
          cyberRooms: countEntries(progress.cyberRooms),
        };
      })
      .sort((a, b) => {
        if (b.labs !== a.labs) return b.labs - a.labs;
        if (b.tickets !== a.tickets) return b.tickets - a.tickets;
        return b.quizBest - a.quizBest;
      })
      .slice(0, 10);

    return sendJson(res, { users });
  } catch (error) {
    console.error('leaderboard function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}