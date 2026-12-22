/**
 * Sinkronisasi Laporan Komite K3 ke Google Sheets + Drive
 * lewat pintu server `/api/sheets-data` — modul ketujuh
 * program migrasi database (keputusan pengguna 2026-12-21,
 * dipercepat 2026-12-22), mengikuti pola logbook, insiden,
 * ceklis, tenant, ronde, penilaian.
 *
 * Cakupan modul komiteK3 (tab `komite_k3`):
 * - Laporan Komite K3 (jenis "laporan"): record HSE modul
 *   k3_laporan_p2k3, pulih persis — termasuk tahap alur
 *   HSE Membuat Laporan → Terinput ke Disnaker → Terunggah →
 *   HC Verifikasi (komiteK3Stage), status generik yang selaras,
 *   PJ, catatan verifikasi, dan lampiran PDF laporan.
 * - Stempel verifikasi Unit Head HSE milik laporan Komite K3
 *   (jenis "verifikasi-unit-head").
 *
 * Spreadsheet adalah sumber kebenaran saat saklar komiteK3 =
 * Sheets; salinan browser menjadi cache tampilan/ekspor.
 * Setiap mutasi laporan didorong ke Sheets dan hanya
 * dinyatakan berhasil sesudah Sheets menerimanya; kegagalan
 * mengembalikan cache (lihat pembungkus di localHseApi.ts).
 *
 * Lampiran PDF (attachment.dataUrl) tidak ikut `data_json`:
 * diunggah utuh ke Drive folder `komite-k3` dan barisnya
 * menyimpan peta jalur field → id berkas Drive di
 * `lampiran_drive_json`; di perangkat lain lampiran diunduh
 * kembali ke jalur field asalnya. Peta id Drive yang dikenal
 * perangkat ini dicatat beserta sidik isinya supaya simpan
 * ulang tidak mengunggah ulang lampiran yang tidak berubah.
 *
 * Peralihan pertama per perangkat: tab Sheets kosong
 * sedangkan data lokal ada → data lokal diunggah sebagai
 * migrasi awal. Tab berisi dan perangkat ini punya laporan
 * lokal yang tidak ada di Sheets → dicadangkan sekali ke
 * localStorage `mhkn_hse_komitek3_backup_sebelum_sheets_v1`
 * sebelum cache diganti isi Sheets.
 */

import type {
  BootstrapPayload,
  DataVerificationEntry,
  HseRecord,
} from '../types/hse';
import {
  komiteK3StageLabel,
  komiteK3StageOf,
  komiteK3StageResponsible,
} from './komiteK3Stage';

export type KomiteK3Kind = 'laporan' | 'verifikasi-unit-head';

export const KOMITE_K3_KIND_LABELS: Record<KomiteK3Kind, string> = {
  laporan: 'Laporan Komite K3',
  'verifikasi-unit-head': 'Verifikasi Unit Head HSE Komite K3',
};

export const KOMITE_K3_TAB = 'komite_k3';

export const KOMITE_K3_BACKUP_STORAGE_KEY =
  'mhkn_hse_komitek3_backup_sebelum_sheets_v1';

export const KOMITE_K3_SHEETS_MIGRATED_KEY =
  'mhkn_hse_komitek3_sheets_migrated_v1';

export const KOMITE_K3_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_komitek3_lampiran_drive_v1';

