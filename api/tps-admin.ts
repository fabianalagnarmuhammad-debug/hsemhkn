/**
 * Pintu server panel Admin kiriman TPS — Tahap 1 migrasi
 * spreadsheet + Drive.
 *
 * Panel kiriman TPS di halaman Sampah Domestik membaca daftar
 * kiriman dan memperbarui statusnya (diterima/ditolak) lewat
 * endpoint ini, memakai environment variable yang sama dengan
 * pintu kiriman publik (api/tps-submit.ts):
 * - HSE_SHEETS_URL   : alamat Web App Apps Script (berakhiran /exec)
 * - HSE_SHEETS_SECRET: kunci rahasia bersama dengan Apps Script
 *                      (Script Properties HSE_SECRET)
 *
 * Kunci hanya ada di server, tidak pernah sampai ke browser,
 * jadi Admin tidak perlu lagi mengisi kunci per perangkat di
 * Kontrol Pengguna untuk panel ini.
 *
 * Cakupan sengaja sekecil mungkin: endpoint ini hanya meneruskan
 * dua aksi terbatas ke Apps Script — `tps_list` (membaca tab
 * kiriman_tps saja) dan `tps_update` (mengubah kolom status,
 * catatan_penolakan, dan diubah_pada satu baris kiriman_tps
 * berdasarkan id). Tidak ada akses ke tab lain, tidak ada
 * hapus baris, dan kolom lain tidak bisa diubah lewat sini.
 *
 * Batas jujur: aplikasi masih mode lokal dan sesi Admin HSE
 * belum memakai login nyata, jadi endpoint ini mengikuti batas
 * yang sama — siapa pun yang membuka aplikasi dapat membuka
 * panelnya. Yang dilindungi di sini adalah kunci Apps Script
 * dan cakupan datanya, bukan identitas pemanggil. Begitu login
 * nyata aktif, endpoint ini wajib ikut dijaga sesi Admin.
 */

interface TpsAdminRequestLike {
  method?: string;
  url?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface TpsAdminResponseLike {
  status: (code: number) => TpsAdminResponseLike;
  json: (payload: Record<string, unknown>) => void;
  setHeader?: (name: string, value: string) => void;
  end?: () => void;
}

const ROW_FIELDS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'tanggal',
  'pengirim',
  'unit',
  'jenis',
  'jumlah_kg',
  'keterangan',
  'foto_drive_id',
  'catatan_penolakan',
] as const;

function sendJson(
  res: TpsAdminResponseLike,
  status: number,
  payload: Record<string, unknown>
): void {
  res.status(status).json(payload);
}

function isConfigured(): boolean {
  return Boolean(process.env.HSE_SHEETS_URL && process.env.HSE_SHEETS_SECRET);
}

async function readJsonBody(req: TpsAdminRequestLike): Promise<Record<string, unknown>> {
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

async function callAppsScript(payload: Record<string, unknown>): Promise<{
  ok: boolean;
  error?: string;
  data?: unknown;
}> {
  const response = await fetch(String(process.env.HSE_SHEETS_URL), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      key: String(process.env.HSE_SHEETS_SECRET),
      ...payload,
    }),
  });
  const result = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    data?: unknown;
  };
  if (!response.ok || !result.ok) {
    return { ok: false, error: result.error || 'Apps Script menolak permintaan panel TPS.' };
  }
  return { ok: true, data: result.data };
}

function cleanRows(value: unknown): Record<string, string>[] {
  if (!Array.isArray(value)) return [];
  const rows: Record<string, string>[] = [];
  for (const item of value.slice(0, 500)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const row: Record<string, string> = {};
    for (const field of ROW_FIELDS) {
      const cell = raw[field];
      row[field] =
        cell === undefined || cell === null ? '' : String(cell).slice(0, 8000);
    }
    if (row.id) rows.push(row);
  }
  return rows;
}

export default async function handler(
  req: TpsAdminRequestLike,
  res: TpsAdminResponseLike
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.searchParams.get('action') !== 'list') {
      sendJson(res, 200, {
        ok: true,
        configured: isConfigured(),
        message: isConfigured()
          ? 'Pintu panel kiriman TPS di server terpasang.'
          : 'Pintu panel kiriman TPS di server belum terpasang (HSE_SHEETS_URL/HSE_SHEETS_SECRET).',
      });
      return;
    }
    if (!isConfigured()) {
      sendJson(res, 200, {
        ok: false,
        configured: false,
        error: 'Pintu panel kiriman TPS di server belum terpasang.',
      });
      return;
    }
    try {
      const result = await callAppsScript({ action: 'tps_list' });
      if (!result.ok) {
        sendJson(res, 502, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, configured: true, data: cleanRows(result.data) });
    } catch {
      sendJson(res, 502, { ok: false, error: 'Gagal menghubungi Apps Script.' });
    }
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
      error: 'Pintu panel kiriman TPS di server belum terpasang.',
    });
    return;
  }

  const body = await readJsonBody(req);
  if (body.action !== 'update') {
    sendJson(res, 400, { ok: false, error: 'Aksi panel TPS tidak dikenal.' });
    return;
  }
  const id = cleanText(body.id, 80);
  const status = cleanText(body.status, 20);
  const catatan = cleanText(body.catatan_penolakan, 1000);
  if (!id || (status !== 'diterima' && status !== 'ditolak')) {
    sendJson(res, 400, { ok: false, error: 'Id dan status kiriman TPS tidak valid.' });
    return;
  }

  try {
    const result = await callAppsScript({
      action: 'tps_update',
      id,
      status,
      catatan_penolakan: status === 'ditolak' ? catatan : '',
    });
    if (!result.ok) {
      sendJson(res, 502, { ok: false, error: result.error });
      return;
    }
    sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
  } catch {
    sendJson(res, 502, { ok: false, error: 'Gagal menghubungi Apps Script.' });
  }
}
