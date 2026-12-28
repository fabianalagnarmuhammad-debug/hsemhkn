/**
 * Sinkronisasi Pengaturan & Data Induk ke Google Sheets + Drive
 * lewat pintu server `/api/sheets-data` — modul TERAKHIR
 * program migrasi database (keputusan pengguna 2026-12-21,
 * dipercepat 2026-12-22), mengikuti pola logbook, insiden,
 * ceklis, tenant, ronde, penilaian, komiteK3, antrean.
 *
 * Cakupan (tab `pengaturan` + `inventaris`):
 * - Jumlah pekerja statistik per tahun (12 bulan per tahun).
 * - Pilihan penandatangan export (Kelola Pilihan Penandatangan
 *   Export, khusus Admin di Kontrol Pengguna).
 * - Daftar penerima verifikator (Kelola Penerima, khusus Admin
 *   di Kontrol Pengguna; daftar sementara 5 nama tanpa email
 *   ikut apa adanya sampai daftar resmi pengguna masuk).
 * - Penghitung kode record (docSequenceCounters).
 * - Folder arsip dokumen + penugasan dokumen ke folder
 *   (archiveFolders/archiveFolderAssignments; berkas dokumen
 *   arsipnya sendiri tidak ikut modul ini).
 * - Data inventaris: APD, peralatan evakuasi, pemakaian APD,
 *   dan record inventaris spill kit.
 *
 * Jalur sinkronisasi gabungan dua pola sebelumnya:
 * - Bagian yang hidup di store lokal utama (pekerja,
 *   penghitung, folder arsip, inventaris) mengikuti pola
 *   komiteK3: tarikan saat bootstrap/GET terkait dan dorongan
 *   selisih sesudah mutasi lewat pembungkus localHseApi.ts;
 *   gagal dorong = cache dikembalikan + galat jujur.
 * - Daftar penandatangan export dan penerima verifikator hidup
 *   di localStorage sendiri mengikuti pola antrean: tarikan
 *   bootstrap menulisnya kembali ke localStorage daftar itu dan
 *   setiap save menjadwalkan dorongan selisih terhadap potret
 *   terakhir yang terkonfirmasi Sheets; gagal dicatat dan
 *   dicoba lagi pada simpan/bootstrap berikutnya.
 *
 * Lampiran data URL (mis. foto record spill kit) tidak ikut
 * `data_json`: diunggah utuh ke Drive folder `dokumen-final`
 * dan barisnya menyimpan peta jalur field → id berkas Drive di
 * `lampiran_drive_json`, sama seperti modul sebelumnya.
 *
 * Peralihan pertama per perangkat: tab Sheets kosong sedangkan
 * data lokal ada → data lokal diunggah sebagai migrasi awal.
 * Tab berisi dan perangkat ini punya entri lokal yang tidak ada
 * di Sheets → dicadangkan sekali ke localStorage
 * `mhkn_hse_pengaturan_backup_sebelum_sheets_v1` sebelum cache
 * diganti isi Sheets.
 */

import { isSheetsSource } from './dataSource';
import { normalizeWorkersByYear } from './workAccidentWorkers';
import type {
  ApdInventoryItem,
  ApdUsageRecord,
  ArchiveFolder,
  BootstrapPayload,
  EvacuationEquipmentItem,
  HseRecord,
} from '../types/hse';
import type { ExportSignatoryOption } from './exportSignatories';
import type { ExportRecipient } from './exportSignature';
import {
  loadStoredPasswordHashes,
  mergeStoredPasswordHashes,
  type StoredPasswordHash,
} from './authAccess';

export const PENGATURAN_TAB = 'pengaturan';
export const INVENTARIS_TAB = 'inventaris';

export const PENGATURAN_BACKUP_STORAGE_KEY =
  'mhkn_hse_pengaturan_backup_sebelum_sheets_v1';
export const PENGATURAN_SHEETS_MIGRATED_KEY =
  'mhkn_hse_pengaturan_sheets_migrated_v1';
