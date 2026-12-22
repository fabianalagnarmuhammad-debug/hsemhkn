/**
 * Sinkronisasi Inspeksi Tenant ke Google Sheets + Drive lewat
 * pintu server `/api/sheets-data` — modul keempat program
 * migrasi database (keputusan pengguna 2026-12-21, dipercepat
 * 2026-12-22), mengikuti pola logbook, insiden, dan ceklis.
 *
 * Cakupan modul tenant:
 * - Hasil inspeksi tenant (tab `tenant_hasil`, jenis "hasil"):
 *   record HSE bermuatan tenantAuditData, lengkap dengan
 *   jawaban S/TS/NA Week 1–4, temuan, rencana tindak lanjut,
 *   paraf supervisi mingguan (PJ tenant, FMS, GA, K3L), dan
 *   lampiran. Edit Hasil Inspeksi Tenant memperbarui record
 *   yang sama dengan kode tetap, jadi baris Sheets-nya pun
 *   diperbarui berdasarkan id yang sama.
 * - Profil tenant (tab `tenant_hasil`, jenis "profil") dan
 *   stempel verifikasi Unit Head HSE hasil inspeksi tenant
 *   (jenis "verifikasi-unit-head"), supaya daftar tenant dan
 *   stempelnya sama di perangkat mana pun.
 * - Temuan tenant (tab `tenant_temuan`): satu baris terbaca
 *   per butir audit yang bertanda TS atau ber-isi temuan,
 *   diturunkan dari hasil inspeksinya. Baris temuan mengikuti
 *   hasil induknya: hasil diedit, baris temuannya diperbarui;
 *   temuan dikosongkan atau hasil dihapus, baris temuannya
 *   ikut hilang. Data lengkap hasil tetap di `data_json`
 *   tab tenant_hasil sebagai sumber kebenaran.
 *
 * Spreadsheet adalah sumber kebenaran saat saklar tenant =
 * Sheets; salinan browser menjadi cache tampilan/ekspor.
 * Setiap mutasi tenant didorong ke Sheets dan hanya
 * dinyatakan berhasil sesudah Sheets menerimanya; kegagalan
 * mengembalikan cache (lihat pembungkus di localHseApi.ts).
 * Draf otomatis audit tenant tetap lokal per perangkat dan
 * tidak disentuh sinkronisasi ini.
 *
 * Foto dokumentasi temuan dan lampiran data URL lain tidak
 * ikut `data_json`: diunggah utuh ke Drive folder `tenant`
 * (foto sudah dikompresi saat diunggah ke aplikasi) dan
 * barisnya menyimpan peta jalur field → id berkas Drive di
 * `lampiran_drive_json`; di perangkat lain lampiran diunduh
 * kembali ke jalur field asalnya. Peta id Drive yang dikenal
 * perangkat ini dicatat beserta sidik isinya supaya simpan
 * ulang tidak mengunggah ulang foto yang tidak berubah.
 *
 * Peralihan pertama per perangkat, per tab: tab Sheets kosong
 * sedangkan data lokal ada → data lokal diunggah sebagai
 * migrasi awal. Tab berisi dan perangkat ini punya data
 * tenant lokal yang tidak ada di Sheets → dicadangkan sekali
 * ke localStorage `mhkn_hse_tenant_backup_sebelum_sheets_v1`
 * sebelum cache diganti isi Sheets.
 */

import type {
  BootstrapPayload,
  DataVerificationEntry,
  HseRecord,
  TenantProfile,
} from '../types/hse';

export type TenantKind =
  | 'hasil'
  | 'profil'
  | 'temuan'
  | 'verifikasi-unit-head';

export const TENANT_KIND_LABELS: Record<TenantKind, string> = {
  hasil: 'Hasil Inspeksi Tenant',
  profil: 'Profil Tenant',
  temuan: 'Temuan Tenant',
  'verifikasi-unit-head': 'Verifikasi Unit Head HSE Tenant',
};

export const TENANT_KIND_TABS: Record<TenantKind, string> = {
  hasil: 'tenant_hasil',
  profil: 'tenant_hasil',
  temuan: 'tenant_temuan',
  'verifikasi-unit-head': 'tenant_hasil',
};

export const TENANT_TABS = ['tenant_hasil', 'tenant_temuan'] as const;

export const TENANT_BACKUP_STORAGE_KEY =
  'mhkn_hse_tenant_backup_sebelum_sheets_v1';