function hasMigratedToSheets(): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(KOMITE_K3_SHEETS_MIGRATED_KEY)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(): void {
  try {
    window.localStorage.setItem(
      KOMITE_K3_SHEETS_MIGRATED_KEY,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Potret data Komite K3 ⇄ entri baris Sheets                          */
/* ------------------------------------------------------------------ */

export interface KomiteK3Snapshot {
  /** Record Laporan Komite K3 (modul k3_laporan_p2k3). */
  records: HseRecord[];
  /** Hanya stempel verifikasi milik laporan Komite K3. */
  dataVerifications: Record<string, DataVerificationEntry>;
}

export interface KomiteK3Entry {
  rowId: string;
  tab: string;
  kind: KomiteK3Kind;
  data: unknown;
}

/** Record Laporan Komite K3. */
export function isKomiteK3Record(rec: HseRecord): boolean {
  return rec.moduleId === 'k3_laporan_p2k3';
}

function isKomiteK3DataVerification(
  entry: DataVerificationEntry,
  komiteRecordIds: Set<string>
): boolean {
  return entry.dataKind === 'record' && komiteRecordIds.has(entry.dataId);
}

export function extractKomiteK3Snapshot(
  source: BootstrapPayload
): KomiteK3Snapshot {
  const records = (source.records ?? []).filter(isKomiteK3Record);
  const ids = new Set(records.map((rec) => rec.id));
  const dataVerifications: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(source.dataVerifications ?? {})) {
    if (entry && isKomiteK3DataVerification(entry, ids)) {
      dataVerifications[key] = entry;
    }
  }
  return { records, dataVerifications };
}

export function entriesFromKomiteK3Snapshot(
  snapshot: KomiteK3Snapshot
): KomiteK3Entry[] {
  const entries: KomiteK3Entry[] = [];
  for (const rec of snapshot.records) {
    entries.push({ rowId: rec.id, tab: KOMITE_K3_TAB, kind: 'laporan', data: rec });
  }
  for (const entry of Object.values(snapshot.dataVerifications)) {
    entries.push({
      rowId: `verifikasi-unit-head:record:${entry.dataId}`,
      tab: KOMITE_K3_TAB,
      kind: 'verifikasi-unit-head',
      data: entry,
    });
  }
  return entries;
}

export function snapshotFromKomiteK3Entries(
  entries: KomiteK3Entry[]
): KomiteK3Snapshot {
  const snapshot: KomiteK3Snapshot = { records: [], dataVerifications: {} };
  for (const entry of entries) {
    if (entry.kind === 'laporan') {
      snapshot.records.push(entry.data as HseRecord);
    } else {
      const data = entry.data as DataVerificationEntry;
      if (data.dataKind && data.dataId) {
        snapshot.dataVerifications[`${data.dataKind}:${data.dataId}`] = data;
      }
    }
  }
  snapshot.records.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return snapshot;
}

/** Gabungkan record Komite K3 hasil tarikan; record modul lain utuh. */
export function mergeKomiteK3Records(
  localRecords: HseRecord[],
  pulledKomiteRecords: HseRecord[]
): HseRecord[] {
  const others = localRecords.filter((rec) => !isKomiteK3Record(rec));
  return [...pulledKomiteRecords, ...others];
}

/** Gabungkan stempel verifikasi; stempel modul lain utuh. */
export function mergeKomiteK3DataVerifications(
  local: Record<string, DataVerificationEntry>,
  pulled: Record<string, DataVerificationEntry>,
  localKomiteIds: Set<string>,
  pulledKomiteIds: Set<string>
): Record<string, DataVerificationEntry> {
  const ids = new Set([...localKomiteIds, ...pulledKomiteIds]);
  const merged: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(local)) {
    if (entry && !isKomiteK3DataVerification(entry, ids)) {
      merged[key] = entry;
    }
  }
  return { ...merged, ...pulled };
}

export function diffKomiteK3Entries(
  before: KomiteK3Entry[],
  after: KomiteK3Entry[]
): { changed: KomiteK3Entry[]; deleted: KomiteK3Entry[] } {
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
          body: JSON.stringify({ module: 'komiteK3', ...init.body }),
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
    query: `action=list&module=komiteK3&tab=${encodeURIComponent(KOMITE_K3_TAB)}`,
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
    const raw = window.localStorage.getItem(KOMITE_K3_LAMPIRAN_CACHE_KEY);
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
      KOMITE_K3_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: KomiteK3Entry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Lampiran Komite K3 tidak dikenali untuk diunggah ke Drive.');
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
        name: `komite-k3-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas lampiran Komite K3.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=komiteK3&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas lampiran Komite K3 tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'application/pdf'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: KomiteK3Entry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      jenis: entry.kind,
      kode: '',
      judul: '',
      tanggal: text(data.verifiedAt).slice(0, 10),
      tahap_alur: '',
      status_laporan: '',
      pj: '',
      diverifikasi_oleh: text(data.verifiedBy),
    };
  }
  const stage = komiteK3StageOf(
    data as { komiteK3Stage?: HseRecord['komiteK3Stage']; status: HseRecord['status'] }
  );
  return {
    jenis: entry.kind,
    kode: text(data.code),
    judul: text(data.reportTitle || data.title),
    tanggal: text(data.date),
    tahap_alur: komiteK3StageLabel(stage),
    status_laporan: text(data.status),
    pj: text(data.pic) || komiteK3StageResponsible(stage, data.status as HseRecord['status']),
    diverifikasi_oleh: text(data.verifiedBy),
  };
}

function entryTimestamps(
  entry: KomiteK3Entry,
  now: string
): { dibuatPada: string; diubahPada: string } {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      dibuatPada: text(data.verifiedAt) || now,
      diubahPada: text(data.verifiedAt) || now,
    };
  }
  return {
    dibuatPada: text(data.createdAt) || now,
    diubahPada: text(data.verifiedAt) || text(data.createdAt) || now,
  };
}

export function komiteK3EntryToRow(
  entry: KomiteK3Entry,
  lampiranDrive: AttachmentMap,
  actorName: string
): SheetRow {
  const now = new Date().toISOString();
  const stamps = entryTimestamps(entry, now);
  return {
    id: entry.rowId,
    dibuat_pada: stamps.dibuatPada,
    diubah_pada: stamps.diubahPada,
    dibuat_oleh: actorName,
    status: 'aktif',
    ...summaryColumns(entry),
    lampiran_drive_json: JSON.stringify(lampiranDrive),
    data_json: JSON.stringify(stripDataUrls(entry.data)),
  };
}

const KNOWN_KINDS = Object.keys(KOMITE_K3_KIND_LABELS) as KomiteK3Kind[];

export function komiteK3RowToEntry(
  row: SheetRow
): { entry: KomiteK3Entry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  const kind = KNOWN_KINDS.find((candidate) => candidate === row.jenis);
  if (!kind) return null;
  try {
    const parsed = JSON.parse(row.data_json || 'null') as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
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
      entry: { rowId: row.id, tab: KOMITE_K3_TAB, kind, data: parsed },
      lampiranDrive,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

export async function pushKomiteK3Entries(
  entries: KomiteK3Entry[],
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
    rows.push(komiteK3EntryToRow(entry, lampiranDrive, actorName));
  }
  saveLampiranCache(cache);
  for (let i = 0; i < rows.length; i += 200) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'upsert', tab: KOMITE_K3_TAB, rows: rows.slice(i, i + 200) },
    });
  }
}

export async function deleteKomiteK3Entries(
  entries: KomiteK3Entry[]
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  for (const entry of entries) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'delete', tab: KOMITE_K3_TAB, id: entry.rowId },
    });
    delete cache[entry.rowId];
  }
  saveLampiranCache(cache);
}

function backupLocalKomiteK3Once(snapshot: KomiteK3Snapshot): void {
  try {
    if (window.localStorage.getItem(KOMITE_K3_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      KOMITE_K3_BACKUP_STORAGE_KEY,
      JSON.stringify(buildKomiteK3Backup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan.
  }
}

export async function pullKomiteK3(
  localSnapshot: KomiteK3Snapshot,
  actorName: string
): Promise<KomiteK3Snapshot> {
  const localEntries = entriesFromKomiteK3Snapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: KomiteK3Entry[] = [];
  const downloads: Array<{ entry: KomiteK3Entry; path: string; fileId: string }> =
    [];

  const rows = await listTabRows();
  const sheetItems = rows
    .map((row) => komiteK3RowToEntry(row))
    .filter(
      (item): item is { entry: KomiteK3Entry; lampiranDrive: AttachmentMap } =>
        Boolean(item)
    );

  if (sheetItems.length === 0) {
    if (localEntries.length === 0 || hasMigratedToSheets()) {
      markMigratedToSheets();
      return snapshotFromKomiteK3Entries([]);
    }
    await pushKomiteK3Entries(localEntries, actorName);
    markMigratedToSheets();
    return localSnapshot;
  }
  markMigratedToSheets();

  const sheetKeys = new Set(
    sheetItems.map((item) => `${KOMITE_K3_TAB}:${item.entry.rowId}`)
  );
  const hasLocalOnly = localEntries.some(
    (entry) => !sheetKeys.has(`${entry.tab}:${entry.rowId}`)
  );

  for (const item of sheetItems) {
    const entry: KomiteK3Entry = {
      ...item.entry,
      data: JSON.parse(JSON.stringify(item.entry.data)) as unknown,
    };
    const local = localByKey.get(`${KOMITE_K3_TAB}:${entry.rowId}`);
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
        setAtPath(entry.data as Record<string, unknown>, path, cachedUrl);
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

  if (hasLocalOnly) {
    backupLocalKomiteK3Once(localSnapshot);
  }

  const queue = downloads.slice(0, 1000);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadAttachment(item.fileId);
        setAtPath(item.entry.data as Record<string, unknown>, item.path, dataUrl);
        const cachedForEntry = cache[item.entry.rowId] ?? {};
        cachedForEntry[item.path] = {
          driveId: item.fileId,
          fingerprint: attachmentFingerprint(dataUrl),
        };
        cache[item.entry.rowId] = cachedForEntry;
      } catch {
        // Lampiran gagal diunduh: data tetap tampil tanpa lampirannya;
        // nama berkasnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);
  return snapshotFromKomiteK3Entries(resultEntries);
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface KomiteK3MigrationResult {
  kind: KomiteK3Kind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildKomiteK3Backup(
  snapshot: KomiteK3Snapshot
): Record<string, unknown> {
  const entries = entriesFromKomiteK3Snapshot(snapshot);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data Laporan Komite K3 lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    records: snapshot.records,
    dataVerifications: snapshot.dataVerifications,
  };
}

export async function migrateLocalKomiteK3ToSheets(
  localSnapshot: KomiteK3Snapshot,
  actorName: string
): Promise<KomiteK3MigrationResult[]> {
  const localEntries = entriesFromKomiteK3Snapshot(localSnapshot);
  const rowsBefore = await listTabRows();
  const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
  const missing = localEntries.filter((entry) => !sheetIds.has(entry.rowId));
  if (missing.length > 0) {
    await pushKomiteK3Entries(missing, actorName);
  }
  const rowsAfter = await listTabRows();
  markMigratedToSheets();

  return KNOWN_KINDS.map((kind) => {
    const kindLocal = localEntries.filter((entry) => entry.kind === kind);
    const kindMissing = missing.filter((entry) => entry.kind === kind);
    return {
      kind,
      label: KOMITE_K3_KIND_LABELS[kind],
      localCount: kindLocal.length,
      uploadedCount: kindMissing.length,
      skippedCount: kindLocal.length - kindMissing.length,
      sheetCountAfter: rowsAfter.filter((row) => row.jenis === kind).length,
    };
  });
}
