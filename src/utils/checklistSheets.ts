/**
 * Sinkronisasi Ceklis Berkala ke Google Sheets + Drive lewat
 * pintu server `/api/sheets-data` — modul ketiga program migrasi
 * database (keputusan pengguna 2026-12-21, dipercepat
 * 2026-12-22), mengikuti pola modul logbook dan insiden persis.
 *
 * Cakupan modul ceklis (tab Sheets di kurung):
 * - Unit APAR (`ceklis_apar`), unit Hydrant (`ceklis_hydrant`),
 *   hasil Pengujian Hydrant (`pengujian_hydrant`, record HSE
 *   bermodul Proteksi Kebakaran bersubkategori "Pengujian
 *   Hydrant"), unit Kotak P3K (`ceklis_p3k`), unit Kotak K3
 *   (`ceklis_k3`).
 * - Ceklis lainnya (`ceklis_lainnya`, dibedakan kolom `jenis`):
 *   unit Eye Wash, unit APAR Sumato, APAR cadangan, jejak
 *   koreksi Admin HSE ceklis bulanan terkunci, verifikasi
 *   periode ceklis, dan stempel verifikasi Unit Head HSE untuk
 *   unit-unit ceklis di atas (termasuk record Pengujian
 *   Hydrant). Jejak koreksi dan verifikasi ikut berpindah
 *   supaya kunci tanggal 1 beserta jalur koreksi beralasan
 *   tertulis berlaku sama di perangkat mana pun.
 *
 * Spreadsheet adalah sumber kebenaran saat saklar ceklis =
 * Sheets; salinan di browser perangkat ini menjadi cache
 * tampilan/ekspor. Setiap mutasi ceklis didorong ke Sheets dan
 * hanya dinyatakan berhasil sesudah Sheets menerimanya;
 * kegagalan mengembalikan cache ke keadaan sebelumnya (lihat
 * pembungkus di localHseApi.ts). Perilaku khas ceklis tidak
 * berubah: ceklis bulanan hanya dapat diisi tanggal 1,
 * sesudahnya terkunci "Tidak diisi" dengan koreksi Admin HSE
 * beralasan tertulis, entri bulanan tidak punya hapus per
 * bulan, dan unit dapat dihapus.
 *
 * Baris Sheets menyimpan kolom ringkas terbaca (jenis, nomor,
 * tahun, lantai, lokasi, pic; khusus pengujian: kode, tanggal,
 * titik hydrant, penguji, tekanan, debit, kesimpulan) plus
 * `data_json` berisi data lengkap, supaya seluruh field pulih
 * persis di perangkat mana pun — termasuk inspeksi bulanan
 * Jan–Des, item kotak, dan jabatan penandatangan.
 *
 * Foto bukti dan tanda tangan tidak ikut `data_json`: setiap
 * string data URL base64 di dalam data (foto bukti inspeksi,
 * tanda tangan pemeriksa, foto verifikasi periode, lampiran
 * pengujian hydrant) diunggah utuh ke Drive folder `ceklis` —
 * foto sudah dikompresi saat diunggah ke aplikasi, tanda
 * tangan tidak dikompresi lossy — dan barisnya menyimpan peta
 * jalur field → id berkas Drive di `lampiran_drive_json`. Saat
 * dibaca di perangkat lain, lampiran diunduh kembali lewat
 * pintu server dan dipasang ke jalur field asalnya. Peta id
 * Drive lampiran yang sudah dikenal perangkat ini dicatat di
 * localStorage beserta sidik isi gambarnya, supaya menyimpan
 * ulang satu unit tidak mengunggah ulang foto/tanda tangan
 * bulan-bulan sebelumnya yang tidak berubah.
 *
 * Peralihan pertama per perangkat, per tab: bila tab Sheets
 * masih kosong sedangkan data lokal perangkat ini ada, data
 * lokal diunggah sebagai migrasi awal (tidak ada yang
 * dihapus). Bila tab sudah berisi dan perangkat ini punya data
 * ceklis lokal yang tidak ada di Sheets, data lokal itu
 * dicadangkan sekali ke localStorage
 * `mhkn_hse_ceklis_backup_sebelum_sheets_v1` sebelum cache
 * diganti isi Sheets.
 */