export const TENANT_SHEETS_MIGRATED_KEY =
  'mhkn_hse_tenant_sheets_migrated_v1';

export const TENANT_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_tenant_lampiran_drive_v1';

function hasMigratedToSheets(tab: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${TENANT_SHEETS_MIGRATED_KEY}_${tab}`)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(tab: string): void {
  try {
    window.localStorage.setItem(
      `${TENANT_SHEETS_MIGRATED_KEY}_${tab}`,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Potret data tenant ⇄ entri baris Sheets                             */
/* ------------------------------------------------------------------ */

export interface TenantSnapshot {
  /** Record hasil inspeksi tenant (bermuatan tenantAuditData). */
  records: HseRecord[];
  tenants: TenantProfile[];
  /** Hanya stempel verifikasi milik hasil inspeksi tenant. */
  dataVerifications: Record<string, DataVerificationEntry>;
}

export interface TenantEntry {
  rowId: string;
  tab: string;
  kind: TenantKind;
  data: unknown;
}

/** Record hasil inspeksi tenant: bermuatan tenantAuditData. */
export function isTenantRecord(rec: HseRecord): boolean {
  return rec.tenantAuditData != null;
}

function isTenantDataVerification(
  entry: DataVerificationEntry,
  tenantRecordIds: Set<string>
): boolean {
  return entry.dataKind === 'record' && tenantRecordIds.has(entry.dataId);
}

export function extractTenantSnapshot(
  source: BootstrapPayload
): TenantSnapshot {
  const records = (source.records ?? []).filter(isTenantRecord);
  const ids = new Set(records.map((rec) => rec.id));
  const dataVerifications: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(source.dataVerifications ?? {})) {
    if (entry && isTenantDataVerification(entry, ids)) {
      dataVerifications[key] = entry;
    }
  }
  return {
    records,
    tenants: source.tenants ?? [],
    dataVerifications,
  };
}

/** Butir audit yang layak jadi baris temuan: bertanda TS atau ber-isi temuan. */
function findingItems(rec: HseRecord) {
  const items = rec.tenantAuditData?.items ?? [];
  return items.filter(
    (item) =>
      item.w1 === 'TS' ||
      item.w2 === 'TS' ||
      item.w3 === 'TS' ||
      item.w4 === 'TS' ||
      Boolean(item.temuan?.trim())
  );
}

export function entriesFromTenantSnapshot(
  snapshot: TenantSnapshot
): TenantEntry[] {
  const entries: TenantEntry[] = [];
  for (const rec of snapshot.records) {
    entries.push({ rowId: rec.id, tab: 'tenant_hasil', kind: 'hasil', data: rec });
    for (const item of findingItems(rec)) {
      entries.push({
        rowId: `${rec.id}:${item.id}`,
        tab: 'tenant_temuan',
        kind: 'temuan',
        data: {
          hasilId: rec.id,
          kode: rec.code,
          namaTenant: rec.tenantAuditData?.namaTenant ?? rec.title,
          periode: rec.tenantAuditData?.periodeAudit ?? '',
          item: { ...item, dokumentasiTemuan: undefined },
        },
      });
    }
  }
  for (const tenant of snapshot.tenants) {
    entries.push({
      rowId: `profil:${tenant.id}`,
      tab: 'tenant_hasil',
      kind: 'profil',
      data: tenant,
    });
  }
  for (const entry of Object.values(snapshot.dataVerifications)) {
    entries.push({
      rowId: `verifikasi-unit-head:record:${entry.dataId}`,
      tab: 'tenant_hasil',
      kind: 'verifikasi-unit-head',
      data: entry,
    });
  }
  return entries;
}

export function snapshotFromTenantEntries(
  entries: TenantEntry[]
): TenantSnapshot {
  const snapshot: TenantSnapshot = {
    records: [],
    tenants: [],
    dataVerifications: {},
  };
  for (const entry of entries) {
    if (entry.kind === 'hasil') {
      snapshot.records.push(entry.data as HseRecord);
    } else if (entry.kind === 'profil') {
      snapshot.tenants.push(entry.data as TenantProfile);
    } else if (entry.kind === 'verifikasi-unit-head') {
      const data = entry.data as DataVerificationEntry;
      if (data.dataKind && data.dataId) {
        snapshot.dataVerifications[`${data.dataKind}:${data.dataId}`] = data;
      }
    }
    // Baris temuan turunan hasil induknya; tidak membangun potret.
  }
  snapshot.records.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return snapshot;
}

/** Gabungkan record tenant hasil tarikan; record modul lain utuh. */
export function mergeTenantRecords(
  localRecords: HseRecord[],
  pulledTenantRecords: HseRecord[]
): HseRecord[] {
  const others = localRecords.filter((rec) => !isTenantRecord(rec));
  return [...pulledTenantRecords, ...others];
}

/** Gabungkan stempel verifikasi; stempel modul lain utuh. */
export function mergeTenantDataVerifications(
  local: Record<string, DataVerificationEntry>,
  pulled: Record<string, DataVerificationEntry>,
  localTenantIds: Set<string>,
  pulledTenantIds: Set<string>
): Record<string, DataVerificationEntry> {
  const ids = new Set([...localTenantIds, ...pulledTenantIds]);
  const merged: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(local)) {
    if (entry && !isTenantDataVerification(entry, ids)) {
      merged[key] = entry;
    }
  }
  return { ...merged, ...pulled };
}

export function diffTenantEntries(
  before: TenantEntry[],
  after: TenantEntry[]
): { changed: TenantEntry[]; deleted: TenantEntry[] } {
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
          body: JSON.stringify({ module: 'tenant', ...init.body }),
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
    query: `action=list&module=tenant&tab=${encodeURIComponent(tab)}`,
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
    const raw = window.localStorage.getItem(TENANT_LAMPIRAN_CACHE_KEY);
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
      TENANT_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: TenantEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Lampiran tenant tidak dikenali untuk diunggah ke Drive.');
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
        name: `tenant-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas lampiran tenant.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=tenant&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas lampiran tenant tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: TenantEntry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'temuan') {
    const item = (data.item ?? {}) as Record<string, unknown>;
    return {
      hasil_id: text(data.hasilId),
      kode: text(data.kode),
      nama_tenant: text(data.namaTenant),
      periode: text(data.periode),
      item_id: text(item.id),
      bagian: text(item.section),
      w1: text(item.w1),
      w2: text(item.w2),
      w3: text(item.w3),
      w4: text(item.w4),
      temuan: text(item.temuan),
      rencana_tindak_lanjut: text(item.rencanaTindakLanjut),
    };
  }
  if (entry.kind === 'profil') {
    return {
      jenis: entry.kind,
      kode: '',
      nama_tenant: text(data.name),
      periode: '',
      lokasi: text(data.location),
      pic: text(data.picName),
      tanggal: '',
      jumlah_temuan: '',
    };
  }
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      jenis: entry.kind,
      kode: '',
      nama_tenant: '',
      periode: '',
      lokasi: text(data.dataKind),
      pic: text(data.verifiedBy),
      tanggal: text(data.verifiedAt).slice(0, 10),
      jumlah_temuan: '',
    };
  }
  const audit = (data.tenantAuditData ?? {}) as Record<string, unknown>;
  const items = Array.isArray(audit.items) ? audit.items : [];
  const findings = items.filter((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return (
      item.w1 === 'TS' ||
      item.w2 === 'TS' ||
      item.w3 === 'TS' ||
      item.w4 === 'TS' ||
      Boolean(text(item.temuan).trim())
    );
  }).length;
  return {
    jenis: entry.kind,
    kode: text(data.code),
    nama_tenant: text(audit.namaTenant || data.title),
    periode: text(audit.periodeAudit),
    lokasi: text(audit.lokasiTenant || data.location),
    pic: text(audit.namaPicTenant || data.pic),
    tanggal: text(data.date),
    jumlah_temuan: String(findings),
  };
}

