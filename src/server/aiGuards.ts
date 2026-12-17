export interface GuardedRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  on?: (event: string, listener: (chunk: unknown) => void) => void;
}

export interface GuardedResponseLike {
  status: (code: number) => GuardedResponseLike;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

export type GuardResult =
  | { ok: true }
  | { ok: false; status: number; message: string; retryAfterSeconds?: number };

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function headerValue(req: GuardedRequestLike, name: string): string {
  const headers = req.headers || {};
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0] || '';
  if (typeof direct === 'string') return direct;
  const foundKey = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  const found = foundKey ? headers[foundKey] : undefined;
  if (Array.isArray(found)) return found[0] || '';
  return typeof found === 'string' ? found : '';
}

export function getClientIp(req: GuardedRequestLike): string {
  const forwarded = headerValue(req, 'x-forwarded-for');
  if (forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || 'tidak-diketahui';
  }
  return headerValue(req, 'x-real-ip').trim() || 'tidak-diketahui';
}

function hostFromUrl(value: string): string {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return '';
  }
}

export function assertSameOrigin(req: GuardedRequestLike): GuardResult {
  const host = headerValue(req, 'host').trim().toLowerCase();
  if (!host) return { ok: true };
  const origin = headerValue(req, 'origin');
  const referer = headerValue(req, 'referer') || headerValue(req, 'referrer');
  const candidate = origin ? hostFromUrl(origin) : referer ? hostFromUrl(referer) : '';
  if (candidate && candidate !== host) {
    return {
      ok: false,
      status: 403,
      message: 'Permintaan ditolak karena berasal dari alamat yang tidak sama dengan layanan ini.',
    };
  }
  return { ok: true };
}

export function assertContentLength(req: GuardedRequestLike, maxBytes: number): GuardResult {
  const raw = headerValue(req, 'content-length');
  const length = Number(raw);
  if (Number.isFinite(length) && length > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: 'Ukuran permintaan melebihi batas yang diizinkan. Kurangi ukuran foto atau data yang dikirim.',
    };
  }
  return { ok: true };
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function writeGuardError(
  res: GuardedResponseLike,
  status: number,
  message: string,
  retryAfterSeconds?: number
): void {
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    res.setHeader?.('Retry-After', String(retryAfterSeconds));
  }
  res.status(status).json({ error: message });
}

export function applyAiGuards(
  req: GuardedRequestLike,
  res: GuardedResponseLike,
  routeKey: string,
  limitPerMinute: number,
  maxBytes = 16 * 1024 * 1024
): boolean {
  const origin = assertSameOrigin(req);
  if (!origin.ok) {
    writeGuardError(res, origin.status, origin.message, origin.retryAfterSeconds);
    return false;
  }
  const length = assertContentLength(req, maxBytes);
  if (!length.ok) {
    writeGuardError(res, length.status, length.message, length.retryAfterSeconds);
    return false;
  }
  const rate = checkRateLimit(`${routeKey}:${getClientIp(req)}`, limitPerMinute);
  if (!rate.allowed) {
    writeGuardError(
      res,
      429,
      'Terlalu banyak permintaan ke layanan AI. Tunggu sebentar lalu coba lagi.',
      rate.retryAfterSeconds
    );
    return false;
  }
  return true;
}
