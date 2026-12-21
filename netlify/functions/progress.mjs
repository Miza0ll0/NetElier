import { neon } from '@neondatabase/serverless';

const CODE_PATTERN = /^[A-Z0-9]{8}$/;
const MAX_BODY_BYTES = 256 * 1024;

let schemaReadyPromise = null;

function getDatabaseUrl() {
  return process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL || '';
}

function getSql() {
  const url = getDatabaseUrl();
  if (!url) return null;
  return neon(url);
}

function ensureSchema(sql) {
  if (!schemaReadyPromise) {
    schemaReadyPromise = sql`
      CREATE TABLE IF NOT EXISTS progress (
        code TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `.catch((error) => {
      schemaReadyPromise = null;
      throw error;
    });
  }
  return schemaReadyPromise;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function normalizeCode(value) {
  if (typeof value !== 'string') return '';
  const code = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_PATTERN.test(code) ? code : '';
}

export default async function handler(request) {
  const sql = getSql();
  if (!sql) {
    return json({ error: 'database_not_configured' }, 503);
  }

  const method = request.method.toUpperCase();

  try {
    await ensureSchema(sql);

    if (method === 'GET') {
      const rawCode = new URL(request.url).searchParams.get('code') ?? '';
      const code = normalizeCode(rawCode);
      if (!code) return json({ error: 'invalid_code' }, 400);

      const rows = await sql`
        SELECT code, data, updated_at FROM progress WHERE code = ${code}
      `;
      if (rows.length === 0) return json({ error: 'not_found' }, 404);

      return json({
        code: rows[0].code,
        progress: rows[0].data,
        updatedAt: rows[0].updated_at,
      });
    }

    if (method === 'PUT') {
      const rawBody = await request.text();
      if (rawBody.length > MAX_BODY_BYTES) return json({ error: 'payload_too_large' }, 413);

      let payload;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return json({ error: 'invalid_json' }, 400);
      }

      const code = normalizeCode(payload?.code);
      if (!code) return json({ error: 'invalid_code' }, 400);
      if (!isPlainObject(payload?.progress)) return json({ error: 'invalid_progress' }, 400);

      const rows = await sql`
        INSERT INTO progress (code, data, updated_at)
        VALUES (${code}, ${JSON.stringify(payload.progress)}::jsonb, NOW())
        ON CONFLICT (code)
        DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
        RETURNING updated_at
      `;

      return json({ code, saved: true, updatedAt: rows[0]?.updated_at ?? null });
    }

    return json({ error: 'method_not_allowed' }, 405);
  } catch (error) {
    console.error('progress function error', error);
    return json({ error: 'server_error' }, 500);
  }
}
