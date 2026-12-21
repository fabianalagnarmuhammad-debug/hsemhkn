/**
 * Pintu server kiriman TPS publik — Tahap 1 migrasi
 * spreadsheet + Drive.
 *
 * Formulir publik TPS tidak boleh memegang kunci Apps Script.
 * Endpoint ini menyimpan alamat + kunci Apps Script sebagai
 * environment variable Vercel (hanya di server) dan meneruskan
 * kiriman ke Apps Script dengan aksi terbatas `tps_submit`:
 * Apps Script hanya menambah baris ke tab `kiriman_tps` dan
 * mengunggah paraf ke Drive folder logbook. Endpoint ini tidak
 * menyediakan baca/ubah/hapus data apa pun.
 *
 * Konfigurasi (environment variable Vercel, dipasang pengguna):
 * - HSE_SHEETS_URL   : alamat Web App Apps Script (berakhiran /exec)
 * - HSE_SHEETS_SECRET: kunci yang sama dengan Script Properties
 *                      HSE_SECRET
 *
 * Bila belum terpasang, endpoint membalas configured:false dan
 * aplikasi menyimpan kiriman di antrean lokal perangkat pengirim.
 *
 * Batas jujur: siapa pun yang membuka formulir publik dapat
 * mengirim kiriman TPS (sama seperti formulir kertas). Kiriman
 * berstatus "menunggu" dan baru masuk Log Book sesudah Admin HSE
 * menerimanya, jadi kiriman palsu tidak langsung mengubah data.
 */

interface TpsRequestLike {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface TpsResponseLike {
  status: (code: number) => TpsResponseLike;
  json: (payload: Record<string, unknown>) => void;
  setHeader?: (name: string, value: string) => void;
  end?: () => void;
}

const MAX_ROWS = 50;
const MAX_PARAF_BASE64 = 2_500_000;

function sendJson(res: TpsResponseLike, status: number, payload: Record<string, unknown>): void {
  res.status(status).json(payload);
}

function isConfigured(): boolean {
  return Boolean(process.env.HSE_SHEETS_URL && process.env.HSE_SHEETS_SECRET);
}

async function readJsonBody(req: TpsRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (!req.on) return {};
  const chunks: string[] = [];
  await new Promise<void>((resolve) => {
    req.on?.('data', (chunk) => chunks.push(String(chunk ?? '')));
    req.on?.('end', () => resolve());
    req.on?.('error', () => resolve());
  });
  try {
    return JSON.parse(chunks.join('')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function cleanNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100000) return 0;
  return Math.round(num * 100) / 100;
}

interface CleanRow {
  id: string;
  dibuat_pada: string;
  diubah_pada: string;
  dibuat_oleh: string;
  status: string;
  tanggal: string;
  pengirim: string;
  unit: string;
  jenis: string;
  jumlah_kg: number;
  keterangan: string;
  foto_drive_id: string;
}

function cleanRows(value: unknown): CleanRow[] {
  if (!Array.isArray(value)) return [];
  const rows: CleanRow[] = [];
  for (const item of value.slice(0, MAX_ROWS)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const id = cleanText(raw.id, 80);
    const tanggal = cleanText(raw.tanggal, 20);
    const pengirim = cleanText(raw.pengirim, 120);
    const unit = cleanText(raw.unit, 120);
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || !pengirim || !unit) continue;
    const now = new Date().toISOString();
    rows.push({
      id,
      dibuat_pada: cleanText(raw.dibuat_pada, 40) || now,
      diubah_pada: now,
      dibuat_oleh: pengirim,
      status: 'menunggu',
      tanggal,
      pengirim,
      unit,
      jenis: 'Sampah Domestik',
      jumlah_kg: cleanNumber(raw.jumlah_kg),
      keterangan: cleanText(raw.keterangan, 4000),
      foto_drive_id: '',
    });
  }
  return rows;
}

function cleanParaf(value: unknown): { name: string; mimeType: string; base64: string } | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const base64 = typeof raw.base64 === 'string' ? raw.base64 : '';
  if (!base64 || base64.length > MAX_PARAF_BASE64) return null;
  const mimeType = cleanText(raw.mimeType, 60) || 'image/png';
  if (!mimeType.startsWith('image/')) return null;
  return {
    name: cleanText(raw.name, 120) || 'paraf-tps.png',
    mimeType,
    base64,
  };
}

export default async function handler(req: TpsRequestLike, res: TpsResponseLike): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      configured: isConfigured(),
      message: isConfigured()
        ? 'Pintu kiriman TPS di server terpasang.'
        : 'Pintu kiriman TPS di server belum terpasang (HSE_SHEETS_URL/HSE_SHEETS_SECRET).',
    });
    return;
  }

  if (method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Metode tidak didukung.' });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 200, {
      ok: false,
      configured: false,
      error: 'Pintu kiriman TPS di server belum terpasang.',
    });
    return;
  }

  const body = await readJsonBody(req);
  const rows = cleanRows(body.rows);
  if (rows.length === 0) {
    sendJson(res, 400, { ok: false, error: 'Kiriman TPS tidak berisi baris yang valid.' });
    return;
  }
  const paraf = cleanParaf(body.paraf);

  try {
    const response = await fetch(String(process.env.HSE_SHEETS_URL), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        key: String(process.env.HSE_SHEETS_SECRET),
        action: 'tps_submit',
        rows,
        paraf,
      }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      data?: unknown;
    };
    if (!response.ok || !result.ok) {
      sendJson(res, 502, {
        ok: false,
        error: result.error || 'Apps Script menolak kiriman TPS.',
      });
      return;
    }
    sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
  } catch {
    sendJson(res, 502, { ok: false, error: 'Gagal menghubungi Apps Script.' });
  }
}
