import { ensureSchema, getSql, isPlainObject, json } from '../lib/db.mjs';
import { authenticate } from '../lib/auth.mjs';

function countEntries(value) {
  return isPlainObject(value) ? Object.keys(value).length : 0;
}

export default async function handler(request) {
  const sql = getSql();
  if (!sql) return json({ error: 'database_not_configured' }, 503);

  const method = request.method.toUpperCase();
  if (method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, request);
    if (auth.error) return json({ error: auth.error }, auth.status);
    if (!auth.user.isAdmin) return json({ error: 'forbidden' }, 403);

    const rows = await sql`
      SELECT u.id, u.name, u.email, u.is_admin, u.created_at, u.last_login_at,
             p.data AS progress, p.updated_at AS progress_updated_at
      FROM users u
      LEFT JOIN user_progress p ON p.user_id = u.id
      ORDER BY u.created_at ASC
    `;

    const users = rows.map((row) => {
      const progress = isPlainObject(row.progress) ? row.progress : {};
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        isAdmin: Boolean(row.is_admin),
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
        labs: countEntries(progress.labs),
        lessons: countEntries(progress.lessons),
        tickets: countEntries(progress.tickets),
        cyberRooms: countEntries(progress.cyberRooms),
        quizBest: typeof progress.quizBest === 'number' ? progress.quizBest : 0,
        progressUpdatedAt: row.progress_updated_at,
      };
    });

    return json({ users });
  } catch (error) {
    console.error('admin-users function error', error);
    return json({ error: 'server_error' }, 500);
  }
}
