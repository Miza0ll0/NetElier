import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { ensureSchema, getSql } from './_lib/db.js';
import { getMethod, readBodyText, sendJson, getHeader } from './_lib/http.js';

function initFirebaseAdmin() {
  if (getApps().length > 0) return;
  const projectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const serviceAccountRaw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!serviceAccountRaw) {
    console.error('delete-user: FIREBASE_SERVICE_ACCOUNT is missing');
    throw new Error('firebase_service_account_missing');
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(serviceAccountRaw);
  } catch {
    console.error('delete-user: FIREBASE_SERVICE_ACCOUNT is not valid JSON');
    throw new Error('invalid_service_account');
  }
  initializeApp({
    credential: cert(serviceAccount),
    projectId: projectId || undefined,
  });
}

function bearerToken(req) {
  const header = getHeader(req, 'authorization');
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

export default async function handler(req, res) {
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

  const token = bearerToken(req);
  if (!token) return sendJson(res, { error: 'unauthenticated' }, 401);

  const requestedUid =
    typeof payload.uid === 'string' ? payload.uid.trim() :
    typeof payload.targetUid === 'string' ? payload.targetUid.trim() :
    typeof payload.firebaseUid === 'string' ? payload.firebaseUid.trim() : '';
  const requestedId = Number(payload.id ?? payload.userId);

  const sql = getSql();

  let targetUid = requestedUid;
  if (!targetUid && Number.isInteger(requestedId) && requestedId > 0 && sql) {
    try {
      await ensureSchema(sql);
      const rows = await sql`SELECT firebase_uid FROM users WHERE id = ${requestedId} LIMIT 1`;
      if (typeof rows[0]?.firebase_uid === 'string' && rows[0].firebase_uid.trim()) {
        targetUid = rows[0].firebase_uid.trim();
      }
    } catch (error) {
      console.error('delete-user: database lookup failed', error);
    }
  }

  let decoded;
  try {
    initFirebaseAdmin();
    decoded = await getAuth().verifyIdToken(token);
  } catch (error) {
    console.error('delete-user: token verification failed', error);
    return sendJson(res, { error: 'unauthenticated' }, 401);
  }

  const requesterUid = typeof decoded.uid === 'string' ? decoded.uid : '';
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let isAdmin = Boolean(decoded.email && adminEmail && decoded.email.trim().toLowerCase() === adminEmail);

  if (!isAdmin && sql) {
    try {
      await ensureSchema(sql);
      const rows = await sql`SELECT is_admin FROM users WHERE firebase_uid = ${requesterUid} LIMIT 1`;
      isAdmin = Boolean(rows[0]?.is_admin);
    } catch (error) {
      console.error('delete-user: admin lookup failed', error);
    }
  }

  if (!targetUid) {
    if (Number.isInteger(requestedId) && requestedId > 0 && sql) {
      try {
        await ensureSchema(sql);
        const requesterRows = await sql`SELECT id FROM users WHERE firebase_uid = ${requesterUid} LIMIT 1`;
        const requesterNeonId = requesterRows[0]?.id;
        if (isAdmin || requesterNeonId === requestedId) {
          await sql`DELETE FROM user_events WHERE user_id = ${requestedId}`;
          await sql`DELETE FROM user_progress WHERE user_id = ${requestedId}`;
          const deleted = await sql`DELETE FROM users WHERE id = ${requestedId} RETURNING id`;
          if (deleted.length === 0) return sendJson(res, { error: 'not_found' }, 404);
          return sendJson(res, { deleted: true, id: requestedId });
        }
      } catch (error) {
        console.error('delete-user: database deletion failed', error);
        return sendJson(res, { error: 'server_error' }, 500);
      }
    }
    return sendJson(res, { error: 'invalid_uid' }, 400);
  }

  if (requesterUid !== targetUid && !isAdmin) {
    return sendJson(res, { error: 'forbidden' }, 403);
  }

  try {
    initFirebaseAdmin();
    try {
      await getAuth().deleteUser(targetUid);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
      if (code !== 'auth/user-not-found') {
        console.error('delete-user: Firebase deletion failed', error);
        return sendJson(res, { error: 'server_error' }, 500);
      }
    }

    if (sql) {
      try {
        await ensureSchema(sql);
        await sql`DELETE FROM user_events WHERE user_id IN (SELECT id FROM users WHERE firebase_uid = ${targetUid})`;
        await sql`DELETE FROM user_progress WHERE user_id IN (SELECT id FROM users WHERE firebase_uid = ${targetUid})`;
        await sql`DELETE FROM users WHERE firebase_uid = ${targetUid}`;
      } catch (error) {
        console.error('delete-user: database cleanup failed', error);
      }
    }

    return sendJson(res, { deleted: true, uid: targetUid });
  } catch (error) {
    console.error('delete-user: unexpected error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