function entryTimestamps(
  entry: TenantEntry,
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

export function tenantEntryToRow(
  entry: TenantEntry,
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

const KNOWN_KINDS = Object.keys(TENANT_KIND_TABS) as TenantKind[];

export function tenantRowToEntry(
  tab: string,
  row: SheetRow
): { entry: TenantEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  const kind =
    tab === 'tenant_temuan'
      ? ('temuan' as TenantKind)
      : KNOWN_KINDS.find(
          (candidate) =>
            candidate === row.jenis && TENANT_KIND_TABS[candidate] === tab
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
 * Dorong entri tenant yang berubah ke Sheets. Lampiran yang
 * baru atau berubah diunggah ke Drive folder tenant lebih
 * dulu; lampiran yang tidak berubah memakai id Drive yang
 * sudah dikenal perangkat ini.
 */
export async function pushTenantEntries(
  entries: TenantEntry[],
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
    rows.push(tenantEntryToRow(entry, lampiranDrive, actorName));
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

export async function deleteTenantEntries(
  entries: TenantEntry[]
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

function backupLocalTenantOnce(snapshot: TenantSnapshot): void {
  try {
    if (window.localStorage.getItem(TENANT_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      TENANT_BACKUP_STORAGE_KEY,
      JSON.stringify(buildTenantBackup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan,
    // data Sheets tidak terpengaruh.
  }
}

/**
 * Tarik seluruh data tenant dari Sheets.
 * - Tab kosong + data lokal ada → data lokal tab itu diunggah
 *   sebagai migrasi awal, lalu dipakai sebagai hasil.
 * - Tab berisi → isi Sheets yang dipakai; lampiran diambil
 *   dari cache lokal bila datanya sama persis atau sidik
 *   gambarnya dikenal, selain itu diunduh dari Drive (dibatasi
 *   per tarikan; sisanya menyusul pada tarikan berikutnya).
 *   Data lokal yang tidak ada di Sheets dicadangkan sekali
 *   sebelum cache diganti.
 */
export async function pullTenant(
  localSnapshot: TenantSnapshot,
  actorName: string
): Promise<TenantSnapshot> {
  const localEntries = entriesFromTenantSnapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: TenantEntry[] = [];
  const downloads: Array<{ entry: TenantEntry; path: string; fileId: string }> =
    [];
  let hasLocalOnly = false;

  for (const tab of TENANT_TABS) {
    const rows = await listTabRows(tab);
    const sheetItems = rows
      .map((row) => tenantRowToEntry(tab, row))
      .filter(
        (item): item is { entry: TenantEntry; lampiranDrive: AttachmentMap } =>
          Boolean(item)
      );
    const localTabEntries = localEntries.filter((entry) => entry.tab === tab);

    if (sheetItems.length === 0) {
      if (localTabEntries.length === 0 || hasMigratedToSheets(tab)) {
        markMigratedToSheets(tab);
        continue;
      }
      await pushTenantEntries(localTabEntries, actorName);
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
      const entry: TenantEntry = {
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
    backupLocalTenantOnce(localSnapshot);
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
  return snapshotFromTenantEntries(resultEntries);
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface TenantMigrationResult {
  kind: TenantKind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildTenantBackup(
  snapshot: TenantSnapshot
): Record<string, unknown> {
  const entries = entriesFromTenantSnapshot(snapshot);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data tenant lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    records: snapshot.records,
    tenants: snapshot.tenants,
    dataVerifications: snapshot.dataVerifications,
  };
}

/**
 * Pemindahan data lama tenant ke spreadsheet — pola tetap
 * program migrasi (keputusan pengguna 2026-12-22: "Data lama
 * ikut dipindahkan, cadangkan dulu dan cocokkan jumlahnya"):
 * baris lokal yang id-nya belum ada di spreadsheet diunggah
 * lewat pintu server, yang sudah ada dilewati, jumlah
 * dicocokkan per jenis data tenant dan dilaporkan. Saklar tenant
 * diganti ke Sheets hanya sesudah pemindahan ini berhasil dan
 * jumlahnya cocok.
 */
export async function migrateLocalTenantToSheets(
  localSnapshot: TenantSnapshot,
  actorName: string
): Promise<TenantMigrationResult[]> {
  const localEntries = entriesFromTenantSnapshot(localSnapshot);
  const results: TenantMigrationResult[] = [];

  for (const tab of TENANT_TABS) {
    const tabEntries = localEntries.filter((entry) => entry.tab === tab);
    const rowsBefore = await listTabRows(tab);
    const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
    const missing = tabEntries.filter((entry) => !sheetIds.has(entry.rowId));
    if (missing.length > 0) {
      await pushTenantEntries(missing, actorName);
    }
    const rowsAfter = await listTabRows(tab);
    markMigratedToSheets(tab);

    const kindsInTab = KNOWN_KINDS.filter(
      (kind) => TENANT_KIND_TABS[kind] === tab
    );
    for (const kind of kindsInTab) {
      const kindLocal = tabEntries.filter((entry) => entry.kind === kind);
      const kindMissing = missing.filter((entry) => entry.kind === kind);
      results.push({
        kind,
        label: TENANT_KIND_LABELS[kind],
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
