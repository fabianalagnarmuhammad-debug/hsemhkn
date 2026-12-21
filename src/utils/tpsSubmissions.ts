/**
 * Kiriman TPS publik ke Google Sheets — Tahap 1 migrasi
 * spreadsheet + Drive (keputusan pengguna 2026-12-21).
 *
 * Alur saat saklar modul "logbook" = 'sheets':
 * 1. Formulir publik TPS menyusun kiriman (baris per sumber sampah
 *    + paraf petugas) lalu menyimpannya ke antrean lokal perangkat
 *    pengirim (outbox) sebelum mencoba mengirim — kegagalan
 *    jaringan tidak menghilangkan kiriman.
 * 2. Pengiriman dicoba lewat dua jalur, urut:
 *    a. Pengaturan sambungan lokal perangkat ini (bila Admin pernah
 *       mengisi alamat + kunci di perangkat yang sama).
 *    b. Pintu server aplikasi `/api/tps-submit` (Vercel Function)
 *       yang menyimpan alamat + kunci Apps Script sebagai
 *       environment variable server. Pengirim publik tidak pernah
 *       melihat kunci; server hanya meneruskan aksi kiriman TPS
 *       yang terbatas (tambah baris kiriman_tps + unggah paraf).
 * 3. Bila kedua jalur gagal, kiriman tetap di antrean lokal dan
 *    dicoba lagi saat halaman dibuka, saat jaringan kembali, atau
 *    lewat tombol "Kirim ulang".
 * 4. Apps Script menyimpan baris ke tab `kiriman_tps` dengan status
 *    "menunggu" dan mengunggah paraf (PNG utuh) ke Drive folder
 *    logbook. Pengiriman ulang aman: id kiriman yang sama tidak
 *    digandakan (idempoten).
 *
 * Batas jujur: formulir publik memang terbuka bagi siapa pun yang
 * membuka halamannya, jadi siapa pun dapat mengirim kiriman TPS —
 * sama seperti formulir kertas di TPS. Perlindungannya adalah
 * peninjauan Admin (terima/tolak) sebelum kiriman masuk Log Book,
 * bukan kunci rahasia di sisi pengirim. Kunci Apps Script tetap
 * rahasia karena hanya hidup di server dan di perangkat Admin.
 */

import type { DomesticWasteEntry } from '../types/hse';
import { isSheetsSource } from './dataSource';
import { isSheetsConfigured, loadSheetsSettings } from './sheetsClient';

export const TPS_OUTBOX_STORAGE_KEY = 'mhkn_hse_tps_outbox_v1';
export const TPS_OUTBOX_CHANGED_EVENT = 'mhkn-hse-tps-outbox-changed';
export const TPS_TAB = 'kiriman_tps';

export type TpsSubmissionStatus = 'menunggu' | 'diterima' | 'ditolak';

export interface TpsSubmissionRow {
  id: string;
  dibuat_pada: string;
  diubah_pada: string;
  dibuat_oleh: string;
  status: TpsSubmissionStatus;
  tanggal: string;
  pengirim: string;
  unit: string;
  jenis: string;
  jumlah_kg: number;
  keterangan: string;
  foto_drive_id: string;
}

export interface TpsOutboxItem {
  /** Id kiriman (satu formulir dapat berisi beberapa baris sumber). */
  batchId: string;
  createdAt: string;
  rows: TpsSubmissionRow[];
  /** Paraf petugas sebagai data URL PNG (diunggah sekali per kiriman). */
  parafDataUrl: string;
  attempts: number;
  lastError: string;
}

