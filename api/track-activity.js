import { ensureSchema, getSql, isPlainObject } from './_lib/db.js';
import { bearerToken } from './_lib/auth.js';
import { verifyFirebaseIdToken } from './_lib/firebase.js';
import { getMethod, readBodyText, sendJson } from './_lib/http.js';

const ALLOWED_EVENTS = new Set([
  'lesson_opened',
  'lesson_completed',
  'quiz_attempt',
  'ticket_solved',
  'certificate_downloaded',
]);

const MIN_HEARTBEAT_SECONDS = 5;
const MAX_HEARTBEAT_SECONDS = 120;
const MAX_RESOURCE_LENGTH = 300;
const MAX_METADATA_BYTES = 4096;

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

async function authenticateToken(sql, req) {
  const token = bearerToken(req);
  if (!token) return { error: 'unauthenticated', status: 401 };

  const verified = await verifyFirebaseIdToken(token);
  if (!verified.ok) {
    if (verified.error === 'firebase_not_configured') {
      return { error: 'firebase_not_configured', status: 503 };
    }
    if (verified.error === 'auth_unavailable') {
      return { error: 'auth_unavailable', status: 503 };
    }
    return { error: 'unauthenticated', status: 401 };
  }

  const claims = verified.token;
  if (!claims.email || !claims.emailVerified) {
    return { error: 'unauthenticated', status: 401 };
  }

  const rows = await sql`
    SELECT id FROM users WHERE firebase_uid = ${claims.uid} LIMIT 1
  `;
  if (rows.length === 0) return { error: 'user_not_found', status: 404 };

  return { userId: rows[0].id };
}

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  if (getMethod(req) !== 'POST') {
    return sendJson(res, { error: 'method_not_allowed' }, 405);
  }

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
  if (!isPlainObject(payload)) return sendJson(res, { error: 'invalid_payload' }, 400);

  try {
    await ensureSchema(sql);

    const auth = await authenticateToken(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);
    const userId = auth.userId;

    const type = cleanText(payload.type, 20).toLowerCase();
    const path = cleanText(payload.path, MAX_RESOURCE_LENGTH);

    if (type === 'heartbeat') {
      const rawSeconds = Number(payload.seconds);
      const seconds = Number.isFinite(rawSeconds)
        ? Math.min(MAX_HEARTBEAT_SECONDS, Math.max(MIN_HEARTBEAT_SECONDS, Math.round(rawSeconds)))
        : 30;

      await sql`
        UPDATE users
        SET total_active_seconds = total_active_seconds + ${seconds},
            last_seen_at = NOW(),
            last_path = COALESCE(${path || null}, last_path)
        WHERE id = ${userId}
      `;

      return sendJson(res, { ok: true, seconds });
    }

    if (type === 'event') {
      const eventType = cleanText(payload.event_type, 60).toLowerCase();
      if (!ALLOWED_EVENTS.has(eventType)) {
        return sendJson(res, { error: 'invalid_event_type' }, 400);
      }

      const resource = cleanText(payload.resource ?? payload.page_or_resource, MAX_RESOURCE_LENGTH);
      const rawMetadata = isPlainObject(payload.metadata) ? payload.metadata : {};
      const metadataJson = JSON.stringify(rawMetadata);
      if (metadataJson.length > MAX_METADATA_BYTES) {
        return sendJson(res, { error: 'metadata_too_large' }, 400);
      }

      const rawDuration = Number(payload.duration_seconds);
      const durationSeconds =
        Number.isFinite(rawDuration) && rawDuration >= 0
          ? Math.min(86400, Math.round(rawDuration))
          : null;

      const inserted = await sql`
        INSERT INTO user_events (user_id, event_type, page_or_resource, duration_seconds, metadata)
        VALUES (${userId}, ${eventType}, ${resource || null}, ${durationSeconds}, ${metadataJson}::jsonb)
        RETURNING id, created_at
      `;

      await sql`
        UPDATE users
        SET last_seen_at = NOW(),
            last_path = COALESCE(${path || resource || null}, last_path)
        WHERE id = ${userId}
      `;

      return sendJson(res, {
        ok: true,
        event: { id: inserted[0]?.id ?? null, createdAt: inserted[0]?.created_at ?? null },
      });
    }

    return sendJson(res, { error: 'invalid_type' }, 400);
  } catch (error) {
    console.error('track-activity function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