import type {
  AparSpareEntry,
  AparUnit,
  BootstrapPayload,
  ChecklistVerificationEntry,
  DataVerificationEntry,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  KotakK3Unit,
  KotakP3kUnit,
  MonthlyCorrectionEntry,
  SumatoUnit,
} from '../types/hse';

export type CeklisKind =
  | 'apar'
  | 'hydrant'
  | 'pengujian-hydrant'
  | 'kotak-p3k'
  | 'kotak-k3'
  | 'eye-wash'
  | 'sumato'
  | 'apar-spare'
  | 'koreksi-admin'
  | 'verifikasi-periode'
  | 'verifikasi-unit-head';

export const CEKLIS_KIND_LABELS: Record<CeklisKind, string> = {
  apar: 'Unit APAR',
  hydrant: 'Unit Hydrant',
  'pengujian-hydrant': 'Pengujian Hydrant',
  'kotak-p3k': 'Unit Kotak P3K',
  'kotak-k3': 'Unit Kotak K3',
  'eye-wash': 'Unit Eye Wash',
  sumato: 'Unit APAR Sumato',
  'apar-spare': 'APAR Cadangan',
  'koreksi-admin': 'Jejak Koreksi Admin',
  'verifikasi-periode': 'Verifikasi Periode Ceklis',
  'verifikasi-unit-head': 'Verifikasi Unit Head HSE Ceklis',
};

export const CEKLIS_KIND_TABS: Record<CeklisKind, string> = {
  apar: 'ceklis_apar',
  hydrant: 'ceklis_hydrant',
  'pengujian-hydrant': 'pengujian_hydrant',
  'kotak-p3k': 'ceklis_p3k',
  'kotak-k3': 'ceklis_k3',
  'eye-wash': 'ceklis_lainnya',
  sumato: 'ceklis_lainnya',
  'apar-spare': 'ceklis_lainnya',
  'koreksi-admin': 'ceklis_lainnya',
  'verifikasi-periode': 'ceklis_lainnya',
  'verifikasi-unit-head': 'ceklis_lainnya',
};

export const CEKLIS_TABS = [
  'ceklis_apar',
  'ceklis_hydrant',
  'pengujian_hydrant',
  'ceklis_p3k',
  'ceklis_k3',
  'ceklis_lainnya',
] as const;

export const CEKLIS_BACKUP_STORAGE_KEY =
  'mhkn_hse_ceklis_backup_sebelum_sheets_v1';

/**
 * Penanda perangkat ini sudah pernah tersambung ke Sheets, per
 * tab. Migrasi unggah data lokal hanya berjalan sebelum
 * penanda tab itu ada, supaya unit yang sengaja dihapus semua
 * di Sheets tidak hidup lagi dari data contoh lokal.
 */
export const CEKLIS_SHEETS_MIGRATED_KEY =
  'mhkn_hse_ceklis_sheets_migrated_v1';

/** Peta id Drive lampiran yang sudah dikenal perangkat ini. */
export const CEKLIS_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_ceklis_lampiran_drive_v1';

/** Jenis stempel verifikasi Unit Head HSE milik modul ceklis. */
export const CEKLIS_DATA_VERIFICATION_KINDS = [
  'apar-unit',
  'hydrant-unit',
  'kotak-p3k-unit',
  'kotak-k3-unit',
  'eye-wash-unit',
  'sumato-unit',
] as const;

