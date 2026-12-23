/**
 * Sinkronisasi Ronde Fasilitas ke Google Sheets + Drive lewat
 * pintu server `/api/sheets-data` — modul kelima program
 * migrasi database (keputusan pengguna 2026-12-21, dipercepat
 * 2026-12-22), mengikuti pola logbook, insiden, ceklis, tenant.
 *
 * Cakupan modul ronde:
 * - Ronde tersimpan (tab `ronde`, jenis "ronde"): record HSE
 *   bermuatan facilityTourData, pulih persis — temuan + foto +
 *   caption, ceklis hasil susunan otomatis, notulen, daftar
 *   hadir, dan nama + tanda tangan digital Pembuat Ceklis.
 *   Edit Ronde memperbarui record yang sama dengan kode tetap,
 *   jadi baris Sheets-nya pun diperbarui berdasarkan id sama.
 * - Stempel verifikasi Unit Head HSE milik ronde (tab `ronde`,
 *   jenis "verifikasi-unit-head").
 * - Temuan ronde (tab `ronde_temuan`): satu baris terbaca per
 *   temuan, diturunkan dari ronde induknya (findings; ronde lama
 *   tanpa findings diturunkan dari butir ceklis berjawaban
 *   "Tidak"). Ronde diedit, baris temuannya diperbarui; temuan
 *   dihapus atau ronde dihapus, baris temuannya ikut hilang.
 *   Data lengkap ronde tetap di `data_json` tab ronde sebagai
 *   sumber kebenaran, sehingga format ekspor persis contoh
 *   Agustus 2026 tidak berubah.
 *
 * Spreadsheet adalah sumber kebenaran saat saklar ronde =
 * Sheets; salinan browser menjadi cache tampilan/ekspor.
 * Setiap mutasi ronde didorong ke Sheets dan hanya dinyatakan
 * berhasil sesudah Sheets menerimanya; kegagalan mengembalikan
 * cache (lihat pembungkus di localHseApi.ts). Draf ronde dan
 * draf edit per perangkat tetap lokal dan tidak disentuh.
 *
 * Foto temuan/dokumentasi dan tanda tangan Pembuat Ceklis
 * data URL tidak ikut `data_json`: diunggah utuh ke Drive
 * folder `ronde` (foto sudah dikompresi saat diunggah ke
 * aplikasi; tanda tangan tidak dikompresi lossy) dan barisnya
 * menyimpan peta jalur field → id berkas Drive di
 * `lampiran_drive_json`; di perangkat lain lampiran diunduh
 * kembali ke jalur field asalnya. Peta id Drive yang dikenal
 * perangkat ini dicatat beserta sidik isinya supaya simpan
 * ulang tidak mengunggah ulang foto yang tidak berubah.
 *
 * Peralihan pertama per perangkat, per tab: tab Sheets kosong
 * sedangkan data lokal ada → data lokal diunggah sebagai
 * migrasi awal. Tab berisi dan perangkat ini punya data ronde
 * lokal yang tidak ada di Sheets → dicadangkan sekali ke
 * localStorage `mhkn_hse_ronde_backup_sebelum_sheets_v1`
 * sebelum cache diganti isi Sheets.
 */

import type {
  BootstrapPayload,
  DataVerificationEntry,
  HseRecord,
} from '../types/hse';

export type RondeKind = 'ronde' | 'temuan' | 'verifikasi-unit-head';

export const RONDE_KIND_LABELS: Record<RondeKind, string> = {
  ronde: 'Ronde Fasilitas',
  temuan: 'Temuan Ronde',
  'verifikasi-unit-head': 'Verifikasi Unit Head HSE Ronde',
};

export const RONDE_KIND_TABS: Record<RondeKind, string> = {
  ronde: 'ronde',
  temuan: 'ronde_temuan',
  'verifikasi-unit-head': 'ronde',
};

export const RONDE_TABS = ['ronde', 'ronde_temuan'] as const;

export const RONDE_BACKUP_STORAGE_KEY =
  'mhkn_hse_ronde_backup_sebelum_sheets_v1';

export const RONDE_SHEETS_MIGRATED_KEY =
  'mhkn_hse_ronde_sheets_migrated_v1';

