/**
 * Sinkronisasi Antrean Verifikator ke Google Sheets + Drive
 * lewat pintu server `/api/sheets-data` — modul kedelapan
 * program migrasi database (keputusan pengguna 2026-12-21,
 * dipercepat 2026-12-22), mengikuti pola logbook, insiden,
 * ceklis, tenant, ronde, penilaian, komiteK3.
 *
 * Antrean tidak lewat localHseApi: entri antrean tersimpan di
 * localStorage sendiri (mhkn_hse_export_verification_queue_v1,
 * lihat exportSignature.ts). Karena itu pola penilaian dipakai:
 * - Tarikan berjalan saat bootstrap aplikasi (pembungkus di
 *   localHseApi.ts) sebelum halaman antrean dibuka: isi Sheets
 *   ditulis ke localStorage antrean, sehingga pengelompokan
 *   menunggu per penerima di ExportVerificationQueue membaca
 *   data Sheets seperti biasa.
 * - Dorongan berjalan dari saveExportQueue: setiap simpan
 *   menjadwalkan dorongan selisih terhadap potret terakhir
 *   yang terkonfirmasi Sheets. Gagal dorong tidak dinyatakan
 *   berhasil — galatnya dicatat dan dorongan dicoba lagi pada
 *   simpan/bootstrap berikutnya; data lokal tidak dihapus.
 *
 * Cakupan modul antrean (tab `antrean_verifikator`): satu baris
 * per entri antrean — dokumen menunggu, ditandatangani, dan
 * ditolak beserta payload dokumen finalnya (options/report/
 * snapshot ronde), tanda tangan pengekspor dan penerima, serta
 * status notifikasi email per entri. Daftar penerima antrean
 * (Kelola Penerima, khusus Admin di Kontrol Pengguna) tidak
 * ikut berpindah pada modul ini.
 *
 * Tanda tangan (exporter.signatureDataUrl dan
 * verifierSignature.signatureDataUrl) serta data URL lain di
 * payload tidak ikut `data_json`: diunggah utuh ke Drive folder
 * `tanda-tangan` dan barisnya menyimpan peta jalur field → id
 * berkas Drive di `lampiran_drive_json`; di perangkat lain
 * tanda tangan diunduh kembali ke jalur field asalnya, jadi
 * dokumen final dapat diunduh ulang dari payload + kedua tanda
 * tangan seperti sekarang. Peta id Drive yang dikenal perangkat
 * ini dicatat beserta sidik isinya supaya simpan ulang tidak
 * mengunggah ulang tanda tangan yang tidak berubah.
 *
 * Peralihan pertama per perangkat: tab Sheets kosong sedangkan
 * data lokal ada → data lokal diunggah sebagai migrasi awal.
 * Tab berisi dan perangkat ini punya entri lokal yang tidak ada
 * atau berbeda di Sheets → dicadangkan sekali ke localStorage
 * `mhkn_hse_antrean_backup_sebelum_sheets_v1` sebelum cache
 * diganti isi Sheets. Perubahan lokal yang belum terdorong
 * (selisih terhadap potret terkonfirmasi) didorong dulu sebelum
 * tarikan mengganti cache; bila dorongan itu gagal, tarikan
 * dibatalkan dan cache lokal dipertahankan.
 */

import { isSheetsSource } from './dataSource';
import type {
  ExportQueueEntry,
  ExportQueueStatus,
} from './exportSignature';

export const ANTREAN_TAB = 'antrean_verifikator';

export const ANTREAN_QUEUE_STORAGE_KEY =
  'mhkn_hse_export_verification_queue_v1';
export const ANTREAN_QUEUE_CHANGED_EVENT = 'mhkn:export-queue-changed';

export const ANTREAN_BACKUP_STORAGE_KEY =
  'mhkn_hse_antrean_backup_sebelum_sheets_v1';
export const ANTREAN_SHEETS_MIGRATED_KEY =
  'mhkn_hse_antrean_sheets_migrated_v1';
export const ANTREAN_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_antrean_lampiran_drive_v1';
export const ANTREAN_SYNCED_KEY = 'mhkn_hse_antrean_synced_v1';
export const ANTREAN_SYNC_ERROR_KEY = 'mhkn_hse_antrean_sync_error_v1';

