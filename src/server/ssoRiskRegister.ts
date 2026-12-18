/**
 * SSO satu kali pakai dari Portal HSE MHKN (hsemhkn) ke Risk Register FMSGA.
 *
 * Token berbentuk JWT HS256 yang ditandatangani manual dengan Web Crypto
 * (HMAC SHA-256) agar tidak menambah dependensi baru. Token hanya hidup
 * 300 detik dan penerima wajib menolak pemakaian ulang `jti` yang sama.
 * Spesifikasi lengkap untuk sisi penerima ada di docs/sso-risk-register.md.
 *
 * Catatan batas mode lokal: portal HSE saat ini memakai sesi lokal
 * ("Masuk" memberi sesi Admin HSE tanpa kredensial server), sehingga nama
 * dan kode karyawan pada klaim berasal dari sesi lokal yang dikirim klien
 * same-origin. Login nyata dengan autentikasi server adalah perbaikan
 * jangka panjang yang menunggu keputusan backend bersama.
 */

export const SSO_ISSUER = 'hsemhkn.my.id';
export const SSO_AUDIENCE = 'riskregisterfmsga.my.id';
export const SSO_TOKEN_TTL_SECONDS = 300;
export const SSO_MIN_SECRET_LENGTH = 16;

export interface RiskRegisterSsoClaims {
  iss: string;
  aud: string;
  sub: string;
  name: string;
  role: 'user';
  typ: 'sso-login';
  iat: number;
  exp: number;
  jti: string;
  employeeId?: string;
}

export interface SsoTokenResult {
  status: number;
  payload: Record<string, unknown>;
}

export interface SsoRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  on?: (event: string, listener: (chunk: unknown) => void) => void;
}

export interface SsoResponseLike {
  status: (code: number) => SsoResponseLike;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

function cleanClaimText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function base64UrlEncode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64URL_ALPHABET[b0 >> 2];
    out += BASE64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) {
      out += BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    }
    if (i + 2 < bytes.length) {
      out += BASE64URL_ALPHABET[b2 & 0x3f];
    }
  }
  return out;
}

function encodeJsonSegment(value: unknown): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)));
}

export function createSsoJti(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  webCrypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildRiskRegisterSsoClaims(
  input: { name?: unknown; employeeCode?: unknown },
  nowSeconds: number = Math.floor(Date.now() / 1000),
  jti: string = createSsoJti()
): RiskRegisterSsoClaims {
  const name = cleanClaimText(input.name, 120) || 'Admin HSE';
  const employeeCode = cleanClaimText(input.employeeCode, 64);
  const claims: RiskRegisterSsoClaims = {
    iss: SSO_ISSUER,
    aud: SSO_AUDIENCE,
    sub: employeeCode || name,
    name,
    role: 'user',
    typ: 'sso-login',
    iat: nowSeconds,
    exp: nowSeconds + SSO_TOKEN_TTL_SECONDS,
    jti,
  };
  if (employeeCode) {
    claims.employeeId = employeeCode;
  }
  return claims;
}

export async function signHs256Jwt(
  claims: RiskRegisterSsoClaims,
  secret: string
): Promise<string> {
  const headerSegment = encodeJsonSegment({ alg: 'HS256', typ: 'JWT' });
  const payloadSegment = encodeJsonSegment(claims);
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function executeRiskRegisterToken(
  body: Record<string, unknown>,
  env: { SSO_SHARED_SECRET?: string } = process.env
): Promise<SsoTokenResult> {
  const secret = (env.SSO_SHARED_SECRET || '').trim();
  if (secret.length < SSO_MIN_SECRET_LENGTH) {
    return {
      status: 503,
      payload: {
        error:
          'SSO Risk Register belum aktif. Kunci bersama SSO_SHARED_SECRET belum diatur di server.',
      },
    };
  }

  try {
    const claims = buildRiskRegisterSsoClaims({
      name: body.name,
      employeeCode: body.employeeCode ?? body.employeeId,
    });
    const token = await signHs256Jwt(claims, secret);
    return {
      status: 200,
      payload: {
        token,
        tokenType: 'JWT',
        expiresInSeconds: SSO_TOKEN_TTL_SECONDS,
        expiresAt: new Date(claims.exp * 1000).toISOString(),
      },
    };
  } catch {
    return {
      status: 500,
      payload: {
        error: 'Terjadi kendala saat membuat token SSO. Silakan coba lagi.',
      },
    };
  }
}

export async function readSsoJsonBody(
  req: SsoRequestLike
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof req.on === 'function') {
    const raw = await new Promise<string>((resolve) => {
      const chunks: Buffer[] = [];
      req.on?.('data', (chunk: unknown) => {
        if (Buffer.isBuffer(chunk)) chunks.push(chunk);
        else if (typeof chunk === 'string') chunks.push(Buffer.from(chunk));
      });
      req.on?.('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on?.('error', () => resolve(''));
    });
    if (raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object'
          ? (parsed as Record<string, unknown>)
          : {};
      } catch {
        return {};
      }
    }
  }
  return {};
}