export const RONDE_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_ronde_lampiran_drive_v1';

function hasMigratedToSheets(tab: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${RONDE_SHEETS_MIGRATED_KEY}_${tab}`)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(tab: string): void {
  try {
    window.localStorage.setItem(
      `${RONDE_SHEETS_MIGRATED_KEY}_${tab}`,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Potret data ronde ⇄ entri baris Sheets                             */
/* ------------------------------------------------------------------ */

export interface RondeSnapshot {
  /** Record ronde tersimpan (bermuatan facilityTourData). */
  records: HseRecord[];
  /** Hanya stempel verifikasi milik ronde. */
  dataVerifications: Record<string, DataVerificationEntry>;
}

export interface RondeEntry {
  rowId: string;
  tab: string;
  kind: RondeKind;
  data: unknown;
}

/** Record ronde fasilitas: bermuatan facilityTourData. */
export function isRondeRecord(rec: HseRecord): boolean {
  return rec.facilityTourData != null || rec.rondeMhgData != null;
}

function isRondeDataVerification(
  entry: DataVerificationEntry,
  rondeRecordIds: Set<string>
): boolean {
  return entry.dataKind === 'record' && rondeRecordIds.has(entry.dataId);
}

export function extractRondeSnapshot(
  source: BootstrapPayload
): RondeSnapshot {
  const records = (source.records ?? []).filter(isRondeRecord);
  const ids = new Set(records.map((rec) => rec.id));
  const dataVerifications: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(source.dataVerifications ?? {})) {
    if (entry && isRondeDataVerification(entry, ids)) {
      dataVerifications[key] = entry;
    }
  }
  return {
    records,
    dataVerifications,
  };
}

/** Temuan ronde: findings terstruktur; ronde lama dari butir "Tidak". */
function findingRows(rec: HseRecord) {
  if (rec.rondeMhgData) {
    const mhg = rec.rondeMhgData;
    return Object.entries(mhg.scores ?? {})
      .filter(([, score]) => score === '0')
      .map(([idx]) => ({
        temuanId: `mhg-${idx}`,
        caption: mhg.findings?.[idx] ?? '',
        lokasi: mhg.sectionLabel ?? '',
        butirCeklis: `Item ${Number(idx) + 1}`,
        tindakLanjut: '',
        pic: '',
        statusTemuan: '',
        lantaiArea: `Ronde Fasilitas MHG — ${mhg.sectionLabel ?? ''}`,
        tanggal: mhg.tanggalPelaksanaan || rec.date || '',
      }));
  }
  const tour = rec.facilityTourData;
  const lantaiArea =
    tour?.gambaranUmum?.namaSatkerRuangan || rec.location || '';
  const tanggal =
    tour?.gambaranUmum?.tanggalInspeksi || rec.date || '';
  if (tour?.findings && tour.findings.length > 0) {
    return tour.findings.map((finding) => ({
      temuanId: finding.id,
      caption: finding.caption ?? '',
      lokasi: finding.location ?? '',
      butirCeklis: finding.checklistItemId ?? '',
      tindakLanjut: finding.tindakLanjut ?? '',
      pic: finding.pic ?? '',
      statusTemuan: finding.status ?? '',
      lantaiArea,
      tanggal,
    }));
  }
  return (tour?.items ?? [])
    .filter((item) => item.answer === 'Tidak')
    .map((item) => ({
      temuanId: item.id,
      caption: item.keterangan ?? '',
      lokasi: item.lokasiArea ?? '',
      butirCeklis: item.id,
      tindakLanjut: '',
      pic: '',
      statusTemuan: '',
      lantaiArea,
      tanggal,
    }));
}

export function entriesFromRondeSnapshot(
  snapshot: RondeSnapshot
): RondeEntry[] {
  const entries: RondeEntry[] = [];
  for (const rec of snapshot.records) {
    entries.push({ rowId: rec.id, tab: 'ronde', kind: 'ronde', data: rec });
    for (const finding of findingRows(rec)) {
      entries.push({
        rowId: `${rec.id}:${finding.temuanId}`,
        tab: 'ronde_temuan',
        kind: 'temuan',
        data: {
          rondeId: rec.id,
          kode: rec.code,
          ...finding,
        },
      });
    }
  }
  for (const entry of Object.values(snapshot.dataVerifications)) {
    entries.push({
      rowId: `verifikasi-unit-head:record:${entry.dataId}`,
      tab: 'ronde',
      kind: 'verifikasi-unit-head',
      data: entry,
    });
  }
  return entries;
}

export function snapshotFromRondeEntries(
  entries: RondeEntry[]
): RondeSnapshot {
  const snapshot: RondeSnapshot = {
    records: [],
    dataVerifications: {},
  };
  for (const entry of entries) {
    if (entry.kind === 'ronde') {
      snapshot.records.push(entry.data as HseRecord);
    } else if (entry.kind === 'verifikasi-unit-head') {
      const data = entry.data as DataVerificationEntry;
      if (data.dataKind && data.dataId) {
        snapshot.dataVerifications[`${data.dataKind}:${data.dataId}`] = data;
      }
    }
    // Baris temuan turunan ronde induknya; tidak membangun potret.
  }
  snapshot.records.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return snapshot;
}

/** Gabungkan record ronde hasil tarikan; record modul lain utuh. */
export function mergeRondeRecords(
  localRecords: HseRecord[],
  pulledRondeRecords: HseRecord[]
): HseRecord[] {
  const others = localRecords.filter((rec) => !isRondeRecord(rec));
  return [...pulledRondeRecords, ...others];
}

/** Gabungkan stempel verifikasi; stempel modul lain utuh. */
export function mergeRondeDataVerifications(
  local: Record<string, DataVerificationEntry>,
  pulled: Record<string, DataVerificationEntry>,
  localRondeIds: Set<string>,
  pulledRondeIds: Set<string>
): Record<string, DataVerificationEntry> {
  const ids = new Set([...localRondeIds, ...pulledRondeIds]);
  const merged: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(local)) {
    if (entry && !isRondeDataVerification(entry, ids)) {
      merged[key] = entry;
    }
  }
  return { ...merged, ...pulled };
}

export function diffRondeEntries(
  before: RondeEntry[],
  after: RondeEntry[]
): { changed: RondeEntry[]; deleted: RondeEntry[] } {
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
          body: JSON.stringify({ module: 'ronde', ...init.body }),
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
    query: `action=list&module=ronde&tab=${encodeURIComponent(tab)}`,
  });
  return rows ?? [];
}

/* ------------------------------------------------------------------ */
/* Lampiran data URL ⇄ Drive                                           */
/* ------------------------------------------------------------------ */

const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;

/** Peta jalur field (mis. "inspections.Des.signatureDataUrl") → data URL / id Drive. */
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

/** Sidik isi gambar untuk mengenali lampiran yang tidak berubah. */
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
    const raw = window.localStorage.getItem(RONDE_LAMPIRAN_CACHE_KEY);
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
      RONDE_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: RondeEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Lampiran ronde tidak dikenali untuk diunggah ke Drive.');
  }
  const mimeType = match[1];
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('pdf')
      ? 'pdf'
      : 'jpg';
  const safeId = entry.rowId.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const safePath = path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const result = await callSheetsData<{ fileId: string }>({
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `ronde-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas lampiran ronde.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=ronde&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas lampiran ronde tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: RondeEntry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'temuan') {
    return {
      ronde_id: text(data.rondeId),
      kode: text(data.kode),
      lantai_area: text(data.lantaiArea),
      tanggal: text(data.tanggal),
      temuan_id: text(data.temuanId),
      caption: text(data.caption),
      lokasi: text(data.lokasi),
      butir_ceklis: text(data.butirCeklis),
      tindak_lanjut: text(data.tindakLanjut),
      pic: text(data.pic),
      status_temuan: text(data.statusTemuan),
    };
  }
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      jenis: entry.kind,
      kode: '',
      judul: '',
      lantai_area: text(data.dataKind),
      tanggal: text(data.verifiedAt).slice(0, 10),
      pelaksana: text(data.verifiedBy),
      pembuat_ceklis: '',
      jumlah_temuan: '',
      jumlah_foto: '',
    };
  }
  const tour = (data.facilityTourData ?? {}) as Record<string, unknown>;
  const umum = (tour.gambaranUmum ?? {}) as Record<string, unknown>;
  const findings = Array.isArray(tour.findings) ? tour.findings : [];
  const items = Array.isArray(tour.items) ? tour.items : [];
  const photos = Array.isArray(tour.documentationPhotos)
    ? tour.documentationPhotos
    : [];
  const jumlahTemuan =
    findings.length > 0
      ? findings.length
      : items.filter(
          (raw) => (raw as Record<string, unknown>)?.answer === 'Tidak'
        ).length;
  return {
    jenis: entry.kind,
    kode: text(data.code),
    judul: text(data.title),
    lantai_area: text(umum.namaSatkerRuangan || data.location),
    tanggal: text(umum.tanggalInspeksi || data.date),
    pelaksana: text(umum.pelaksanaInspeksi || data.pic),
    pembuat_ceklis: text(tour.pembuatCeklis),
    jumlah_temuan: String(jumlahTemuan),
    jumlah_foto: String(photos.length),
  };
}

