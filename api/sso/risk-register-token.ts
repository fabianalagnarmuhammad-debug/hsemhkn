import {
  assertContentLength,
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  writeGuardError,
} from '../../src/server/aiGuards';
import {
  executeRiskRegisterToken,
  readSsoJsonBody,
  type SsoRequestLike,
  type SsoResponseLike,
} from '../../src/server/ssoRiskRegister';

function sendJson(
  res: SsoResponseLike,
  status: number,
  payload: Record<string, unknown>
): void {
  res.status(status).json(payload);
}

/**
 * POST /api/sso/risk-register-token
 *
 * Membuat token SSO satu kali pakai (JWT HS256, kedaluwarsa 300 detik)
 * untuk membuka PCRA di Risk Register FMSGA sebagai Admin.
 * Spesifikasi sisi penerima: docs/sso-risk-register.md.
 * Token tidak pernah dicatat ke log.
 */
export default async function handler(
  req: SsoRequestLike,
  res: SsoResponseLike
): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end?.();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  const origin = assertSameOrigin(req);
  if (origin.ok === false) {
    writeGuardError(res, origin.status, origin.message, origin.retryAfterSeconds);
    return;
  }

  const length = assertContentLength(req, 4096);
  if (length.ok === false) {
    writeGuardError(res, length.status, length.message, length.retryAfterSeconds);
    return;
  }

  const rate = checkRateLimit(`sso-risk-register-token:${getClientIp(req)}`, 10);
  if (!rate.allowed) {
    writeGuardError(
      res,
      429,
      'Terlalu banyak permintaan token SSO. Tunggu sebentar lalu coba lagi.',
      rate.retryAfterSeconds
    );
    return;
  }

  try {
    const body = await readSsoJsonBody(req);
    const result = await executeRiskRegisterToken(body);
    sendJson(res, result.status, result.payload);
  } catch {
    sendJson(res, 500, {
      error: 'Terjadi kendala saat membuat token SSO. Silakan coba lagi.',
    });
  }
}