export const PENGATURAN_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_pengaturan_lampiran_drive_v1';
export const PENGATURAN_SYNCED_KEY = 'mhkn_hse_pengaturan_synced_v1';
export const PENGATURAN_SYNC_ERROR_KEY = 'mhkn_hse_pengaturan_sync_error_v1';

const STORE_STORAGE_KEY = 'mhkn_hse_portal_store_v1';
const SIGNATORY_OPTIONS_KEY = 'mhkn_hse_export_signatory_options_v1';
const RECIPIENTS_KEY = 'mhkn_hse_export_recipients_v1';

export type PengaturanKind =
  | 'pekerja'
  | 'penandatangan-export'
  | 'penerima-verifikator'
  | 'penghitung-kode'
  | 'folder-arsip'
  | 'penugasan-arsip'
  | 'inventaris-apd'
  | 'inventaris-evakuasi'
  | 'pemakaian-apd'
  | 'inventaris-spill-kit'
  | 'akun-kata-sandi';

export const PENGATURAN_KIND_LABELS: Record<PengaturanKind, string> = {
  pekerja: 'Jumlah Pekerja Statistik per Tahun',
  'penandatangan-export': 'Pilihan Penandatangan Export',
  'penerima-verifikator': 'Daftar Penerima Verifikator',
  'penghitung-kode': 'Penghitung Kode Record',
  'folder-arsip': 'Folder Arsip Dokumen',
  'penugasan-arsip': 'Penugasan Dokumen ke Folder Arsip',
  'inventaris-apd': 'Inventaris APD',
  'inventaris-evakuasi': 'Inventaris Peralatan Evakuasi',
  'pemakaian-apd': 'Pemakaian APD',
  'inventaris-spill-kit': 'Inventaris Spill Kit',
  'akun-kata-sandi': 'Kata Sandi Akun (hash)',
};

const KNOWN_KINDS = Object.keys(PENGATURAN_KIND_LABELS) as PengaturanKind[];

function tabForKind(kind: PengaturanKind): string {
  return kind.startsWith('inventaris-') || kind === 'pemakaian-apd'
    ? INVENTARIS_TAB
    : PENGATURAN_TAB;
}

function hasMigratedToSheets(): boolean {
  try {
    return Boolean(window.localStorage.getItem(PENGATURAN_SHEETS_MIGRATED_KEY));
  } catch {
    return false;
  }
}

