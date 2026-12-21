// SSO satu kali pakai Portal HSE MHKN -> Risk Register FMSGA (PCRA).
// Berkas mandiri (tanpa import src/) agar fungsi serverless tidak gagal
// memuat modul. Token JWT HS256 ditandatangani SSO_SHARED_SECRET (env
// Vercel); tanpa secret -> 503. Token tidak dicatat di log.
type Req = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
};
type Res = {
  status: (code: number) => Res;
  json: (payload: Record<string, unknown>) => void;
  setHeader?: (name: string, value: string) => void;
};

const RATE = new Map<string, { count: number; resetAt: number }>();

function header(req: Req, name: string): string {
  const v = req.headers?.[name.toLowerCase()];
  return Array.isArray(v) ? v[0] ?? '' : v ?? '';
}

function sameOrigin(req: Req): boolean {
  const origin = header(req, 'origin');
  const host = header(req, 'host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const cur = RATE.get(ip);
  if (!cur || cur.resetAt <= now) {
    RATE.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  cur.count += 1;
  return cur.count > 10;
}

function b64url(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }
  if (!sameOrigin(req)) {
    res.status(403).json({ error: 'Permintaan lintas asal ditolak.' });
    return;
  }
  const ip = header(req, 'x-forwarded-for').split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (rateLimited(ip)) {
    res.status(429).json({ error: 'Terlalu banyak permintaan SSO. Coba lagi semenit lagi.' });
    return;
  }
  const secret = process.env.SSO_SHARED_SECRET ?? '';
  if (secret.length < 16) {
    res.status(503).json({ error: 'SSO Risk Register belum aktif: SSO_SHARED_SECRET belum diatur di Vercel.' });
    return;
  }
  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try { body = JSON.parse(req.body) as Record<string, unknown>; } catch { body = {}; }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as Record<string, unknown>;
  }
  const name = clean(body.name, 120) || 'Admin HSE';
  const employeeId = clean(body.employeeId ?? body.employeeCode, 64);
  const now = Math.floor(Date.now() / 1000);
  const claims: Record<string, unknown> = {
    iss: 'hsemhkn.my.id',
    aud: 'riskregisterfmsga.my.id',
    typ: 'sso-login',
    role: 'user',
    name,
    sub: employeeId || name,
    iat: now,
    exp: now + 300,
    jti: crypto.randomUUID(),
  };
  if (employeeId) claims.employeeId = employeeId;
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = b64url(enc.encode(JSON.stringify(claims)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${head}.${payload}`)));
  res.status(200).json({ token: `${head}.${payload}.${b64url(sig)}`, expiresIn: 300 });
}
