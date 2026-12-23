import { ensureSchema, getSql } from './_lib/db.js';
import { authenticate } from './_lib/auth.js';
import { getMethod, sendJson } from './_lib/http.js';
import {
  buildCertificatePayload,
  countDone,
  generateCertificateCode,
  TOTAL_LABS,
} from './_lib/certificate.js';

async function issueCertificateCode(sql, userId) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = generateCertificateCode();
    try {
      const rows = await sql`
        UPDATE users
        SET certificate_code = COALESCE(certificate_code, ${candidate}),
            certificate_issued_at = COALESCE(certificate_issued_at, NOW())
        WHERE id = ${userId}
        RETURNING id
      `;
      return rows.length > 0;
    } catch (error) {
      const duplicate =
        error?.code === '23505' || String(error?.message ?? '').includes('duplicate key');
      if (!duplicate) throw error;
    }
  }
  throw new Error('certificate_code_generation_failed');
}

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  if (getMethod(req) !== 'GET') return sendJson(res, { error: 'method_not_allowed' }, 405);

  try {
    await ensureSchema(sql);

    const auth = await authenticate(sql, req);
    if (auth.error) return sendJson(res, { error: auth.error }, auth.status);

    const requested = Number(req.query?.userId);
    const targetId = Number.isInteger(requested) && requested > 0 ? requested : auth.user.id;
    if (targetId !== auth.user.id && !auth.user.isAdmin) {
      return sendJson(res, { error: 'forbidden' }, 403);
    }

    const readRow = async () => sql`
      SELECT u.id, u.name, u.certificate_code, u.certificate_issued_at, u.total_active_seconds,
             p.data AS progress
      FROM users u
      LEFT JOIN user_progress p ON p.user_id = u.id
      WHERE u.id = ${targetId}
      LIMIT 1
    `;

    let rows = await readRow();
    if (rows.length === 0) return sendJson(res, { error: 'not_found' }, 404);

    let row = rows[0];
    const labsDone = countDone(row.progress);
    const adminOverride = Boolean(auth.user.isAdmin);
    const eligible = adminOverride || labsDone >= TOTAL_LABS;

    if (!row.certificate_code) {
      if (!eligible) {
        return sendJson(
          res,
          { error: 'certificate_locked', labs: labsDone, requiredLabs: TOTAL_LABS },
          403,
        );
      }
      const issued = await issueCertificateCode(sql, targetId);
      if (!issued) return sendJson(res, { error: 'not_found' }, 404);
      rows = await readRow();
      row = rows[0];
    }

    return sendJson(res, {
      certificate: buildCertificatePayload(row),
      preview: adminOverride && labsDone < TOTAL_LABS,
    });
  } catch (error) {
    console.error('certificate function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