function markMigratedToSheets(): void {
  try {
    window.localStorage.setItem(
      PENGATURAN_SHEETS_MIGRATED_KEY,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Potret pengaturan ⇄ entri baris Sheets                              */
/* ------------------------------------------------------------------ */

export interface PengaturanSnapshot {
  workersByYear: Record<string, number[]>;
  signatoryOptions: ExportSignatoryOption[];
  recipients: ExportRecipient[];
  counters: Record<string, number>;
  archiveFolders: ArchiveFolder[];
  archiveAssignments: Record<string, string>;
  apdInventory: ApdInventoryItem[];
  evacuationEquipment: EvacuationEquipmentItem[];
  apdUsages: ApdUsageRecord[];
  spillKitRecords: HseRecord[];
  passwordHashes: StoredPasswordHash[];
}

export interface PengaturanEntry {
  rowId: string;
  tab: string;
  kind: PengaturanKind;
  data: unknown;
}

export function isSpillKitRecord(rec: HseRecord): boolean {
  return rec.inventoryData?.kind === 'inventory_spill_kit';
}

type PengaturanStoreSource = BootstrapPayload & {
  docSequenceCounters?: Record<string, number>;
};

export function extractPengaturanSnapshot(
  source: PengaturanStoreSource,
  lists: {
    signatoryOptions: ExportSignatoryOption[];
    recipients: ExportRecipient[];
  }
): PengaturanSnapshot {
  return {
    workersByYear: normalizeWorkersByYear(source.workAccidentWorkersByYear),
    signatoryOptions: lists.signatoryOptions ?? [],
    recipients: lists.recipients ?? [],
    counters:
      source.docSequenceCounters &&
      typeof source.docSequenceCounters === 'object'
        ? { ...source.docSequenceCounters }
        : {},
    archiveFolders: source.archiveFolders ?? [],
    archiveAssignments: Object.fromEntries(
      Object.entries(source.archiveFolderAssignments ?? {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string'
      )
    ),
    apdInventory: source.apdInventory ?? [],
    evacuationEquipment: source.evacuationEquipment ?? [],
    apdUsages: source.apdUsages ?? [],
    spillKitRecords: (source.records ?? []).filter(isSpillKitRecord),
    passwordHashes: loadStoredPasswordHashes(),
  };
}

export function entriesFromPengaturanSnapshot(
  snapshot: PengaturanSnapshot
): PengaturanEntry[] {
  const entries: PengaturanEntry[] = [];
  const push = (kind: PengaturanKind, rowId: string, data: unknown) =>
    entries.push({ rowId, tab: tabForKind(kind), kind, data });
  for (const [year, months] of Object.entries(snapshot.workersByYear)) {
    push('pekerja', `pekerja:${year}`, { year: Number(year), months });
  }
  for (const option of snapshot.signatoryOptions) {
    if (option?.id) push('penandatangan-export', `penandatangan:${option.id}`, option);
  }
  for (const recipient of snapshot.recipients) {
    if (recipient?.id) push('penerima-verifikator', `penerima:${recipient.id}`, recipient);
  }
  for (const [key, value] of Object.entries(snapshot.counters)) {
    push('penghitung-kode', `penghitung:${key}`, { key, value });
  }
  for (const folder of snapshot.archiveFolders) {
    if (folder?.id) push('folder-arsip', `folder-arsip:${folder.id}`, folder);
  }
  if (Object.keys(snapshot.archiveAssignments).length > 0) {
    push('penugasan-arsip', 'penugasan-arsip', snapshot.archiveAssignments);
  }
  for (const item of snapshot.apdInventory) {
    if (item?.id) push('inventaris-apd', `apd:${item.id}`, item);
  }
  for (const item of snapshot.evacuationEquipment) {
    if (item?.id) push('inventaris-evakuasi', `evakuasi:${item.id}`, item);
  }
  for (const usage of snapshot.apdUsages) {
    if (usage?.id) push('pemakaian-apd', `pemakaian-apd:${usage.id}`, usage);
  }
  for (const rec of snapshot.spillKitRecords) {
    push('inventaris-spill-kit', rec.id, rec);
  }
  for (const item of snapshot.passwordHashes ?? []) {
    if (item?.username) push('akun-kata-sandi', `akun:${item.username}`, item);
  }
  return entries;
}

export function snapshotFromPengaturanEntries(
  entries: PengaturanEntry[]
): PengaturanSnapshot {
  const snapshot: PengaturanSnapshot = {
    workersByYear: {},
    signatoryOptions: [],
    recipients: [],
    counters: {},
    archiveFolders: [],
    archiveAssignments: {},
    apdInventory: [],
    evacuationEquipment: [],
    apdUsages: [],
    spillKitRecords: [],
    passwordHashes: [],
  };
  for (const entry of entries) {
    switch (entry.kind) {
      case 'pekerja': {
        const data = entry.data as { year?: unknown; months?: unknown };
        if (typeof data?.year === 'number') {
          snapshot.workersByYear[String(data.year)] = data.months as number[];
        }
        break;
      }
      case 'penandatangan-export':
        snapshot.signatoryOptions.push(entry.data as ExportSignatoryOption);
        break;
      case 'penerima-verifikator':
        snapshot.recipients.push(entry.data as ExportRecipient);
        break;
      case 'penghitung-kode': {
        const data = entry.data as { key?: unknown; value?: unknown };
        if (typeof data?.key === 'string' && typeof data?.value === 'number') {
          snapshot.counters[data.key] = data.value;
        }
        break;
      }
      case 'folder-arsip':
        snapshot.archiveFolders.push(entry.data as ArchiveFolder);
        break;
      case 'penugasan-arsip':
        snapshot.archiveAssignments = {
          ...(entry.data as Record<string, string>),
        };
        break;
      case 'inventaris-apd':
        snapshot.apdInventory.push(entry.data as ApdInventoryItem);
        break;
      case 'inventaris-evakuasi':
        snapshot.evacuationEquipment.push(
          entry.data as EvacuationEquipmentItem
        );
        break;
      case 'pemakaian-apd':
        snapshot.apdUsages.push(entry.data as ApdUsageRecord);
        break;
      case 'inventaris-spill-kit':
        snapshot.spillKitRecords.push(entry.data as HseRecord);
        break;
      case 'akun-kata-sandi':
        snapshot.passwordHashes.push(entry.data as StoredPasswordHash);
        break;
    }
  }
  snapshot.workersByYear = normalizeWorkersByYear(snapshot.workersByYear);
  snapshot.apdInventory.sort((a, b) => (a.no ?? 0) - (b.no ?? 0));
  snapshot.spillKitRecords.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return snapshot;
}

/** Gabungkan record spill kit hasil tarikan; record modul lain utuh. */
export function mergeSpillKitRecords(
  localRecords: HseRecord[],
  pulledSpillKitRecords: HseRecord[]
): HseRecord[] {
  const others = localRecords.filter((rec) => !isSpillKitRecord(rec));
  return [...pulledSpillKitRecords, ...others];
}

export function diffPengaturanEntries(
  before: PengaturanEntry[],
  after: PengaturanEntry[]
): { changed: PengaturanEntry[]; deleted: PengaturanEntry[] } {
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
          body: JSON.stringify({ module: 'pengaturan', ...init.body }),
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

async function listTabRows(tab: string): Promise<SheetRow[]> {
  const rows = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=pengaturan&tab=${encodeURIComponent(tab)}`,
  });
  return rows ?? [];
}

async function listAllRows(): Promise<SheetRow[]> {
  const [pengaturan, inventaris] = await Promise.all([
    listTabRows(PENGATURAN_TAB),
    listTabRows(INVENTARIS_TAB),
  ]);
  return [...pengaturan, ...inventaris];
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
    const raw = window.localStorage.getItem(PENGATURAN_LAMPIRAN_CACHE_KEY);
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
      PENGATURAN_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: PengaturanEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Lampiran pengaturan tidak dikenali untuk diunggah ke Drive.');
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
        name: `pengaturan-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas lampiran pengaturan.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=pengaturan&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas lampiran pengaturan tidak ditemukan di Drive.');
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

export function pengaturanEntryToRow(
  entry: PengaturanEntry,
  lampiranDrive: AttachmentMap,
  actorName: string
): SheetRow {
  const now = new Date().toISOString();
  const data = (entry.data ?? {}) as Record<string, unknown>;
  const dataJson = JSON.stringify(stripDataUrls(entry.data));
  if (dataJson.length > MAX_DATA_JSON_CHARS) {
    throw new Error(
      `Data pengaturan "${PENGATURAN_KIND_LABELS[entry.kind]}" (${entry.rowId}) terlalu besar untuk satu baris Sheets (${dataJson.length} karakter sesudah lampiran dipindah ke Drive), jadi belum tersimpan ke Sheets. Data lokal di perangkat ini tidak dihapus.`
    );
  }
  const base: SheetRow = {
    id: entry.rowId,
    dibuat_pada: text(data.createdAt) || now,
    diubah_pada: text(data.updatedAt) || text(data.createdAt) || now,
    dibuat_oleh: text(data.createdBy) || actorName,
    status: 'aktif',
    jenis: entry.kind,
    lampiran_drive_json: JSON.stringify(lampiranDrive),
    data_json: dataJson,
  };
  if (entry.tab === PENGATURAN_TAB) {
    return {
      ...base,
      kunci: entry.rowId,
      nama: text(data.name),
      jabatan: text(data.title),
      email: text(data.email),
      tahun: text(data.year),
      nilai:
        entry.kind === 'penghitung-kode'
          ? text(data.value)
          : entry.kind === 'pekerja' && Array.isArray(data.months)
            ? text(
                Math.round(
                  (data.months as number[]).reduce((a, n) => a + n, 0) / 12
                )
              )
            : '',
    };
  }
  const inventoryData = (data.inventoryData ?? {}) as Record<string, unknown>;
  return {
    ...base,
    kode: text(data.code) || text(data.displayNo),
    nama:
      text(data.jenis) ||
      text(data.title) ||
      text(inventoryData.itemName) ||
      text(data.category),
    lokasi:
      text(data.posisi) ||
      text(data.lantai) ||
      text(data.location) ||
      text(inventoryData.unitLocation),
    jumlah: text(data.jumlah) || text(inventoryData.stockQty),
    satuan: text(data.satuan) || text(inventoryData.stockUnit),
    kondisi: text(data.kondisi) || text(data.keterangan),
    pic: text(data.pic),
  };
}

export function pengaturanRowToEntry(
  row: SheetRow
): { entry: PengaturanEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  if (!KNOWN_KINDS.includes(row.jenis as PengaturanKind)) return null;
  const kind = row.jenis as PengaturanKind;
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
      entry: { rowId: row.id, tab: tabForKind(kind), kind, data: parsed },
      lampiranDrive,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

export async function pushPengaturanEntries(
  entries: PengaturanEntry[],
  actorName: string
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  const rowsByTab = new Map<string, SheetRow[]>();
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
    const rows = rowsByTab.get(entry.tab) ?? [];
    rows.push(pengaturanEntryToRow(entry, lampiranDrive, actorName));
    rowsByTab.set(entry.tab, rows);
  }
  saveLampiranCache(cache);
  for (const [tab, rows] of rowsByTab) {
    for (let i = 0; i < rows.length; i += 200) {
      await callSheetsData({
        method: 'POST',
        body: { action: 'upsert', tab, rows: rows.slice(i, i + 200) },
      });
    }
  }
}

export async function deletePengaturanEntries(
  entries: PengaturanEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  for (const entry of entries) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'delete', tab: entry.tab, id: entry.rowId },
    });
    delete cache[entry.rowId];
  }
  saveLampiranCache(cache);
}

function loadSyncedEntries(): PengaturanEntry[] | null {
  try {
    const raw = window.localStorage.getItem(PENGATURAN_SYNCED_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PengaturanEntry[]) : null;
  } catch {
    return null;
  }
}

export function saveSyncedPengaturanEntries(
  entries: PengaturanEntry[]
): void {
  try {
    window.localStorage.setItem(PENGATURAN_SYNCED_KEY, JSON.stringify(entries));
    window.localStorage.removeItem(PENGATURAN_SYNC_ERROR_KEY);
  } catch {
    // Potret sinkron gagal tersimpan: dorongan berikutnya
    // mengirim ulang selisihnya, upsert per id tidak menggandakan.
  }
}

export function buildPengaturanBackup(
  snapshot: PengaturanSnapshot
): Record<string, unknown> {
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entriesFromPengaturanSnapshot(snapshot)) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan pengaturan & data induk lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    snapshot,
  };
}

