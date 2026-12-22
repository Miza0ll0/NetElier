import { verifyFirebaseIdToken } from './firebase.mjs';

const MAX_BODY_BYTES = 64 * 1024;

export function adminEmailFromEnv() {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    isAdmin: Boolean(row.is_admin),
    createdAt: row.created_at,
  };
}

export async function readJson(request, maxBytes = MAX_BODY_BYTES) {
  const raw = await request.text();
  if (raw.length > maxBytes) return { error: 'payload_too_large' };
  try {
    const payload = JSON.parse(raw);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { error: 'invalid_json' };
    }
    return { payload };
  } catch {
    return { error: 'invalid_json' };
  }
}

export function bearerToken(request) {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

async function linkLegacyUser(sql, claims, row) {
  const adminEmail = adminEmailFromEnv();
  const isAdmin = Boolean(row.is_admin) || (adminEmail !== '' && adminEmail === claims.email);
  const rows = await sql`
    UPDATE users
    SET firebase_uid = ${claims.uid},
        is_admin = ${isAdmin},
        last_login_at = NOW()
    WHERE id = ${row.id} AND firebase_uid IS NULL
    RETURNING id, name, email, is_admin, created_at
  `;
  return rows[0] ? publicUser(rows[0]) : null;
}

async function ensureFirebaseUser(sql, claims) {
  const email = claims.email;

  const linked = await sql`
    SELECT id, name, email, is_admin, created_at
    FROM users
    WHERE firebase_uid = ${claims.uid}
    LIMIT 1
  `;
  if (linked.length > 0) {
    const row = linked[0];
    const adminEmail = adminEmailFromEnv();
    const isAdmin = Boolean(row.is_admin) || (adminEmail !== '' && adminEmail === email);
    const name = (claims.name || row.name || '').slice(0, 60);
    const updated = await sql`
      UPDATE users
      SET name = ${name},
          email = ${email},
          is_admin = ${isAdmin},
          last_login_at = NOW()
      WHERE id = ${row.id}
      RETURNING id, name, email, is_admin, created_at
    `;
    return publicUser(updated[0]);
  }

  // Ancien compte créé avant Firebase : on le rattache par e-mail, uniquement si Firebase
  // a vérifié cette adresse (le jeton est déjà refusé plus haut sinon).
  const legacy = await sql`
    SELECT id, name, email, is_admin, created_at
    FROM users
    WHERE lower(email) = ${email} AND firebase_uid IS NULL
    LIMIT 1
  `;
  if (legacy.length > 0) {
    const user = await linkLegacyUser(sql, claims, legacy[0]);
    if (user) return user;
  }

  const countRows = await sql`SELECT COUNT(*)::int AS count FROM users`;
  const isFirst = Number(countRows[0]?.count ?? 0) === 0;
  const adminEmail = adminEmailFromEnv();
  const isAdmin = isFirst || (adminEmail !== '' && adminEmail === email);
  const fallbackName = email.split('@')[0] || 'Membre';
  const name = (claims.name || fallbackName).slice(0, 60);

  try {
    const inserted = await sql`
      INSERT INTO users (name, email, firebase_uid, is_admin, last_login_at)
      VALUES (${name}, ${email}, ${claims.uid}, ${isAdmin}, NOW())
      ON CONFLICT (firebase_uid)
      DO UPDATE SET
        name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
        email = EXCLUDED.email,
        last_login_at = NOW()
      RETURNING id, name, email, is_admin, created_at
    `;
    return publicUser(inserted[0]);
  } catch (error) {
    if (error?.code === '23505' || String(error?.message ?? '').includes('duplicate key')) {
      const retry = await sql`
        SELECT id, name, email, is_admin, created_at
        FROM users
        WHERE lower(email) = ${email} AND firebase_uid IS NULL
        LIMIT 1
      `;
      if (retry.length > 0) {
        const user = await linkLegacyUser(sql, claims, retry[0]);
        if (user) return user;
      }
    }
    throw error;
  }
}

/**
 * Authentifie la requête avec le jeton Firebase (en-tête `Authorization: Bearer …`),
 * puis crée ou met à jour le compte correspondant dans Neon.
 */
export async function authenticate(sql, request) {
  const token = bearerToken(request);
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
  if (!claims.email) return { error: 'unauthenticated', status: 401 };
  if (!claims.emailVerified) return { error: 'email_not_verified', status: 403 };

  const user = await ensureFirebaseUser(sql, claims);
  return { user, token: claims };
}
