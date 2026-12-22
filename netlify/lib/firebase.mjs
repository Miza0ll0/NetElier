import { createPublicKey, verify as cryptoVerify } from 'node:crypto';

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const KEY_CACHE_TTL_MS = 60 * 60 * 1000;

let keyCache = { keys: null, expiresAt: 0 };

export function getFirebaseProjectId() {
  return (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
}

async function fetchKeys(force = false) {
  const now = Date.now();
  if (!force && keyCache.keys && keyCache.expiresAt > now) return keyCache.keys;

  const res = await fetch(JWKS_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`firebase_jwks_${res.status}`);
  const data = await res.json();

  const keys = new Map();
  for (const jwk of Array.isArray(data?.keys) ? data.keys : []) {
    if (jwk && typeof jwk.kid === 'string') keys.set(jwk.kid, jwk);
  }
  if (keys.size === 0) throw new Error('firebase_jwks_empty');

  keyCache = { keys, expiresAt: now + KEY_CACHE_TTL_MS };
  return keys;
}

function decodePart(part) {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function verifySignature(signingInput, signature, jwk) {
  try {
    const key = createPublicKey({ key: jwk, format: 'jwk' });
    return cryptoVerify('RSA-SHA256', Buffer.from(signingInput), key, signature);
  } catch {
    return false;
  }
}

/**
 * Vérifie un jeton d'identité Firebase (JWT RS256 signé par Google).
 * Aucun secret n'est nécessaire : seules les clés publiques de Google et l'ID du projet servent.
 */
export async function verifyFirebaseIdToken(idToken) {
  const projectId = getFirebaseProjectId();
  if (!projectId) return { ok: false, error: 'firebase_not_configured' };
  if (typeof idToken !== 'string' || idToken.length === 0 || idToken.length > 4096) {
    return { ok: false, error: 'invalid_token' };
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) return { ok: false, error: 'invalid_token' };

  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);
  if (
    !header ||
    !payload ||
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    parts[2].length === 0
  ) {
    return { ok: false, error: 'invalid_token' };
  }

  let keys;
  try {
    keys = await fetchKeys();
  } catch (error) {
    console.error('firebase jwks fetch failed', error);
    return { ok: false, error: 'auth_unavailable' };
  }

  let jwk = keys.get(header.kid);
  if (!jwk) {
    try {
      keys = await fetchKeys(true);
      jwk = keys.get(header.kid);
    } catch (error) {
      console.error('firebase jwks refresh failed', error);
      return { ok: false, error: 'auth_unavailable' };
    }
  }
  if (!jwk) return { ok: false, error: 'invalid_token' };

  const signature = Buffer.from(parts[2], 'base64url');
  if (signature.length === 0) return { ok: false, error: 'invalid_token' };
  if (!verifySignature(`${parts[0]}.${parts[1]}`, signature, jwk)) {
    return { ok: false, error: 'invalid_token' };
  }

  const now = Math.floor(Date.now() / 1000);
  const issuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId || payload.iss !== issuer) {
    return { ok: false, error: 'invalid_token' };
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return { ok: false, error: 'invalid_token' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    return { ok: false, error: 'invalid_token' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > now + 60) {
    return { ok: false, error: 'invalid_token' };
  }

  return {
    ok: true,
    token: {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      emailVerified: payload.email_verified === true,
      name:
        typeof payload.name === 'string' ? payload.name.trim().replace(/\s+/g, ' ') : '',
      provider:
        typeof payload.firebase?.sign_in_provider === 'string'
          ? payload.firebase.sign_in_provider
          : '',
    },
  };
}
