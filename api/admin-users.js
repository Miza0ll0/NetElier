import { ensureSchema, getSql, isPlainObject } from './_lib/db.js';
import { authenticate } from './_lib/auth.js';
import { getMethod, readBodyText, sendJson } from './_lib/http.js';

function countEntries(value) {
  return isPlainObject(value) ? Object.keys(value).length : 0;
}

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  const method = getMethod(req);
  if (method !== 'GET' && method !== 'DELETE') {
    return sendJson(res, { error: 'method_not_allowed' }, 405);
  }

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);
    if (!auth.user.isAdmin) return sendJson(res, { error: 'forbidden' }, 403);

    if (method === 'DELETE') {
      let targetId = null;
      const queryId = req.query?.id ?? req.query?.userId;
      if (queryId !== undefined && queryId !== null && queryId !== '') {
        targetId = Number(queryId);
      } else {
        const body = await readBodyText(req, 4 * 1024);
        if (body.error) return sendJson(res, { error: body.error }, 413);
        if (body.text) {
          try {
            const payload = JSON.parse(body.text);
            targetId = Number(payload?.id ?? payload?.userId);
          } catch {
            return sendJson(res, { error: 'invalid_json' }, 400);
          }
        }
      }
      if (!Number.isInteger(targetId) || targetId <= 0) {
        return sendJson(res, { error: 'invalid_id' }, 400);
      }
      if (targetId === auth.user.id) {
        return sendJson(res, { error: 'cannot_delete_self' }, 400);
      }
      await sql`DELETE FROM user_events WHERE user_id = ${targetId}`;
      await sql`DELETE FROM user_progress WHERE user_id = ${targetId}`;
      const deleted = await sql`DELETE FROM users WHERE id = ${targetId} RETURNING id`;
      if (deleted.length === 0) return sendJson(res, { error: 'not_found' }, 404);
      return sendJson(res, { deleted: true, id: targetId });
    }

    const activityFor = Number(req.query?.activityFor ?? req.query?.activityUserId);
    if (Number.isInteger(activityFor) && activityFor > 0) {
      const events = await sql`
        SELECT id, event_type, page_or_resource, duration_seconds, metadata, created_at
        FROM user_events
        WHERE user_id = ${activityFor}
        ORDER BY created_at DESC
        LIMIT 20
      `;
      return sendJson(res, {
        events: events.map((event) => ({
          id: event.id,
          eventType: event.event_type,
          resource: event.page_or_resource ?? null,
          durationSeconds: event.duration_seconds ?? null,
          metadata: isPlainObject(event.metadata) ? event.metadata : {},
          createdAt: event.created_at,
        })),
      });
    }

    const rows = await sql`
      SELECT u.id, u.name, u.email, u.is_admin, u.created_at, u.last_login_at, u.firebase_uid,
             u.total_active_seconds, u.last_seen_at, u.last_path,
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
        firebaseUid: row.firebase_uid ?? null,
        isAdmin: Boolean(row.is_admin),
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
        totalActiveSeconds: Number(row.total_active_seconds ?? 0),
        lastSeenAt: row.last_seen_at ?? null,
        lastPath: row.last_path ?? null,
        labs: countEntries(progress.labs),
        lessons: countEntries(progress.lessons),
        tickets: countEntries(progress.tickets),
        cyberRooms: countEntries(progress.cyberRooms),
        quizBest: typeof progress.quizBest === 'number' ? progress.quizBest : 0,
        progressUpdatedAt: row.progress_updated_at,
      };
    });

    return sendJson(res, { users });
  } catch (error) {
    console.error('admin-users function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