export const ANTREAN_STATUS_LABELS: Record<ExportQueueStatus, string> = {
  menunggu: 'Menunggu Verifikasi',
  ditandatangani: 'Ditandatangani Penerima',
  ditolak: 'Ditolak Penerima',
};

const KNOWN_STATUSES = Object.keys(
  ANTREAN_STATUS_LABELS
) as ExportQueueStatus[];

function hasMigratedToSheets(): boolean {
  try {
    return Boolean(window.localStorage.getItem(ANTREAN_SHEETS_MIGRATED_KEY));
  } catch {
    return false;
  }
}

function markMigratedToSheets(): void {
  try {
    window.localStorage.setItem(
      ANTREAN_SHEETS_MIGRATED_KEY,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Antrean lokal ⇄ entri baris Sheets                                  */
/* ------------------------------------------------------------------ */

export interface AntreanEntry {
  rowId: string;
  tab: string;
  data: ExportQueueEntry;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Antrean mentah dari localStorage (kunci yang sama dengan exportSignature). */
export function readLocalAntreanQueue(): ExportQueueEntry[] {
  const stored = readJson<ExportQueueEntry[]>(ANTREAN_QUEUE_STORAGE_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

/**
 * Tulis antrean hasil tarikan ke localStorage dan kabari halaman
 * antrean. Sengaja tidak lewat saveExportQueue agar tarikan tidak
 * menjadwalkan dorongan balik ke Sheets.
 */
export function writeLocalAntreanQueue(entries: ExportQueueEntry[]): void {
  try {
    window.localStorage.setItem(
      ANTREAN_QUEUE_STORAGE_KEY,
      JSON.stringify(entries)
    );
  } catch {
    // Penyimpanan penuh: data Sheets tetap sumber kebenaran.
  }
  window.dispatchEvent(new CustomEvent(ANTREAN_QUEUE_CHANGED_EVENT));
}

export function entriesFromAntreanQueue(
  queue: ExportQueueEntry[]
): AntreanEntry[] {
  return queue
    .filter((entry) => entry && typeof entry.id === 'string' && entry.id)
    .map((entry) => ({ rowId: entry.id, tab: ANTREAN_TAB, data: entry }));
}

export function queueFromAntreanEntries(
  entries: AntreanEntry[]
): ExportQueueEntry[] {
  return entries
    .map((entry) => entry.data)
    .sort((a, b) =>
      String(b.exportedAt || '').localeCompare(String(a.exportedAt || ''))
    );
}

export function diffAntreanEntries(
  before: AntreanEntry[],
  after: AntreanEntry[]
): { changed: AntreanEntry[]; deleted: AntreanEntry[] } {
  const beforeByKey = new Map(
    before.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const afterKeys = new Set(
    after.map((entry) => `${entry.tab}:${entry.rowId}`)
  );
  const changed = after.filter((entry) => {
    const prev = beforeByKey.get(`${entry.tab}:${entry.rowId}`);
    return !prev || JSON.stringify(prev.data) !== JSON.stringify(entry.data);
  });
  const deleted = before.filter(
    (entry) => !afterKeys.has(`${entry.tab}:${entry.rowId}`)
  );
  return { changed, deleted };
}

/* ------------------------------------------------------------------ */
/* Pintu server                                                        */
/* ------------------------------------------------------------------ */

type SheetRow = Record<string, string>;

interface SheetsDataResponse<T = unknown> {
  ok: boolean;
  configured?: boolean;
  error?: string;
  data?: T;
}

async function callSheetsData<T = unknown>(
  init:
    | { method: 'GET'; query: string }
    | { method: 'POST'; body: Record<string, unknown> }
): Promise<T> {
  const response =
    init.method === 'GET'
      ? await fetch(`/api/sheets-data?${init.query}`)
      : await fetch('/api/sheets-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ module: 'antrean', ...init.body }),
        });
  const result = (await response
    .json()
    .catch(() => null)) as SheetsDataResponse<T> | null;
  if (!response.ok || !result?.ok) {
    throw new Error(
      result?.error ||
        'Pintu data Sheets di server belum siap. Periksa aktivasi Apps Script dan environment variable Vercel.'
    );
  }
  return result.data as T;
}

async function listTabRows(): Promise<SheetRow[]> {
  const rows = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=antrean&tab=${encodeURIComponent(ANTREAN_TAB)}`,
  });
  return rows ?? [];
}

/* ------------------------------------------------------------------ */
/* Lampiran data URL ⇄ Drive                                           */
/* ------------------------------------------------------------------ */

const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;

type AttachmentMap = Record<string, string>;

function collectDataUrls(
  value: unknown,
  path: string,
  out: AttachmentMap
): void {
  if (typeof value === 'string') {
    if (DATA_URL_PATTERN.test(value)) out[path] = value;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectDataUrls(item, `${path}[${index}]`, out)
    );
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(
      value as Record<string, unknown>
    )) {
      collectDataUrls(child, path ? `${path}.${key}` : key, out);
    }
  }
}

function stripDataUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return (DATA_URL_PATTERN.test(value) ? '' : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDataUrls(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(
      value as Record<string, unknown>
    )) {
      out[key] = stripDataUrls(child);
    }
    return out as T;
  }
  return value;
}

function setAtPath(
  target: Record<string, unknown>,
  path: string,
  value: string
): void {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let cursor: Record<string, unknown> | unknown[] = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    const next = (cursor as Record<string, unknown>)[part];
    if (!next || typeof next !== 'object') return;
    cursor = next as Record<string, unknown>;
  }
  (cursor as Record<string, unknown>)[parts[parts.length - 1]] = value;
}

function attachmentFingerprint(dataUrl: string): string {
  let hash = 5381;
  for (let i = 0; i < dataUrl.length; i++) {
    hash = ((hash << 5) + hash + dataUrl.charCodeAt(i)) >>> 0;
  }
  return `${dataUrl.length}:${hash.toString(36)}`;
}

interface LampiranCacheEntry {
  driveId: string;
  fingerprint: string;
}

type LampiranCache = Record<string, Record<string, LampiranCacheEntry>>;

function loadLampiranCache(): LampiranCache {
  try {
    const raw = window.localStorage.getItem(ANTREAN_LAMPIRAN_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as LampiranCache)
      : {};
  } catch {
    return {};
  }
}

function saveLampiranCache(cache: LampiranCache): void {
  try {
    window.localStorage.setItem(
      ANTREAN_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // tanda tangannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: AntreanEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Tanda tangan antrean tidak dikenali untuk diunggah ke Drive.');
  }
  const mimeType = match[1];
  const ext = mimeType.includes('pdf')
    ? 'pdf'
    : mimeType.includes('png')
      ? 'png'
      : 'jpg';
  const safeId = entry.rowId.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const safePath = path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const result = await callSheetsData<{ fileId: string }>({
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `antrean-${entry.data.status}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas tanda tangan antrean.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=antrean&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas tanda tangan antrean tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

/** Batas sel pintu server; data_json yang melebihi ini ditolak jujur. */
const MAX_DATA_JSON_CHARS = 44000;

export function antreanEntryToRow(
  entry: AntreanEntry,
  lampiranDrive: AttachmentMap,
  actorName: string
): SheetRow {
  const now = new Date().toISOString();
  const data = entry.data;
  const dataJson = JSON.stringify(stripDataUrls(data));
  if (dataJson.length > MAX_DATA_JSON_CHARS) {
    throw new Error(
      `Dokumen antrean "${data.title}" terlalu besar untuk satu baris Sheets (${dataJson.length} karakter sesudah tanda tangan dipindah ke Drive), jadi belum tersimpan ke Sheets. Data lokal di perangkat ini tidak dihapus.`
    );
  }
  return {
    id: entry.rowId,
    dibuat_pada: text(data.exportedAt) || now,
    diubah_pada:
      text(data.decidedAt) ||
      text(data.emailNotification?.attemptedAt) ||
      text(data.exportedAt) ||
      now,
    dibuat_oleh: text(data.exporter?.name) || actorName,
    status: data.status,
    judul: text(data.title),
    format: text(data.formatLabel),
    penerima_id: text(data.recipientId),
    penerima_nama: text(data.recipientName),
    penerima_jabatan: text(data.recipientTitle),
    penerima_email: text(data.recipientEmail),
    pengekspor_nama: text(data.exporter?.name),
    status_email: text(data.emailNotification?.status),
    catatan_verifikator: text(data.verifierNote),
    lampiran_drive_json: JSON.stringify(lampiranDrive),
    data_json: dataJson,
  };
}

export function antreanRowToEntry(
  row: SheetRow
): { entry: AntreanEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  if (!KNOWN_STATUSES.includes(row.status as ExportQueueStatus)) return null;
  try {
    const parsed = JSON.parse(row.data_json || 'null') as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const data = parsed as ExportQueueEntry;
    if (!data.id) data.id = row.id;
    if (!KNOWN_STATUSES.includes(data.status)) {
      data.status = row.status as ExportQueueStatus;
    }
    let lampiranDrive: AttachmentMap = {};
    try {
      const raw = JSON.parse(row.lampiran_drive_json || '{}') as unknown;
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        lampiranDrive = raw as AttachmentMap;
      }
    } catch {
      lampiranDrive = {};
    }
    return {
      entry: { rowId: row.id, tab: ANTREAN_TAB, data },
      lampiranDrive,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

export async function pushAntreanEntries(
  entries: AntreanEntry[],
  actorName: string
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  const rows: SheetRow[] = [];
  for (const entry of entries) {
    const current: AttachmentMap = {};
    collectDataUrls(entry.data, '', current);
    const cachedForEntry = cache[entry.rowId] ?? {};
    const lampiranDrive: AttachmentMap = {};
    const nextCache: Record<string, LampiranCacheEntry> = {};
    for (const [path, dataUrl] of Object.entries(current)) {
      const fingerprint = attachmentFingerprint(dataUrl);
      const cached = cachedForEntry[path];
      if (cached && cached.fingerprint === fingerprint) {
        lampiranDrive[path] = cached.driveId;
        nextCache[path] = cached;
      } else {
        const driveId = await uploadAttachment(entry, path, dataUrl);
        lampiranDrive[path] = driveId;
        nextCache[path] = { driveId, fingerprint };
      }
    }
    cache[entry.rowId] = nextCache;
    rows.push(antreanEntryToRow(entry, lampiranDrive, actorName));
  }
  saveLampiranCache(cache);
  for (let i = 0; i < rows.length; i += 200) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'upsert', tab: ANTREAN_TAB, rows: rows.slice(i, i + 200) },
    });
  }
}

export async function deleteAntreanEntries(
  entries: AntreanEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  for (const entry of entries) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'delete', tab: ANTREAN_TAB, id: entry.rowId },
    });
    delete cache[entry.rowId];
  }
  saveLampiranCache(cache);
}

function loadSyncedEntries(): AntreanEntry[] | null {
  try {
    const raw = window.localStorage.getItem(ANTREAN_SYNCED_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AntreanEntry[]) : null;
  } catch {
    return null;
  }
}

function saveSyncedEntries(entries: AntreanEntry[]): void {
  try {
    window.localStorage.setItem(ANTREAN_SYNCED_KEY, JSON.stringify(entries));
    window.localStorage.removeItem(ANTREAN_SYNC_ERROR_KEY);
  } catch {
    // Potret sinkron gagal tersimpan: dorongan berikutnya
    // mengirim ulang selisihnya, upsert per id tidak menggandakan.
  }
}

export function buildAntreanBackup(
  queue: ExportQueueEntry[]
): Record<string, unknown> {
  const jumlahPerStatus: Record<string, number> = {};
  for (const entry of queue) {
    jumlahPerStatus[entry.status] = (jumlahPerStatus[entry.status] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan antrean verifikator lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerStatus,
    entries: queue,
  };
}

function backupLocalAntreanOnce(queue: ExportQueueEntry[]): void {
  try {
    if (window.localStorage.getItem(ANTREAN_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      ANTREAN_BACKUP_STORAGE_KEY,
      JSON.stringify(buildAntreanBackup(queue))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan.
  }
}

/**
 * Tarik seluruh antrean dari Sheets ke localStorage antrean.
 * Perubahan lokal yang belum terdorong didorong dulu; tab kosong
 * + data lokal ada → unggah migrasi awal; tab berisi → isi
 * Sheets dipakai dan entri lokal yang tidak ada/berbeda di
 * Sheets dicadangkan sekali sebelum cache diganti.
 */
export async function pullAntrean(
  actorName: string
): Promise<ExportQueueEntry[]> {
  // Dorong dulu perubahan lokal yang belum terkonfirmasi Sheets
  // agar tarikan tidak menimpa edit/hapus yang belum terkirim.
  // Bila dorongan gagal, galatnya diteruskan dan cache lokal
  // dipertahankan (bootstrap memakai cache perangkat).
  const syncedBefore = loadSyncedEntries();
  if (syncedBefore !== null) {
    const localBefore = entriesFromAntreanQueue(readLocalAntreanQueue());
    const pending = diffAntreanEntries(syncedBefore, localBefore);
    if (pending.changed.length > 0 || pending.deleted.length > 0) {
      await flushAntreanSync(actorName);
    }
  }

  const localQueue = readLocalAntreanQueue();
  const localEntries = entriesFromAntreanQueue(localQueue);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: AntreanEntry[] = [];
  const downloads: Array<{ entry: AntreanEntry; path: string; fileId: string }> =
    [];

  const rows = await listTabRows();
  const sheetItems = rows
    .map((row) => antreanRowToEntry(row))
    .filter(
      (item): item is { entry: AntreanEntry; lampiranDrive: AttachmentMap } =>
        Boolean(item)
    );

  if (sheetItems.length === 0) {
    if (localEntries.length === 0 || hasMigratedToSheets()) {
      markMigratedToSheets();
      writeLocalAntreanQueue([]);
      saveSyncedEntries([]);
      return [];
    }
    await pushAntreanEntries(localEntries, actorName);
    markMigratedToSheets();
    saveSyncedEntries(localEntries);
    return localQueue;
  }
  markMigratedToSheets();

  const sheetByKey = new Map(
    sheetItems.map((item) => [`${ANTREAN_TAB}:${item.entry.rowId}`, item])
  );
  const hasLocalOnlyOrDifferent = localEntries.some((entry) => {
    const sheet = sheetByKey.get(`${entry.tab}:${entry.rowId}`);
    if (!sheet) return true;
    return (
      JSON.stringify(stripDataUrls(entry.data)) !==
      JSON.stringify(sheet.entry.data)
    );
  });

  for (const item of sheetItems) {
    const entry: AntreanEntry = {
      ...item.entry,
      data: JSON.parse(JSON.stringify(item.entry.data)) as ExportQueueEntry,
    };
    const local = localByKey.get(`${ANTREAN_TAB}:${entry.rowId}`);
    const localUrls: AttachmentMap = {};
    if (local) collectDataUrls(local.data, '', localUrls);
    const sameAsLocal =
      local !== undefined &&
      JSON.stringify(stripDataUrls(local.data)) ===
        JSON.stringify(entry.data);
    const cachedForEntry = cache[entry.rowId] ?? {};
    const nextCache: Record<string, LampiranCacheEntry> = {};
    for (const [path, fileId] of Object.entries(item.lampiranDrive)) {
      const cachedUrl = localUrls[path];
      const cached = cachedForEntry[path];
      if (
        cachedUrl &&
        (sameAsLocal ||
          (cached &&
            cached.driveId === fileId &&
            cached.fingerprint === attachmentFingerprint(cachedUrl)))
      ) {
        setAtPath(entry.data as unknown as Record<string, unknown>, path, cachedUrl);
        nextCache[path] = {
          driveId: fileId,
          fingerprint: attachmentFingerprint(cachedUrl),
        };
      } else {
        downloads.push({ entry, path, fileId });
        if (cached && cached.driveId === fileId) {
          nextCache[path] = cached;
        }
      }
    }
    cache[entry.rowId] = nextCache;
    resultEntries.push(entry);
  }

  if (hasLocalOnlyOrDifferent && syncedBefore === null) {
    backupLocalAntreanOnce(localQueue);
  }

  const queue = downloads.slice(0, 1000);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadAttachment(item.fileId);
        setAtPath(
          item.entry.data as unknown as Record<string, unknown>,
          item.path,
          dataUrl
        );
        const cachedForEntry = cache[item.entry.rowId] ?? {};
        cachedForEntry[item.path] = {
          driveId: item.fileId,
          fingerprint: attachmentFingerprint(dataUrl),
        };
        cache[item.entry.rowId] = cachedForEntry;
      } catch {
        // Tanda tangan gagal diunduh: entri tetap tampil tanpanya;
        // jalur fieldnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);

  const resultQueue = queueFromAntreanEntries(resultEntries);
  writeLocalAntreanQueue(resultQueue);
  saveSyncedEntries(entriesFromAntreanQueue(resultQueue));
  return resultQueue;
}

/* ------------------------------------------------------------------ */
/* Dorongan dari saveExportQueue                                       */
/* ------------------------------------------------------------------ */

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushInFlight: Promise<void> | null = null;

/**
 * Dipanggil saveExportQueue sesudah menulis localStorage. Bila
 * saklar antrean = Sheets, selisih terhadap potret
 * terkonfirmasi didorong (dijeda singkat agar simpan beruntun —
 * mis. masuk antrean lalu status email menyusul — menjadi satu
 * dorongan). Kegagalan dicatat di ANTREAN_SYNC_ERROR_KEY dan
 * dicoba lagi pada simpan atau bootstrap berikutnya — tidak ada
 * keberhasilan palsu dan data lokal tidak dihapus.
 */
export function queueAntreanSync(actorName = 'Admin HSE'): void {
  if (typeof window === 'undefined') return;
  if (!isSheetsSource('antrean')) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void flushAntreanSync(actorName).catch(() => undefined);
  }, 800);
}

export async function flushAntreanSync(
  actorName = 'Admin HSE'
): Promise<void> {
  if (!isSheetsSource('antrean')) return;
  if (pushInFlight) return pushInFlight;
  pushInFlight = (async () => {
    // Ulangi sampai antrean lokal sama dengan potret
    // terkonfirmasi, agar simpan yang datang selagi dorongan
    // berjalan (mis. status email) ikut terkirim.
    for (;;) {
      const before = loadSyncedEntries() ?? [];
      const after = entriesFromAntreanQueue(readLocalAntreanQueue());
      const { changed, deleted } = diffAntreanEntries(before, after);
      if (changed.length === 0 && deleted.length === 0) {
        if (loadSyncedEntries() === null) saveSyncedEntries(after);
        return;
      }
      await pushAntreanEntries(changed, actorName);
      await deleteAntreanEntries(deleted);
      markMigratedToSheets();
      saveSyncedEntries(after);
    }
  })();
  try {
    await pushInFlight;
  } catch (err) {
    try {
      window.localStorage.setItem(
        ANTREAN_SYNC_ERROR_KEY,
        err instanceof Error ? err.message : 'Dorongan antrean ke Sheets gagal.'
      );
    } catch {
      // Abaikan: galat berikutnya tetap dicoba lagi.
    }
    throw err;
  } finally {
    pushInFlight = null;
  }
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface AntreanMigrationResult {
  status: ExportQueueStatus;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export async function migrateLocalAntreanToSheets(
  localQueue: ExportQueueEntry[],
  actorName: string
): Promise<AntreanMigrationResult[]> {
  const localEntries = entriesFromAntreanQueue(localQueue);
  const rowsBefore = await listTabRows();
  const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
  const missing = localEntries.filter((entry) => !sheetIds.has(entry.rowId));
  if (missing.length > 0) {
    await pushAntreanEntries(missing, actorName);
  }
  const rowsAfter = await listTabRows();
  markMigratedToSheets();
  saveSyncedEntries(localEntries);

  return KNOWN_STATUSES.map((status) => {
    const statusLocal = localEntries.filter(
      (entry) => entry.data.status === status
    );
    const statusMissing = missing.filter(
      (entry) => entry.data.status === status
    );
    return {
      status,
      label: ANTREAN_STATUS_LABELS[status],
      localCount: statusLocal.length,
      uploadedCount: statusMissing.length,
      skippedCount: statusLocal.length - statusMissing.length,
      sheetCountAfter: rowsAfter.filter((row) => row.status === status).length,
    };
  });
}
