/** Petits utilitaires HTTP pour les fonctions serverless Vercel (API Node req/res). */

export function sendJson(res, body, status = 200, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.end(JSON.stringify(body));
}

export function getMethod(req) {
  return String(req.method || 'GET').toUpperCase();
}

export function getHeader(req, name) {
  const raw = req.headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return typeof raw === 'string' ? raw : '';
}

/**
 * Lit le corps de la requête en texte, avec une limite de taille.
 * Vercel peut avoir déjà analysé le corps (req.body) ; sinon on lit le flux.
 */
export async function readBodyText(req, maxBytes) {
  const declared = Number(getHeader(req, 'content-length') || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { error: 'payload_too_large' };
  }

  const body = req.body;
  if (body !== undefined && body !== null) {
    if (typeof body === 'string') {
      return body.length > maxBytes ? { error: 'payload_too_large' } : { text: body };
    }
    if (Buffer.isBuffer(body)) {
      return body.length > maxBytes ? { error: 'payload_too_large' } : { text: body.toString('utf8') };
    }
    const text = JSON.stringify(body);
    return text.length > maxBytes ? { error: 'payload_too_large' } : { text };
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) return { error: 'payload_too_large' };
    chunks.push(buffer);
  }
  return { text: Buffer.concat(chunks).toString('utf8') };
}