export function isTpsSheetsActive(): boolean {
  return isSheetsSource('logbook');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function rowTotalKg(entry: Partial<DomesticWasteEntry>): number {
  const total =
    (entry.kardusKg ?? 0) +
    (entry.botolKg ?? 0) +
    (entry.kertasKg ?? 0) +
    (entry.daurUlangLainnyaKg ?? 0) +
    (entry.residuKg ?? 0) +
    (entry.mudahTeruraiKg ?? 0);
  return Math.round(total * 100) / 100;
}

/** Rincian berat per jenis disimpan sebagai JSON di kolom keterangan agar Admin dapat menerimanya utuh ke Log Book. */
export function encodeTpsDetail(entry: Partial<DomesticWasteEntry>): string {
  return JSON.stringify({
    kardusKg: entry.kardusKg ?? null,
    botolKg: entry.botolKg ?? null,
    kertasKg: entry.kertasKg ?? null,
    daurUlangLainnyaKg: entry.daurUlangLainnyaKg ?? null,
    residuKg: entry.residuKg ?? null,
    mudahTeruraiKg: entry.mudahTeruraiKg ?? null,
    olahDaurUlangKg: entry.olahDaurUlangKg ?? null,
    olahResiduKg: entry.olahResiduKg ?? null,
    olahMudahTeruraiKg: entry.olahMudahTeruraiKg ?? null,
    dateLabel: entry.dateLabel ?? '',
    periodLabel: entry.periodLabel ?? '',
    penanggungJawabTps: entry.penanggungJawabTps ?? 'Unit Lingkungan (HSE)',
  });
}

export function decodeTpsDetail(keterangan: string): Partial<DomesticWasteEntry> {
  try {
    const parsed = JSON.parse(keterangan) as Partial<DomesticWasteEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function buildTpsSubmission(
  batch: Array<Partial<DomesticWasteEntry>>,
  parafDataUrl: string
): TpsOutboxItem {
  const now = new Date().toISOString();
  const batchId = makeId('tps');
  const rows: TpsSubmissionRow[] = batch.map((entry, index) => ({
    id: `${batchId}-${index + 1}`,
    dibuat_pada: now,
    diubah_pada: now,
    dibuat_oleh: (entry.petugas ?? '').trim(),
    status: 'menunggu',
    tanggal: entry.date ?? '',
    pengirim: (entry.petugas ?? '').trim(),
    unit: (entry.sumberSampah ?? '').trim(),
    jenis: 'Sampah Domestik',
    jumlah_kg: rowTotalKg(entry),
    keterangan: encodeTpsDetail(entry),
    foto_drive_id: '',
  }));
  return { batchId, createdAt: now, rows, parafDataUrl, attempts: 0, lastError: '' };
}

export function loadTpsOutbox(): TpsOutboxItem[] {
  try {
    const raw = window.localStorage.getItem(TPS_OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TpsOutboxItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as TpsOutboxItem).batchId === 'string' &&
        Array.isArray((item as TpsOutboxItem).rows)
    );
  } catch {
    return [];
  }
}

function saveTpsOutbox(items: TpsOutboxItem[]): void {
  try {
    window.localStorage.setItem(TPS_OUTBOX_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Penyimpanan penuh: kiriman tetap dicoba kirim langsung di bawah.
  }
  window.dispatchEvent(new Event(TPS_OUTBOX_CHANGED_EVENT));
}

export function enqueueTpsSubmission(item: TpsOutboxItem): void {
  const items = loadTpsOutbox();
  items.push(item);
  saveTpsOutbox(items);
}

function removeFromOutbox(batchId: string): void {
  saveTpsOutbox(loadTpsOutbox().filter((item) => item.batchId !== batchId));
}

function markOutboxAttempt(batchId: string, error: string): void {
  const items = loadTpsOutbox().map((item) =>
    item.batchId === batchId
      ? { ...item, attempts: item.attempts + 1, lastError: error }
      : item
  );
  saveTpsOutbox(items);
}

interface TpsSendPayload {
  rows: TpsSubmissionRow[];
  paraf: { name: string; mimeType: string; base64: string } | null;
}

function buildSendPayload(item: TpsOutboxItem): TpsSendPayload {
  let paraf: TpsSendPayload['paraf'] = null;
  const match = /^data:([^;]+);base64,(.*)$/.exec(item.parafDataUrl || '');
  if (match) {
    paraf = {
      name: `paraf-tps-${item.batchId}.png`,
      mimeType: match[1],
      base64: match[2],
    };
  }
  return { rows: item.rows, paraf };
}

async function sendViaLocalSettings(payload: TpsSendPayload): Promise<void> {
  const settings = loadSheetsSettings();
  const response = await fetch(settings.appsScriptUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: settings.secretKey.trim(), action: 'tps_submit', ...payload }),
  });
  if (!response.ok) throw new Error(`Apps Script membalas ${response.status}.`);
  const result = (await response.json()) as { ok: boolean; error?: string };
  if (!result.ok) throw new Error(result.error || 'Apps Script menolak kiriman TPS.');
}

async function sendViaServerProxy(payload: TpsSendPayload): Promise<void> {
  const response = await fetch('/api/tps-submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    configured?: boolean;
  };
  if (result.configured === false) {
    throw new Error(
      'Pintu kiriman TPS di server belum terpasang (environment variable HSE_SHEETS_URL/HSE_SHEETS_SECRET di Vercel).'
    );
  }
  if (!response.ok || !result.ok) {
    throw new Error(result.error || `Server membalas ${response.status}.`);
  }
}

/** Coba kirim satu kiriman antrean; berhasil = terhapus dari antrean. */
export async function sendTpsOutboxItem(item: TpsOutboxItem): Promise<void> {
  const payload = buildSendPayload(item);
  const errors: string[] = [];
  if (isSheetsConfigured()) {
    try {
      await sendViaLocalSettings(payload);
      removeFromOutbox(item.batchId);
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Jalur perangkat gagal.');
    }
  }
  try {
    await sendViaServerProxy(payload);
    removeFromOutbox(item.batchId);
    return;
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Jalur server gagal.');
  }
  const message = errors.join(' ');
  markOutboxAttempt(item.batchId, message);
  throw new Error(message);
}

/** Kirim ulang semua kiriman antrean; mengembalikan jumlah yang berhasil. */
export async function flushTpsOutbox(): Promise<{ sent: number; remaining: number }> {
  const items = loadTpsOutbox();
  let sent = 0;
  for (const item of items) {
    try {
      await sendTpsOutboxItem(item);
      sent += 1;
    } catch {
      // Tetap di antrean; dicoba lagi pada kesempatan berikutnya.
    }
  }
  return { sent, remaining: loadTpsOutbox().length };
}

/** Status pintu server kiriman TPS (untuk panel Admin). */
export async function checkTpsServerDoor(): Promise<{ configured: boolean; message: string }> {
  try {
    const response = await fetch('/api/tps-submit', { method: 'GET' });
    const result = (await response.json().catch(() => ({}))) as {
      configured?: boolean;
      message?: string;
    };
    return {
      configured: result.configured === true,
      message:
        result.message ||
        (result.configured
          ? 'Pintu kiriman TPS di server terpasang.'
          : 'Pintu kiriman TPS di server belum terpasang.'),
    };
  } catch {
    return {
      configured: false,
      message: 'Pintu kiriman TPS di server tidak terjangkau dari perangkat ini.',
    };
  }
}