function hasMigratedToSheets(tab: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${CEKLIS_SHEETS_MIGRATED_KEY}_${tab}`)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(tab: string): void {
  try {
    window.localStorage.setItem(
      `${CEKLIS_SHEETS_MIGRATED_KEY}_${tab}`,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Potret data ceklis ⇄ entri baris Sheets                             */
/* ------------------------------------------------------------------ */

/** Seluruh data modul ceklis dalam satu potret. */
export interface CeklisSnapshot {
  aparUnits: AparUnit[];
  hydrantUnits: HydrantUnit[];
  hydrantTestRecords: HseRecord[];
  kotakP3kUnits: KotakP3kUnit[];
  kotakK3Units: KotakK3Unit[];
  eyeWashUnits: EyeWashUnit[];
  sumatoUnits: SumatoUnit[];
  aparSpareUnits: AparSpareEntry[];
  monthlyChecklistCorrections: Record<string, MonthlyCorrectionEntry[]>;
  checklistVerifications: Record<string, ChecklistVerificationEntry>;
  /** Hanya stempel milik modul ceklis (termasuk record pengujian). */
  dataVerifications: Record<string, DataVerificationEntry>;
}

/** Satu baris Sheets modul ceklis beserta data lengkapnya. */
export interface CeklisEntry {
  /** Id baris di tab Sheets (unit: id unit; lainnya: berawalan jenis). */
  rowId: string;
  tab: string;
  kind: CeklisKind;
  data: unknown;
}

/**
 * Record hasil Pengujian Hydrant: modul Proteksi Kebakaran
 * bersubkategori "Pengujian Hydrant" atau bermuatan
 * hydrantTestData (sama dengan matchesHydrantTestRecord di
 * data/hydrantTestConfig).
 */
export function isHydrantTestRecord(rec: HseRecord): boolean {
  return (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    (rec.subCategory === 'Pengujian Hydrant' || rec.hydrantTestData != null)
  );
}

function isCeklisDataVerification(
  entry: DataVerificationEntry,
  hydrantTestIds: Set<string>
): boolean {
  if (
    (CEKLIS_DATA_VERIFICATION_KINDS as readonly string[]).includes(
      entry.dataKind
    )
  ) {
    return true;
  }
  return entry.dataKind === 'record' && hydrantTestIds.has(entry.dataId);
}

/** Ambil potret ceklis dari payload bootstrap/store aplikasi. */
export function extractCeklisSnapshot(
  source: BootstrapPayload
): CeklisSnapshot {
  const hydrantTestRecords = (source.records ?? []).filter(
    isHydrantTestRecord
  );
  const hydrantTestIds = new Set(hydrantTestRecords.map((rec) => rec.id));
  const dataVerifications: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(source.dataVerifications ?? {})) {
    if (entry && isCeklisDataVerification(entry, hydrantTestIds)) {
      dataVerifications[key] = entry;
    }
  }
  return {
    aparUnits: source.aparUnits ?? [],
    hydrantUnits: source.hydrantUnits ?? [],
    hydrantTestRecords,
    kotakP3kUnits: source.kotakP3kUnits ?? [],
    kotakK3Units: source.kotakK3Units ?? [],
    eyeWashUnits: source.eyeWashUnits ?? [],
    sumatoUnits: source.sumatoUnits ?? [],
    aparSpareUnits: source.aparSpareUnits ?? [],
    monthlyChecklistCorrections: source.monthlyChecklistCorrections ?? {},
    checklistVerifications: source.checklistVerifications ?? {},
    dataVerifications,
  };
}

function unitEntry(kind: CeklisKind, data: { id: string }): CeklisEntry {
  return { rowId: data.id, tab: CEKLIS_KIND_TABS[kind], kind, data };
}

function lainnyaEntry(
  kind: CeklisKind,
  key: string,
  data: unknown
): CeklisEntry {
  return {
    rowId: `${kind}:${key}`,
    tab: CEKLIS_KIND_TABS[kind],
    kind,
    data,
  };
}

/** Potret ceklis → daftar entri baris Sheets (semua tab). */
export function entriesFromSnapshot(snapshot: CeklisSnapshot): CeklisEntry[] {
  const entries: CeklisEntry[] = [];
  for (const unit of snapshot.aparUnits) entries.push(unitEntry('apar', unit));
  for (const unit of snapshot.hydrantUnits) {
    entries.push(unitEntry('hydrant', unit));
  }
  for (const rec of snapshot.hydrantTestRecords) {
    entries.push(unitEntry('pengujian-hydrant', rec));
  }
  for (const unit of snapshot.kotakP3kUnits) {
    entries.push(unitEntry('kotak-p3k', unit));
  }
  for (const unit of snapshot.kotakK3Units) {
    entries.push(unitEntry('kotak-k3', unit));
  }
  for (const unit of snapshot.eyeWashUnits) {
    entries.push(lainnyaEntry('eye-wash', unit.id, unit));
  }
  for (const unit of snapshot.sumatoUnits) {
    entries.push(lainnyaEntry('sumato', unit.id, unit));
  }
  for (const entry of snapshot.aparSpareUnits) {
    entries.push(lainnyaEntry('apar-spare', entry.id, entry));
  }
  for (const [key, entri] of Object.entries(
    snapshot.monthlyChecklistCorrections
  )) {
    if (entri.length > 0) {
      entries.push(lainnyaEntry('koreksi-admin', key, { kunci: key, entri }));
    }
  }
  for (const [key, verifikasi] of Object.entries(
    snapshot.checklistVerifications
  )) {
    entries.push(
      lainnyaEntry('verifikasi-periode', key, { kunci: key, verifikasi })
    );
  }
  for (const entry of Object.values(snapshot.dataVerifications)) {
    entries.push(
      lainnyaEntry(
        'verifikasi-unit-head',
        `${entry.dataKind}:${entry.dataId}`,
        entry
      )
    );
  }
  return entries;
}

/** Daftar entri baris Sheets → potret ceklis. */
export function snapshotFromEntries(entries: CeklisEntry[]): CeklisSnapshot {
  const snapshot: CeklisSnapshot = {
    aparUnits: [],
    hydrantUnits: [],
    hydrantTestRecords: [],
    kotakP3kUnits: [],
    kotakK3Units: [],
    eyeWashUnits: [],
    sumatoUnits: [],
    aparSpareUnits: [],
    monthlyChecklistCorrections: {},
    checklistVerifications: {},
    dataVerifications: {},
  };
  for (const entry of entries) {
    switch (entry.kind) {
      case 'apar':
        snapshot.aparUnits.push(entry.data as AparUnit);
        break;
      case 'hydrant':
        snapshot.hydrantUnits.push(entry.data as HydrantUnit);
        break;
      case 'pengujian-hydrant':
        snapshot.hydrantTestRecords.push(entry.data as HseRecord);
        break;
      case 'kotak-p3k':
        snapshot.kotakP3kUnits.push(entry.data as KotakP3kUnit);
        break;
      case 'kotak-k3':
        snapshot.kotakK3Units.push(entry.data as KotakK3Unit);
        break;
      case 'eye-wash':
        snapshot.eyeWashUnits.push(entry.data as EyeWashUnit);
        break;
      case 'sumato':
        snapshot.sumatoUnits.push(entry.data as SumatoUnit);
        break;
      case 'apar-spare':
        snapshot.aparSpareUnits.push(entry.data as AparSpareEntry);
        break;
      case 'koreksi-admin': {
        const data = entry.data as {
          kunci: string;
          entri: MonthlyCorrectionEntry[];
        };
        if (data.kunci && Array.isArray(data.entri) && data.entri.length > 0) {
          snapshot.monthlyChecklistCorrections[data.kunci] = data.entri;
        }
        break;
      }
      case 'verifikasi-periode': {
        const data = entry.data as {
          kunci: string;
          verifikasi: ChecklistVerificationEntry;
        };
        if (data.kunci && data.verifikasi) {
          snapshot.checklistVerifications[data.kunci] = data.verifikasi;
        }
        break;
      }
      case 'verifikasi-unit-head': {
        const data = entry.data as DataVerificationEntry;
        if (data.dataKind && data.dataId) {
          snapshot.dataVerifications[`${data.dataKind}:${data.dataId}`] = data;
        }
        break;
      }
    }
  }
  // Record pengujian tampil terbaru dulu seperti daftar lokal.
  snapshot.hydrantTestRecords.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return snapshot;
}

/**
 * Gabungkan record pengujian hasil tarikan ke daftar record
 * aplikasi: record modul lain tidak disentuh.
 */
export function mergeHydrantTestRecords(
  localRecords: HseRecord[],
  pulledTestRecords: HseRecord[]
): HseRecord[] {
  const others = localRecords.filter((rec) => !isHydrantTestRecord(rec));
  return [...pulledTestRecords, ...others];
}

/**
 * Gabungkan stempel verifikasi hasil tarikan ke peta aplikasi:
 * stempel modul lain tidak disentuh, stempel ceklis mengikuti
 * Sheets (termasuk yang sudah dihapus di Sheets).
 */
export function mergeDataVerifications(
  local: Record<string, DataVerificationEntry>,
  pulled: Record<string, DataVerificationEntry>,
  localHydrantTestIds: Set<string>,
  pulledHydrantTestIds: Set<string>
): Record<string, DataVerificationEntry> {
  const hydrantTestIds = new Set([
    ...localHydrantTestIds,
    ...pulledHydrantTestIds,
  ]);
  const merged: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(local)) {
    if (entry && !isCeklisDataVerification(entry, hydrantTestIds)) {
      merged[key] = entry;
    }
  }
  return { ...merged, ...pulled };
}

/** Selisih entri sebelum/sesudah mutasi untuk didorong ke Sheets. */
export function diffCeklisEntries(
  before: CeklisEntry[],
  after: CeklisEntry[]
): { changed: CeklisEntry[]; deleted: CeklisEntry[] } {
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
          body: JSON.stringify({ module: 'ceklis', ...init.body }),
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
    query: `action=list&module=ceklis&tab=${encodeURIComponent(tab)}`,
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
    const raw = window.localStorage.getItem(CEKLIS_LAMPIRAN_CACHE_KEY);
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
      CEKLIS_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

async function uploadAttachment(
  entry: CeklisEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Lampiran ceklis tidak dikenali untuk diunggah ke Drive.');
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
        name: `ceklis-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error('Drive tidak mengembalikan id berkas lampiran ceklis.');
  }
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=ceklis&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) {
    throw new Error('Berkas lampiran ceklis tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: CeklisEntry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'pengujian-hydrant') {
    const test = (data.hydrantTestData ?? {}) as Record<string, unknown>;
    return {
      jenis: entry.kind,
      kode: text(data.code),
      tanggal: text(data.date),
      titik_hydrant: text(test.hydrantPoint || data.location),
      penguji: text(test.testerName || data.pic),
      tekanan_bar:
        typeof test.pressureBar === 'number' ? String(test.pressureBar) : '',
      debit_lpm:
        typeof test.flowRateLpm === 'number' ? String(test.flowRateLpm) : '',
      kesimpulan: text(test.conclusion || data.status),
    };
  }
  if (entry.kind === 'koreksi-admin') {
    const entri = Array.isArray(data.entri)
      ? (data.entri as MonthlyCorrectionEntry[])
      : [];
    const last = entri[entri.length - 1];
    return {
      jenis: entry.kind,
      nomor: text(data.kunci),
      tahun: text(data.kunci).match(/:(\d{4})-/)?.[1] ?? '',
      lantai: '',
      lokasi: text(data.kunci).split(':')[0] ?? '',
      pic: last?.correctedBy ?? '',
    };
  }
  if (entry.kind === 'verifikasi-periode') {
    const verifikasi = (data.verifikasi ?? {}) as ChecklistVerificationEntry;
    return {
      jenis: entry.kind,
      nomor: text(data.kunci),
      tahun: text(data.kunci).match(/:(\d{4})-/)?.[1] ?? '',
      lantai: '',
      lokasi: text(data.kunci).split(':')[0] ?? '',
      pic: verifikasi.verifiedBy ?? '',
    };
  }
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      jenis: entry.kind,
      nomor: text(data.dataId),
      tahun: '',
      lantai: '',
      lokasi: text(data.dataKind),
      pic: text(data.verifiedBy),
    };
  }
  return {
    jenis: entry.kind,
    nomor: text(data.nomor),
    tahun: data.year === undefined || data.year === null ? '' : String(data.year),
    lantai: text(data.lantai),
    lokasi: text(data.lokasi || data.posisi || data.unitArea),
    pic: text(data.pic),
  };
}

