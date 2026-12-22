import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'netelier_session';
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;
export const PASSWORD_RESET_TTL_MINUTES = 60;
const PASSWORD_RESET_MIN_INTERVAL_SECONDS = 60;
const MAX_BODY_BYTES = 64 * 1024;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !parts[1] || !parts[2]) return false;
  try {
    const expected = Buffer.from(parts[2], 'hex');
    if (expected.length === 0) return false;
    const actual = scryptSync(password, parts[1], expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      const raw = part.slice(index + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return '';
}

export function sessionCookie(token, maxAgeSeconds = SESSION_MAX_AGE) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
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

export function adminEmailFromEnv() {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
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

export async function createSession(sql, userId) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, ${expiresAt}::timestamptz)
  `;
  return token;
}

export function passwordResetMinIntervalSeconds() {
  return PASSWORD_RESET_MIN_INTERVAL_SECONDS;
}

/** Crée un jeton de réinitialisation à usage unique, stocké haché, et invalide les anciens jetons du compte. */
export async function createPasswordReset(sql, userId) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000).toISOString();
  await sql`DELETE FROM password_resets WHERE user_id = ${userId}`;
  await sql`DELETE FROM password_resets WHERE expires_at < NOW()`;
  await sql`
    INSERT INTO password_resets (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, ${expiresAt}::timestamptz)
  `;
  return token;
}

export async function destroySession(sql, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || token.length > 200) return;
  await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
}

export async function getSession(sql, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || token.length > 200) return null;
  const rows = await sql`
    SELECT u.id, u.name, u.email, u.is_admin, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > NOW()
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return { tokenHash: hashToken(token), user: publicUser(rows[0]) };
}