function backupLocalPengaturanOnce(snapshot: PengaturanSnapshot): void {
  try {
    if (window.localStorage.getItem(PENGATURAN_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      PENGATURAN_BACKUP_STORAGE_KEY,
      JSON.stringify(buildPengaturanBackup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan.
  }
}

/**
 * Tulis daftar penandatangan export + penerima verifikator hasil
 * tarikan ke localStorage daftar itu dan kabari halamannya.
 * Sengaja tidak lewat fungsi save daftar agar tarikan tidak
 * menjadwalkan dorongan balik ke Sheets.
 */
export function writeLocalPengaturanLists(
  snapshot: PengaturanSnapshot
): void {
  try {
    window.localStorage.setItem(
      SIGNATORY_OPTIONS_KEY,
      JSON.stringify(snapshot.signatoryOptions)
    );
    window.localStorage.setItem(
      RECIPIENTS_KEY,
      JSON.stringify(snapshot.recipients)
    );
  } catch {
    // Penyimpanan penuh: data Sheets tetap sumber kebenaran.
  }
  if (snapshot.passwordHashes?.length) {
    mergeStoredPasswordHashes(snapshot.passwordHashes);
  }
  window.dispatchEvent(
    new CustomEvent('mhkn:export-signatory-options-changed')
  );
}

/**
 * Tarik seluruh pengaturan dari Sheets. Perubahan daftar lokal
 * yang belum terdorong didorong dulu; tab kosong + data lokal
 * ada → unggah migrasi awal; tab berisi → isi Sheets dipakai
 * dan entri lokal yang tidak ada di Sheets dicadangkan sekali
 * sebelum cache diganti.
 */
export async function pullPengaturan(
  localSnapshot: PengaturanSnapshot,
  actorName: string
): Promise<PengaturanSnapshot> {
  const syncedBefore = loadSyncedEntries();
  if (syncedBefore !== null) {
    const pending = diffPengaturanEntries(
      syncedBefore,
      entriesFromPengaturanSnapshot(localSnapshot)
    );
    if (pending.changed.length > 0 || pending.deleted.length > 0) {
      await flushPengaturanSync(actorName, localSnapshot);
    }
  }

  const localEntries = entriesFromPengaturanSnapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: PengaturanEntry[] = [];
  const downloads: Array<{
    entry: PengaturanEntry;
    path: string;
    fileId: string;
  }> = [];

  const rows = await listAllRows();
  const sheetItems = rows
    .map((row) => pengaturanRowToEntry(row))
    .filter(
      (
        item
      ): item is { entry: PengaturanEntry; lampiranDrive: AttachmentMap } =>
        Boolean(item)
    );

  if (sheetItems.length === 0) {
    if (localEntries.length === 0 || hasMigratedToSheets()) {
      markMigratedToSheets();
      const empty = snapshotFromPengaturanEntries([]);
      writeLocalPengaturanLists(empty);
      saveSyncedPengaturanEntries([]);
      return empty;
    }
    await pushPengaturanEntries(localEntries, actorName);
    markMigratedToSheets();
    saveSyncedPengaturanEntries(localEntries);
    return localSnapshot;
  }
  markMigratedToSheets();

  const sheetKeys = new Set(
    sheetItems.map((item) => `${item.entry.tab}:${item.entry.rowId}`)
  );
  const hasLocalOnly = localEntries.some(
    (entry) => !sheetKeys.has(`${entry.tab}:${entry.rowId}`)
  );

  for (const item of sheetItems) {
    const entry: PengaturanEntry = {
      ...item.entry,
      data: JSON.parse(JSON.stringify(item.entry.data)) as unknown,
    };
    const local = localByKey.get(`${entry.tab}:${entry.rowId}`);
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

  if (hasLocalOnly && syncedBefore === null) {
    backupLocalPengaturanOnce(localSnapshot);
  }

  const queue = downloads.slice(0, 1000);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadAttachment(item.fileId);
        setAtPath(
          item.entry.data as Record<string, unknown>,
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
        // Lampiran gagal diunduh: data tetap tampil tanpanya;
        // jalur fieldnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);

  const snapshot = snapshotFromPengaturanEntries(resultEntries);
  writeLocalPengaturanLists(snapshot);
  saveSyncedPengaturanEntries(entriesFromPengaturanSnapshot(snapshot));
  return snapshot;
}

/* ------------------------------------------------------------------ */
/* Dorongan dari save daftar penandatangan / penerima                  */
/* ------------------------------------------------------------------ */

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Potret pengaturan saat ini dari localStorage mentah, untuk
 * dorongan dari fungsi save daftar. Daftar yang belum pernah
 * disimpan memakai isi potret terkonfirmasi agar bawaan daftar
 * tidak terhapus hanya karena belum pernah diubah Admin.
 */
export function readCurrentPengaturanSnapshot(): PengaturanSnapshot {
  const store = readJson<PengaturanStoreSource>(
    STORE_STORAGE_KEY,
    {} as PengaturanStoreSource
  );
  const synced = loadSyncedEntries() ?? [];
  const syncedSnapshot = snapshotFromPengaturanEntries(synced);
  const signatoryOptions = readJson<ExportSignatoryOption[] | null>(
    SIGNATORY_OPTIONS_KEY,
    null
  );
  const recipients = readJson<ExportRecipient[] | null>(RECIPIENTS_KEY, null);
  return extractPengaturanSnapshot(store, {
    signatoryOptions: Array.isArray(signatoryOptions)
      ? signatoryOptions
      : syncedSnapshot.signatoryOptions,
    recipients: Array.isArray(recipients)
      ? recipients
      : syncedSnapshot.recipients,
  });
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushInFlight: Promise<void> | null = null;

/**
 * Dipanggil saveExportSignatoryOptions / saveExportRecipients
 * sesudah menulis localStorage. Bila saklar pengaturan =
 * Sheets, selisih terhadap potret terkonfirmasi didorong
 * (dijeda singkat). Kegagalan dicatat di
 * PENGATURAN_SYNC_ERROR_KEY dan dicoba lagi pada simpan atau
 * bootstrap berikutnya — tidak ada keberhasilan palsu dan data
 * lokal tidak dihapus.
 */
export function queuePengaturanSync(actorName = 'Admin HSE'): void {
  if (typeof window === 'undefined') return;
  if (!isSheetsSource('pengaturan')) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void flushPengaturanSync(actorName).catch(() => undefined);
  }, 800);
}

export async function flushPengaturanSync(
  actorName = 'Admin HSE',
  snapshot?: PengaturanSnapshot
): Promise<void> {
  if (!isSheetsSource('pengaturan')) return;
  if (pushInFlight) return pushInFlight;
  pushInFlight = (async () => {
    for (;;) {
      const before = loadSyncedEntries() ?? [];
      const after = entriesFromPengaturanSnapshot(
        snapshot ?? readCurrentPengaturanSnapshot()
      );
      const { changed, deleted } = diffPengaturanEntries(before, after);
      if (changed.length === 0 && deleted.length === 0) {
        if (loadSyncedEntries() === null) saveSyncedPengaturanEntries(after);
        return;
      }
      await pushPengaturanEntries(changed, actorName);
      await deletePengaturanEntries(deleted);
      markMigratedToSheets();
      saveSyncedPengaturanEntries(after);
      if (snapshot) return;
    }
  })();
  try {
    await pushInFlight;
  } catch (err) {
    try {
      window.localStorage.setItem(
        PENGATURAN_SYNC_ERROR_KEY,
        err instanceof Error
          ? err.message
          : 'Dorongan pengaturan ke Sheets gagal.'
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

export interface PengaturanMigrationResult {
  kind: PengaturanKind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export async function migrateLocalPengaturanToSheets(
  localSnapshot: PengaturanSnapshot,
  actorName: string
): Promise<PengaturanMigrationResult[]> {
  const localEntries = entriesFromPengaturanSnapshot(localSnapshot);
  const rowsBefore = await listAllRows();
  const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
  const missing = localEntries.filter((entry) => !sheetIds.has(entry.rowId));
  if (missing.length > 0) {
    await pushPengaturanEntries(missing, actorName);
  }
  const rowsAfter = await listAllRows();
  markMigratedToSheets();
  saveSyncedPengaturanEntries(localEntries);

  return KNOWN_KINDS.map((kind) => {
    const kindLocal = localEntries.filter((entry) => entry.kind === kind);
    const kindMissing = missing.filter((entry) => entry.kind === kind);
    return {
      kind,
      label: PENGATURAN_KIND_LABELS[kind],
      localCount: kindLocal.length,
      uploadedCount: kindMissing.length,
      skippedCount: kindLocal.length - kindMissing.length,
      sheetCountAfter: rowsAfter.filter((row) => row.jenis === kind).length,
    };
  });
}