function entryTimestamps(entry: CeklisEntry, now: string): {
  dibuatPada: string;
  diubahPada: string;
} {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'koreksi-admin') {
    const entri = Array.isArray(data.entri)
      ? (data.entri as MonthlyCorrectionEntry[])
      : [];
    const last = entri[entri.length - 1];
    return {
      dibuatPada: entri[0]?.correctedAt || now,
      diubahPada: last?.correctedAt || now,
    };
  }
  if (entry.kind === 'verifikasi-periode') {
    const verifikasi = (data.verifikasi ?? {}) as ChecklistVerificationEntry;
    return {
      dibuatPada: verifikasi.verifiedAt || now,
      diubahPada: verifikasi.verifiedAt || now,
    };
  }
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      dibuatPada: text(data.verifiedAt) || now,
      diubahPada: text(data.verifiedAt) || now,
    };
  }
  return {
    dibuatPada: text(data.createdAt || data.updatedAt) || now,
    diubahPada: text(data.updatedAt || data.createdAt) || now,
  };
}

/**
 * Entri ceklis → baris Sheets. `lampiranDrive` adalah peta
 * jalur field → id berkas Drive hasil unggahan; data URL tidak
 * ikut `data_json`.
 */
export function ceklisEntryToRow(
  entry: CeklisEntry,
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

const KNOWN_KINDS = Object.keys(CEKLIS_KIND_TABS) as CeklisKind[];

/** Baris Sheets → entri ceklis (lampiran diisi terpisah). */
export function ceklisRowToEntry(
  tab: string,
  row: SheetRow
): { entry: CeklisEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  const kind = KNOWN_KINDS.find(
    (candidate) => candidate === row.jenis && CEKLIS_KIND_TABS[candidate] === tab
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
 * Dorong entri ceklis yang berubah ke Sheets. Lampiran yang
 * baru atau berubah diunggah ke Drive folder ceklis lebih
 * dulu; lampiran yang tidak berubah memakai id Drive yang
 * sudah dikenal perangkat ini.
 */
export async function pushCeklisEntries(
  entries: CeklisEntry[],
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
    rows.push(ceklisEntryToRow(entry, lampiranDrive, actorName));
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

export async function deleteCeklisEntries(
  entries: CeklisEntry[]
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

function backupLocalCeklisOnce(snapshot: CeklisSnapshot): void {
  try {
    if (window.localStorage.getItem(CEKLIS_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      CEKLIS_BACKUP_STORAGE_KEY,
      JSON.stringify(buildCeklisBackup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan,
    // data Sheets tidak terpengaruh.
  }
}

/**
 * Tarik seluruh data ceklis dari Sheets.
 * - Tab kosong + data lokal ada → data lokal tab itu diunggah
 *   sebagai migrasi awal, lalu dipakai sebagai hasil.
 * - Tab berisi → isi Sheets yang dipakai; lampiran diambil
 *   dari cache lokal bila datanya sama persis atau sidik
 *   gambarnya dikenal, selain itu diunduh dari Drive (dibatasi
 *   per tarikan; sisanya menyusul pada tarikan berikutnya).
 *   Data lokal yang tidak ada di Sheets dicadangkan sekali
 *   sebelum cache diganti.
 */
export async function pullCeklis(
  localSnapshot: CeklisSnapshot,
  actorName: string
): Promise<CeklisSnapshot> {
  const localEntries = entriesFromSnapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: CeklisEntry[] = [];
  const downloads: Array<{ entry: CeklisEntry; path: string; fileId: string }> =
    [];
  let hasLocalOnly = false;

  for (const tab of CEKLIS_TABS) {
    const rows = await listTabRows(tab);
    const sheetItems = rows
      .map((row) => ceklisRowToEntry(tab, row))
      .filter(
        (item): item is { entry: CeklisEntry; lampiranDrive: AttachmentMap } =>
          Boolean(item)
      );
    const localTabEntries = localEntries.filter((entry) => entry.tab === tab);

    if (sheetItems.length === 0) {
      if (localTabEntries.length === 0 || hasMigratedToSheets(tab)) {
        markMigratedToSheets(tab);
        continue;
      }
      await pushCeklisEntries(localTabEntries, actorName);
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
      const entry: CeklisEntry = {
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
    backupLocalCeklisOnce(localSnapshot);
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
  return snapshotFromEntries(resultEntries);
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface CeklisMigrationResult {
  kind: CeklisKind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildCeklisBackup(
  snapshot: CeklisSnapshot
): Record<string, unknown> {
  const entries = entriesFromSnapshot(snapshot);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data ceklis lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    aparUnits: snapshot.aparUnits,
    hydrantUnits: snapshot.hydrantUnits,
    hydrantTestRecords: snapshot.hydrantTestRecords,
    kotakP3kUnits: snapshot.kotakP3kUnits,
    kotakK3Units: snapshot.kotakK3Units,
    eyeWashUnits: snapshot.eyeWashUnits,
    sumatoUnits: snapshot.sumatoUnits,
    aparSpareUnits: snapshot.aparSpareUnits,
    monthlyChecklistCorrections: snapshot.monthlyChecklistCorrections,
    checklistVerifications: snapshot.checklistVerifications,
    dataVerifications: snapshot.dataVerifications,
  };
}

/**
 * Pemindahan data lama ceklis ke spreadsheet — pola tetap
 * program migrasi (keputusan pengguna 2026-12-22: "Data lama
 * ikut dipindahkan, cadangkan dulu dan cocokkan jumlahnya"):
 * baris lokal yang id-nya belum ada di spreadsheet diunggah
 * lewat pintu server, yang sudah ada dilewati, jumlah
 * dicocokkan per jenis ceklis dan dilaporkan. Saklar ceklis
 * diganti ke Sheets hanya sesudah pemindahan ini berhasil dan
 * jumlahnya cocok.
 */
export async function migrateLocalCeklisToSheets(
  localSnapshot: CeklisSnapshot,
  actorName: string
): Promise<CeklisMigrationResult[]> {
  const localEntries = entriesFromSnapshot(localSnapshot);
  const results: CeklisMigrationResult[] = [];

  for (const tab of CEKLIS_TABS) {
    const tabEntries = localEntries.filter((entry) => entry.tab === tab);
    const rowsBefore = await listTabRows(tab);
    const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
    const missing = tabEntries.filter((entry) => !sheetIds.has(entry.rowId));
    if (missing.length > 0) {
      await pushCeklisEntries(missing, actorName);
    }
    const rowsAfter = await listTabRows(tab);
    markMigratedToSheets(tab);

    const kindsInTab = KNOWN_KINDS.filter(
      (kind) => CEKLIS_KIND_TABS[kind] === tab
    );
    for (const kind of kindsInTab) {
      const kindLocal = tabEntries.filter((entry) => entry.kind === kind);
      const kindMissing = missing.filter((entry) => entry.kind === kind);
      results.push({
        kind,
        label: CEKLIS_KIND_LABELS[kind],
        localCount: kindLocal.length,
        uploadedCount: kindMissing.length,
        skippedCount: kindLocal.length - kindMissing.length,
        sheetCountAfter: rowsAfter.filter((row) => row.jenis === kind).length,
      });
    }
  }
  return results;
}
