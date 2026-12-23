import { ensureSchema, getSql } from './_lib/db.js';
import { getMethod, sendJson } from './_lib/http.js';
import {
  buildCertificatePayload,
  isValidCertificateCode,
  normalizeCertificateCode,
} from './_lib/certificate.js';

export default async function handler(req, res) {
  const sql = getSql();
  if (!sql) return sendJson(res, { error: 'database_not_configured' }, 503);

  if (getMethod(req) !== 'GET') return sendJson(res, { error: 'method_not_allowed' }, 405);

  const code = normalizeCertificateCode(req.query?.code);
  if (!code) return sendJson(res, { error: 'missing_code' }, 400);
  if (!isValidCertificateCode(code)) {
    return sendJson(res, { error: 'certificate_not_found' }, 404);
  }

  try {
    await ensureSchema(sql);

    const rows = await sql`
      SELECT u.name, u.certificate_code, u.certificate_issued_at, u.total_active_seconds,
             p.data AS progress
      FROM users u
      LEFT JOIN user_progress p ON p.user_id = u.id
      WHERE u.certificate_code = ${code}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return sendJson(res, { error: 'certificate_not_found' }, 404);
    }

    return sendJson(res, {
      verified: true,
      certificate: buildCertificatePayload(rows[0]),
    });
  } catch (error) {
    console.error('verify-certificate function error', error);
    return sendJson(res, { error: 'server_error' }, 500);
  }
}