function entryTimestamps(
  entry: RondeEntry,
  now: string
): { dibuatPada: string; diubahPada: string } {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      dibuatPada: text(data.verifiedAt) || now,
      diubahPada: text(data.verifiedAt) || now,
    };
  }
  if (entry.kind === 'temuan') {
    return { dibuatPada: now, diubahPada: now };
  }
  return {
    dibuatPada: text(data.createdAt) || now,
    diubahPada: text(data.createdAt) || now,
  };
}

export function rondeEntryToRow(
  entry: RondeEntry,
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

const KNOWN_KINDS = Object.keys(RONDE_KIND_TABS) as RondeKind[];

export function rondeRowToEntry(
  tab: string,
  row: SheetRow
): { entry: RondeEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  const kind =
    tab === 'ronde_temuan'
      ? ('temuan' as RondeKind)
      : KNOWN_KINDS.find(
          (candidate) =>
            candidate === row.jenis && RONDE_KIND_TABS[candidate] === tab
        );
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
      entry: { rowId: row.id, tab, kind, data: parsed },
      lampiranDrive,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

/**
 * Dorong entri ronde yang berubah ke Sheets. Lampiran yang
 * baru atau berubah diunggah ke Drive folder ronde lebih
 * dulu; lampiran yang tidak berubah memakai id Drive yang
 * sudah dikenal perangkat ini.
 */
export async function pushRondeEntries(
  entries: RondeEntry[],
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
    rows.push(rondeEntryToRow(entry, lampiranDrive, actorName));
    rowsByTab.set(entry.tab, rows);
  }
  saveLampiranCache(cache);
  for (const [tab, rows] of rowsByTab.entries()) {
    for (let i = 0; i < rows.length; i += 200) {
      await callSheetsData({
        method: 'POST',
        body: { action: 'upsert', tab, rows: rows.slice(i, i + 200) },
      });
    }
  }
}

export async function deleteRondeEntries(
  entries: RondeEntry[]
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

function backupLocalRondeOnce(snapshot: RondeSnapshot): void {
  try {
    if (window.localStorage.getItem(RONDE_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      RONDE_BACKUP_STORAGE_KEY,
      JSON.stringify(buildRondeBackup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan,
    // data Sheets tidak terpengaruh.
  }
}

/**
 * Tarik seluruh data ronde dari Sheets.
 * - Tab kosong + data lokal ada → data lokal tab itu diunggah
 *   sebagai migrasi awal, lalu dipakai sebagai hasil.
 * - Tab berisi → isi Sheets yang dipakai; lampiran diambil
 *   dari cache lokal bila datanya sama persis atau sidik
 *   gambarnya dikenal, selain itu diunduh dari Drive (dibatasi
 *   per tarikan; sisanya menyusul pada tarikan berikutnya).
 *   Data lokal yang tidak ada di Sheets dicadangkan sekali
 *   sebelum cache diganti.
 */
export async function pullRonde(
  localSnapshot: RondeSnapshot,
  actorName: string
): Promise<RondeSnapshot> {
  const localEntries = entriesFromRondeSnapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: RondeEntry[] = [];
  const downloads: Array<{ entry: RondeEntry; path: string; fileId: string }> =
    [];
  let hasLocalOnly = false;

  for (const tab of RONDE_TABS) {
    const rows = await listTabRows(tab);
    const sheetItems = rows
      .map((row) => rondeRowToEntry(tab, row))
      .filter(
        (item): item is { entry: RondeEntry; lampiranDrive: AttachmentMap } =>
          Boolean(item)
      );
    const localTabEntries = localEntries.filter((entry) => entry.tab === tab);

    if (sheetItems.length === 0) {
      if (localTabEntries.length === 0 || hasMigratedToSheets(tab)) {
        markMigratedToSheets(tab);
        continue;
      }
      await pushRondeEntries(localTabEntries, actorName);
      markMigratedToSheets(tab);
      resultEntries.push(...localTabEntries);
      continue;
    }
    markMigratedToSheets(tab);

    const sheetKeys = new Set(
      sheetItems.map((item) => `${tab}:${item.entry.rowId}`)
    );
    if (
      localTabEntries.some(
        (entry) => !sheetKeys.has(`${tab}:${entry.rowId}`)
      )
    ) {
      hasLocalOnly = true;
    }

    for (const item of sheetItems) {
      const entry: RondeEntry = {
        ...item.entry,
        data: JSON.parse(JSON.stringify(item.entry.data)) as unknown,
      };
      const local = localByKey.get(`${tab}:${entry.rowId}`);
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
  }

  if (hasLocalOnly) {
    backupLocalRondeOnce(localSnapshot);
  }

  // Unduh lampiran yang belum ada di cache, dibatasi agar
  // daftar panjang tidak membanjiri pintu server. Lampiran
  // yang belum terunduh menyusul pada tarikan berikutnya
  // karena yang sudah terunduh terbaca dari cache lokal.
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
        // Lampiran gagal diunduh: data tetap tampil tanpa
        // lampirannya; nama berkasnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);
  return snapshotFromRondeEntries(resultEntries);
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface RondeMigrationResult {
  kind: RondeKind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildRondeBackup(
  snapshot: RondeSnapshot
): Record<string, unknown> {
  const entries = entriesFromRondeSnapshot(snapshot);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data ronde lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    records: snapshot.records,
    dataVerifications: snapshot.dataVerifications,
  };
}

/**
 * Pemindahan data lama ronde ke spreadsheet — pola tetap
 * program migrasi (keputusan pengguna 2026-12-22: "Data lama
 * ikut dipindahkan, cadangkan dulu dan cocokkan jumlahnya"):
 * baris lokal yang id-nya belum ada di spreadsheet diunggah
 * lewat pintu server, yang sudah ada dilewati, jumlah
 * dicocokkan per jenis data ronde dan dilaporkan. Saklar ronde
 * diganti ke Sheets hanya sesudah pemindahan ini berhasil dan
 * jumlahnya cocok.
 */
export async function migrateLocalRondeToSheets(
  localSnapshot: RondeSnapshot,
  actorName: string
): Promise<RondeMigrationResult[]> {
  const localEntries = entriesFromRondeSnapshot(localSnapshot);
  const results: RondeMigrationResult[] = [];

  for (const tab of RONDE_TABS) {
    const tabEntries = localEntries.filter((entry) => entry.tab === tab);
    const rowsBefore = await listTabRows(tab);
    const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
    const missing = tabEntries.filter((entry) => !sheetIds.has(entry.rowId));
    if (missing.length > 0) {
      await pushRondeEntries(missing, actorName);
    }
    const rowsAfter = await listTabRows(tab);
    markMigratedToSheets(tab);

    const kindsInTab = KNOWN_KINDS.filter(
      (kind) => RONDE_KIND_TABS[kind] === tab
    );
    for (const kind of kindsInTab) {
      const kindLocal = tabEntries.filter((entry) => entry.kind === kind);
      const kindMissing = missing.filter((entry) => entry.kind === kind);
      results.push({
        kind,
        label: RONDE_KIND_LABELS[kind],
        localCount: kindLocal.length,
        uploadedCount: kindMissing.length,
        skippedCount: kindLocal.length - kindMissing.length,
        sheetCountAfter:
          kind === 'temuan'
            ? rowsAfter.length
            : rowsAfter.filter((row) => row.jenis === kind).length,
      });
    }
  }
  return results;
}
