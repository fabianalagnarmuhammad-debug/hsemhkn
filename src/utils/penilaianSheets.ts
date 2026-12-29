/**
 * Sinkronisasi Penilaian HSI/HVA/FSRA ke Google Sheets + Drive
 * lewat pintu server `/api/sheets-data` — modul keenam program
 * migrasi database (keputusan pengguna 2026-12-21, dipercepat
 * 2026-12-22), mengikuti pola logbook, insiden, ceklis, tenant,
 * ronde.
 *
 * Berbeda dari modul sebelumnya, workbook penilaian tidak lewat
 * localHseApi: HSI/HVA/FSRA menyimpan workbook per tahun di
 * localStorage sendiri (mhkn_hsi_workbooks_v1,
 * mhkn_hva_workbooks_v1, mhkn_fsra_workbooks_v1, plus daftar FMS
 * buatan sendiri mhkn_hva_custom_fms_v1). Karena itu:
 * - Tarikan berjalan saat bootstrap aplikasi (pembungkus di
 *   localHseApi.ts) sebelum bagian penilaian dibuka: isi Sheets
 *   ditulis ke localStorage workbook, sehingga komponen membaca
 *   data Sheets seperti biasa.
 * - Dorongan berjalan dari fungsi save workbook/FMS custom di
 *   berkas data: setiap simpan menjadwalkan dorongan selisih
 *   terhadap potret terakhir yang terkonfirmasi Sheets. Gagal
 *   dorong tidak dinyatakan berhasil — galatnya dicatat dan
 *   dorongan dicoba lagi pada simpan/bootstrap berikutnya;
 *   data lokal tidak dihapus.
 *
 * Pemetaan baris (data_json workbook utuh HSI melebihi batas
 * sel spreadsheet, jadi baris per butir adalah sumber
 * kebenaran dan workbook dibangun ulang persis darinya):
 * - Tab `hsi_jawaban`: baris meta workbook per tahun (bobot,
 *   penandatangan) + satu baris per butir instrumen.
 * - Tab `hva_peristiwa`: baris meta workbook per tahun
 *   (penandatangan, Pemetaan JCI) + satu baris per peristiwa
 *   per FMS + satu baris per FMS buatan sendiri. FMS bawaan
 *   5–12 tetap tidak dapat dihapus dari aplikasi; menghapus FMS
 *   buatan sendiri menghapus baris meta dan peristiwanya.
 * - Tab `fsra`: baris meta workbook per tahun (metadata +
 *   penandatangan) + satu baris per butir + satu baris per
 *   temuan.
 * Lampiran data URL bila ada diunggah ke Drive folder
 * `dokumen-final` (folder penilaian tidak ada di daftar putih
 * Apps Script Versi 4) dan dipulihkan ke jalur field asalnya.
 *
 * Peralihan pertama per tab: tab kosong + data lokal ada →
 * data lokal diunggah sebagai migrasi awal. Tab berisi dan
 * perangkat ini punya workbook lokal yang tidak ada di Sheets →
 * dicadangkan sekali sebelum cache diganti isi Sheets.
 */

import { isSheetsSource } from './dataSource';
import type {
  HsiChecklistItem,
  HsiYearWorkbook,
} from '../data/hsiOfficial2026Data';
import type {
  HvaEventRow,
  HvaFmsCategoryMeta,
  HvaYearWorkbook,
} from '../data/hvaOfficial2026Data';
import type {
  FsraChecklistItem,
  FsraFindingItem,
  FsraYearWorkbook,
} from '../data/fsraOfficial2026Data';

export type PenilaianKind =
  | 'hsi-workbook'
  | 'hsi-jawaban'
  | 'hva-workbook'
  | 'hva-peristiwa'
  | 'hva-fms-custom'
  | 'fsra-workbook'
  | 'fsra-butir'
  | 'fsra-temuan';

export const PENILAIAN_KIND_LABELS: Record<PenilaianKind, string> = {
  'hsi-workbook': 'Workbook HSI',
  'hsi-jawaban': 'Jawaban Instrumen HSI',
  'hva-workbook': 'Workbook HVA (termasuk Pemetaan JCI)',
  'hva-peristiwa': 'Peristiwa HVA',
  'hva-fms-custom': 'FMS Buatan Sendiri',
  'fsra-workbook': 'Workbook FSRA',
  'fsra-butir': 'Butir FSRA',
  'fsra-temuan': 'Temuan FSRA',
};

export const PENILAIAN_KIND_TABS: Record<PenilaianKind, string> = {
  'hsi-workbook': 'hsi_jawaban',
  'hsi-jawaban': 'hsi_jawaban',
  'hva-workbook': 'hva_peristiwa',
  'hva-peristiwa': 'hva_peristiwa',
  'hva-fms-custom': 'hva_peristiwa',
  'fsra-workbook': 'fsra',
  'fsra-butir': 'fsra',
  'fsra-temuan': 'fsra',
};

export const PENILAIAN_TABS = ['hsi_jawaban', 'hva_peristiwa', 'fsra'] as const;

export const PENILAIAN_BACKUP_STORAGE_KEY =
  'mhkn_hse_penilaian_backup_sebelum_sheets_v1';
export const PENILAIAN_SHEETS_MIGRATED_KEY =
  'mhkn_hse_penilaian_sheets_migrated_v1';
export const PENILAIAN_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_penilaian_lampiran_drive_v1';
export const PENILAIAN_SYNCED_KEY = 'mhkn_hse_penilaian_synced_v1';
export const PENILAIAN_SYNC_ERROR_KEY = 'mhkn_hse_penilaian_sync_error_v1';

export const HSI_WORKBOOKS_KEY = 'mhkn_hsi_workbooks_v1';
export const HVA_WORKBOOKS_KEY = 'mhkn_hva_workbooks_v1';
export const FSRA_WORKBOOKS_KEY = 'mhkn_fsra_workbooks_v1';
export const HVA_CUSTOM_FMS_KEY = 'mhkn_hva_custom_fms_v1';

function hasMigratedToSheets(tab: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${PENILAIAN_SHEETS_MIGRATED_KEY}_${tab}`)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(tab: string): void {
  try {
    window.localStorage.setItem(
      `${PENILAIAN_SHEETS_MIGRATED_KEY}_${tab}`,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: upsert per id tetap tidak menggandakan.
  }
}

/* ------------------------------------------------------------------ */
/* Potret penilaian ⇄ entri baris Sheets                              */
/* ------------------------------------------------------------------ */

export interface PenilaianSnapshot {
  hsi: Record<number, HsiYearWorkbook>;
  hva: Record<number, HvaYearWorkbook>;
  fsra: Record<number, FsraYearWorkbook>;
  customFms: HvaFmsCategoryMeta[];
}

export interface PenilaianEntry {
  rowId: string;
  tab: string;
  kind: PenilaianKind;
  data: unknown;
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

/** Potret mentah dari localStorage workbook (tanpa seed resmi). */
export function readLocalPenilaianSnapshot(): PenilaianSnapshot {
  return {
    hsi: readJson<Record<number, HsiYearWorkbook>>(HSI_WORKBOOKS_KEY, {}),
    hva: readJson<Record<number, HvaYearWorkbook>>(HVA_WORKBOOKS_KEY, {}),
    fsra: readJson<Record<number, FsraYearWorkbook>>(FSRA_WORKBOOKS_KEY, {}),
    customFms: readJson<HvaFmsCategoryMeta[]>(HVA_CUSTOM_FMS_KEY, []),
  };
}

export function writeLocalPenilaianSnapshot(
  snapshot: PenilaianSnapshot
): void {
  try {
    window.localStorage.setItem(HSI_WORKBOOKS_KEY, JSON.stringify(snapshot.hsi));
    window.localStorage.setItem(HVA_WORKBOOKS_KEY, JSON.stringify(snapshot.hva));
    window.localStorage.setItem(
      FSRA_WORKBOOKS_KEY,
      JSON.stringify(snapshot.fsra)
    );
    window.localStorage.setItem(
      HVA_CUSTOM_FMS_KEY,
      JSON.stringify(snapshot.customFms)
    );
  } catch {
    // Penyimpanan penuh: data Sheets tetap sumber kebenaran.
  }
}

export function entriesFromPenilaianSnapshot(
  snapshot: PenilaianSnapshot
): PenilaianEntry[] {
  const entries: PenilaianEntry[] = [];
  for (const workbook of Object.values(snapshot.hsi ?? {})) {
    if (!workbook || !Array.isArray(workbook.items)) continue;
    const { items, ...meta } = workbook;
    entries.push({
      rowId: `hsi-${workbook.year}`,
      tab: 'hsi_jawaban',
      kind: 'hsi-workbook',
      data: meta,
    });
    for (const item of items) {
      entries.push({
        rowId: `hsi-${workbook.year}:${item.id}`,
        tab: 'hsi_jawaban',
        kind: 'hsi-jawaban',
        data: { year: workbook.year, item },
      });
    }
  }
  for (const workbook of Object.values(snapshot.hva ?? {})) {
    if (!workbook || !workbook.categories) continue;
    const { categories, ...meta } = workbook;
    entries.push({
      rowId: `hva-${workbook.year}`,
      tab: 'hva_peristiwa',
      kind: 'hva-workbook',
      // categoryKeys menjaga kategori FMS kosong (termasuk FMS
      // bawaan 5-12 tanpa peristiwa) pulih persis.
      data: { ...meta, categoryKeys: Object.keys(categories) },
    });
    for (const [fmsId, rows] of Object.entries(categories)) {
      for (const row of rows ?? []) {
        entries.push({
          rowId: `hva-${workbook.year}:${fmsId}:${row.id}`,
          tab: 'hva_peristiwa',
          kind: 'hva-peristiwa',
          data: { year: workbook.year, fmsId, row },
        });
      }
    }
  }
  for (const meta of snapshot.customFms ?? []) {
    if (!meta?.id) continue;
    entries.push({
      rowId: `fms-custom:${meta.id}`,
      tab: 'hva_peristiwa',
      kind: 'hva-fms-custom',
      data: meta,
    });
  }
  for (const workbook of Object.values(snapshot.fsra ?? {})) {
    if (!workbook || !Array.isArray(workbook.items)) continue;
    const { items, findings, ...meta } = workbook;
    entries.push({
      rowId: `fsra-${workbook.year}`,
      tab: 'fsra',
      kind: 'fsra-workbook',
      data: meta,
    });
    for (const item of items) {
      entries.push({
        rowId: `fsra-${workbook.year}:butir:${item.id}`,
        tab: 'fsra',
        kind: 'fsra-butir',
        data: { year: workbook.year, item },
      });
    }
    for (const finding of findings ?? []) {
      entries.push({
        rowId: `fsra-${workbook.year}:temuan:${finding.id}`,
        tab: 'fsra',
        kind: 'fsra-temuan',
        data: { year: workbook.year, finding },
      });
    }
  }
  return entries;
}

export function snapshotFromPenilaianEntries(
  entries: PenilaianEntry[]
): PenilaianSnapshot {
  const snapshot: PenilaianSnapshot = { hsi: {}, hva: {}, fsra: {}, customFms: [] };
  const hsiItems = new Map<number, HsiChecklistItem[]>();
  const hvaRows = new Map<string, HvaEventRow[]>();
  const fsraItems = new Map<number, FsraChecklistItem[]>();
  const fsraFindings = new Map<number, FsraFindingItem[]>();

  for (const entry of entries) {
    const data = (entry.data ?? {}) as Record<string, unknown>;
    if (entry.kind === 'hsi-workbook') {
      const meta = data as Omit<HsiYearWorkbook, 'items'>;
      snapshot.hsi[meta.year] = { ...meta, items: [] };
    } else if (entry.kind === 'hsi-jawaban') {
      const year = Number(data.year);
      const list = hsiItems.get(year) ?? [];
      list.push(data.item as HsiChecklistItem);
      hsiItems.set(year, list);
    } else if (entry.kind === 'hva-workbook') {
      const { categoryKeys, ...meta } = data as Omit<
        HvaYearWorkbook,
        'categories'
      > & { categoryKeys?: string[] };
      const categories: Record<string, HvaEventRow[]> = {};
      for (const key of categoryKeys ?? []) categories[key] = [];
      snapshot.hva[meta.year] = { ...meta, categories };
    } else if (entry.kind === 'hva-peristiwa') {
      const key = `${Number(data.year)}:${String(data.fmsId)}`;
      const list = hvaRows.get(key) ?? [];
      list.push(data.row as HvaEventRow);
      hvaRows.set(key, list);
    } else if (entry.kind === 'hva-fms-custom') {
      snapshot.customFms.push(data as unknown as HvaFmsCategoryMeta);
    } else if (entry.kind === 'fsra-workbook') {
      const meta = data as Omit<FsraYearWorkbook, 'items' | 'findings'>;
      snapshot.fsra[meta.year] = { ...meta, items: [], findings: [] };
    } else if (entry.kind === 'fsra-butir') {
      const year = Number(data.year);
      const list = fsraItems.get(year) ?? [];
      list.push(data.item as FsraChecklistItem);
      fsraItems.set(year, list);
    } else if (entry.kind === 'fsra-temuan') {
      const year = Number(data.year);
      const list = fsraFindings.get(year) ?? [];
      list.push(data.finding as FsraFindingItem);
      fsraFindings.set(year, list);
    }
  }

  for (const [year, items] of hsiItems.entries()) {
    if (snapshot.hsi[year]) {
      snapshot.hsi[year].items = items.sort((a, b) => a.number - b.number);
    }
  }
  for (const [key, rows] of hvaRows.entries()) {
    const sep = key.indexOf(':');
    const year = Number(key.slice(0, sep));
    const fmsId = key.slice(sep + 1);
    if (snapshot.hva[year]) snapshot.hva[year].categories[fmsId] = rows;
  }
  // Kategori FMS bawaan yang kosong tetap tampil: workbook hasil
  // tarikan dilengkapi kunci kategori dari meta custom bila ada.
  for (const workbook of Object.values(snapshot.hva)) {
    for (const meta of snapshot.customFms) {
      if (!workbook.categories[meta.id]) workbook.categories[meta.id] = [];
    }
  }
  for (const [year, items] of fsraItems.entries()) {
    if (snapshot.fsra[year]) {
      snapshot.fsra[year].items = items.sort((a, b) => a.no - b.no);
    }
  }
  for (const [year, findings] of fsraFindings.entries()) {
    if (snapshot.fsra[year]) snapshot.fsra[year].findings = findings;
  }
  return snapshot;
}

export function diffPenilaianEntries(
  before: PenilaianEntry[],
  after: PenilaianEntry[]
): { changed: PenilaianEntry[]; deleted: PenilaianEntry[] } {
  const beforeByKey = new Map(
    before.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const afterKeys = new Set(after.map((entry) => `${entry.tab}:${entry.rowId}`));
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
          body: JSON.stringify({ module: 'penilaian', ...init.body }),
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
    query: `action=list&module=penilaian&tab=${encodeURIComponent(tab)}`,
  });
  return rows ?? [];
}

/* ------------------------------------------------------------------ */
/* Lampiran data URL ⇄ Drive                                           */
/* ------------------------------------------------------------------ */

const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;
type AttachmentMap = Record<string, string>;

function collectDataUrls(value: unknown, path: string, out: AttachmentMap): void {
  if (typeof value === 'string') {
    if (DATA_URL_PATTERN.test(value)) out[path] = value;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectDataUrls(item, `${path}[${index}]`, out));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      collectDataUrls(child, path ? `${path}.${key}` : key, out);
    }
  }
}

function stripDataUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return (DATA_URL_PATTERN.test(value) ? '' : value) as T;
  }
  if (Array.isArray(value)) return value.map((item) => stripDataUrls(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = stripDataUrls(child);
    }
    return out as T;
  }
  return value;
}

function setAtPath(target: Record<string, unknown>, path: string, value: string): void {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let cursor: Record<string, unknown> | unknown[] = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = (cursor as Record<string, unknown>)[parts[i]];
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
  return readJson<LampiranCache>(PENILAIAN_LAMPIRAN_CACHE_KEY, {});
}

function saveLampiranCache(cache: LampiranCache): void {
  try {
    window.localStorage.setItem(PENILAIAN_LAMPIRAN_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Cache gagal: unggahan berikutnya mengunggah ulang lampirannya.
  }
}

async function uploadAttachment(
  entry: PenilaianEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) throw new Error('Lampiran penilaian tidak dikenali untuk diunggah ke Drive.');
  const mimeType = match[1];
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('pdf') ? 'pdf' : 'jpg';
  const safeId = entry.rowId.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const safePath = path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const result = await callSheetsData<{ fileId: string }>({
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `penilaian-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) throw new Error('Drive tidak mengembalikan id berkas lampiran penilaian.');
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=penilaian&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) throw new Error('Berkas lampiran penilaian tidak ditemukan di Drive.');
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: PenilaianEntry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.tab === 'hsi_jawaban') {
    if (entry.kind === 'hsi-jawaban') {
      const item = (data.item ?? {}) as Record<string, unknown>;
      return {
        jenis: entry.kind,
        tahun: text(data.year),
        modul: text(item.moduleId),
        sub_bagian: text(item.subSectionId),
        nomor: text(item.number),
        judul: text(item.title),
        bahaya: text(item.hazard),
        bobot: text(item.weight),
        penilaian: text(item.rating),
      };
    }
    return {
      jenis: entry.kind,
      tahun: text(data.year),
      modul: '', sub_bagian: '', nomor: '', judul: 'Workbook HSI',
      bahaya: '', bobot: '', penilaian: '',
    };
  }
  if (entry.tab === 'hva_peristiwa') {
    if (entry.kind === 'hva-peristiwa') {
      const row = (data.row ?? {}) as Record<string, unknown>;
      return {
        jenis: entry.kind,
        tahun: text(data.year),
        fms_id: text(data.fmsId),
        kode_fms: '',
        peristiwa: text(row.event),
        probabilitas: text(row.probability),
        dampak_manusia: text(row.humanImpact),
        dampak_properti: text(row.propertyImpact),
        dampak_bisnis: text(row.businessImpact),
        kesiapsiagaan: text(row.preparedness),
        respons_internal: text(row.internalResponse),
        respons_eksternal: text(row.externalResponse),
        catatan: text(row.notes),
      };
    }
    if (entry.kind === 'hva-fms-custom') {
      return {
        jenis: entry.kind,
        tahun: '',
        fms_id: text(data.id),
        kode_fms: text(data.code),
        peristiwa: text(data.indonesianTitle || data.shortName),
        probabilitas: '', dampak_manusia: '', dampak_properti: '',
        dampak_bisnis: '', kesiapsiagaan: '', respons_internal: '',
        respons_eksternal: '', catatan: '',
      };
    }
    return {
      jenis: entry.kind,
      tahun: text(data.year),
      fms_id: '', kode_fms: '', peristiwa: 'Workbook HVA',
      probabilitas: '', dampak_manusia: '', dampak_properti: '',
      dampak_bisnis: '', kesiapsiagaan: '', respons_internal: '',
      respons_eksternal: '', catatan: '',
    };
  }
  if (entry.kind === 'fsra-butir') {
    const item = (data.item ?? {}) as Record<string, unknown>;
    return {
      jenis: entry.kind,
      tahun: text(data.year),
      kategori: text(item.category),
      nomor: text(item.no),
      pertanyaan: text(item.question),
      penilaian: text(item.rating),
      pic: text(item.pic),
      catatan_pendukung: text(item.supportingNote),
      status_temuan: '', deadline: '',
    };
  }
  if (entry.kind === 'fsra-temuan') {
    const finding = (data.finding ?? {}) as Record<string, unknown>;
    return {
      jenis: entry.kind,
      tahun: text(data.year),
      kategori: '',
      nomor: text(finding.linkedItemNo),
      pertanyaan: text(finding.rincianTemuan),
      penilaian: '',
      pic: text(finding.dilakukanOleh),
      catatan_pendukung: text(finding.kontrolTambahan),
      status_temuan: text(finding.status),
      deadline: text(finding.deadline),
    };
  }
  return {
    jenis: entry.kind,
    tahun: text(data.year),
    kategori: '', nomor: '', pertanyaan: 'Workbook FSRA',
    penilaian: '', pic: '', catatan_pendukung: '',
    status_temuan: '', deadline: '',
  };
}

export function penilaianEntryToRow(
  entry: PenilaianEntry,
  lampiranDrive: AttachmentMap,
  actorName: string
): SheetRow {
  const now = new Date().toISOString();
  const data = (entry.data ?? {}) as Record<string, unknown>;
  const updatedAt = text(data.updatedAt) || now;
  return {
    id: entry.rowId,
    dibuat_pada: updatedAt,
    diubah_pada: updatedAt,
    dibuat_oleh: actorName,
    status: 'aktif',
    ...summaryColumns(entry),
    lampiran_drive_json: JSON.stringify(lampiranDrive),
    data_json: JSON.stringify(stripDataUrls(entry.data)),
  };
}

const KNOWN_KINDS = Object.keys(PENILAIAN_KIND_TABS) as PenilaianKind[];

export function penilaianRowToEntry(
  tab: string,
  row: SheetRow
): { entry: PenilaianEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  const kind = KNOWN_KINDS.find(
    (candidate) => candidate === row.jenis && PENILAIAN_KIND_TABS[candidate] === tab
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
    return { entry: { rowId: row.id, tab, kind, data: parsed }, lampiranDrive };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

export async function pushPenilaianEntries(
  entries: PenilaianEntry[],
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
    rows.push(penilaianEntryToRow(entry, lampiranDrive, actorName));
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

export async function deletePenilaianEntries(
  entries: PenilaianEntry[]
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

function loadSyncedEntries(): PenilaianEntry[] {
  return readJson<PenilaianEntry[]>(PENILAIAN_SYNCED_KEY, []);
}

function saveSyncedEntries(entries: PenilaianEntry[]): void {
  try {
    window.localStorage.setItem(PENILAIAN_SYNCED_KEY, JSON.stringify(entries));
    window.localStorage.removeItem(PENILAIAN_SYNC_ERROR_KEY);
  } catch {
    // Potret sinkron gagal tersimpan: dorongan berikutnya
    // mengirim ulang selisihnya, upsert per id tidak menggandakan.
  }
}

export function buildPenilaianBackup(
  snapshot: PenilaianSnapshot
): Record<string, unknown> {
  const entries = entriesFromPenilaianSnapshot(snapshot);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data penilaian HSI/HVA/FSRA lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahPerJenis,
    hsi: snapshot.hsi,
    hva: snapshot.hva,
    fsra: snapshot.fsra,
    customFms: snapshot.customFms,
  };
}

function backupLocalPenilaianOnce(snapshot: PenilaianSnapshot): void {
  try {
    if (window.localStorage.getItem(PENILAIAN_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      PENILAIAN_BACKUP_STORAGE_KEY,
      JSON.stringify(buildPenilaianBackup(snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan: migrasi tetap jalan.
  }
}

/**
 * Tarik seluruh data penilaian dari Sheets ke localStorage
 * workbook. Tab kosong + data lokal ada → unggah migrasi awal.
 * Tab berisi → isi Sheets dipakai; data lokal yang tidak ada
 * di Sheets dicadangkan sekali sebelum cache diganti.
 */
export async function pullPenilaian(actorName: string): Promise<PenilaianSnapshot> {
  // Dorong dulu perubahan lokal yang belum terkonfirmasi Sheets
  // (mis. diisi saat jaringan terkendala) agar tarikan tidak
  // menimpa edit yang belum terkirim. Hanya bila potret
  // terkonfirmasi sudah ada; perangkat yang belum pernah
  // beralih ditangani pemindahan otomatis data lama. Bila
  // dorongan gagal, galat diteruskan dan cache lokal
  // dipertahankan (bootstrap memakai cache perangkat).
  let hasSyncedSnapshot = false;
  try {
    hasSyncedSnapshot = Boolean(window.localStorage.getItem(PENILAIAN_SYNCED_KEY));
  } catch {
    hasSyncedSnapshot = false;
  }
  if (hasSyncedSnapshot) {
    const syncedBefore = loadSyncedEntries();
    const pending = diffPenilaianEntries(
      syncedBefore,
      entriesFromPenilaianSnapshot(readLocalPenilaianSnapshot())
    );
    if (pending.changed.length > 0 || pending.deleted.length > 0) {
      await flushPenilaianSync(actorName);
    }
  }
  const localSnapshot = readLocalPenilaianSnapshot();
  const localEntries = entriesFromPenilaianSnapshot(localSnapshot);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: PenilaianEntry[] = [];
  const downloads: Array<{ entry: PenilaianEntry; path: string; fileId: string }> = [];
  let hasLocalOnly = false;

  for (const tab of PENILAIAN_TABS) {
    const rows = await listTabRows(tab);
    const sheetItems = rows
      .map((row) => penilaianRowToEntry(tab, row))
      .filter(
        (item): item is { entry: PenilaianEntry; lampiranDrive: AttachmentMap } =>
          Boolean(item)
      );
    const localTabEntries = localEntries.filter((entry) => entry.tab === tab);

    if (sheetItems.length === 0) {
      if (localTabEntries.length === 0 || hasMigratedToSheets(tab)) {
        markMigratedToSheets(tab);
        continue;
      }
      await pushPenilaianEntries(localTabEntries, actorName);
      markMigratedToSheets(tab);
      resultEntries.push(...localTabEntries);
      continue;
    }
    markMigratedToSheets(tab);

    const sheetKeys = new Set(sheetItems.map((item) => `${tab}:${item.entry.rowId}`));
    if (localTabEntries.some((entry) => !sheetKeys.has(`${tab}:${entry.rowId}`))) {
      hasLocalOnly = true;
    }

    for (const item of sheetItems) {
      const entry: PenilaianEntry = {
        ...item.entry,
        data: JSON.parse(JSON.stringify(item.entry.data)) as unknown,
      };
      const local = localByKey.get(`${tab}:${entry.rowId}`);
      const localUrls: AttachmentMap = {};
      if (local) collectDataUrls(local.data, '', localUrls);
      const sameAsLocal =
        local !== undefined &&
        JSON.stringify(stripDataUrls(local.data)) === JSON.stringify(entry.data);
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
          nextCache[path] = { driveId: fileId, fingerprint: attachmentFingerprint(cachedUrl) };
        } else {
          downloads.push({ entry, path, fileId });
          if (cached && cached.driveId === fileId) nextCache[path] = cached;
        }
      }
      cache[entry.rowId] = nextCache;
      resultEntries.push(entry);
    }
  }

  if (hasLocalOnly) backupLocalPenilaianOnce(localSnapshot);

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
        // Lampiran gagal diunduh: data tetap tampil tanpanya.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);

  const snapshot = snapshotFromPenilaianEntries(resultEntries);
  // Tab yang kosong di Sheets dan sudah pernah bermigrasi berarti
  // workbook jenis itu memang kosong; jangan hidupkan seed lokal.
  // Jenis yang tabnya belum berisi dan belum bermigrasi memakai
  // data lokal hasil unggah migrasi awal di atas.
  writeLocalPenilaianSnapshot(snapshot);
  saveSyncedEntries(entriesFromPenilaianSnapshot(snapshot));
  return snapshot;
}

/* ------------------------------------------------------------------ */
/* Dorongan dari fungsi save workbook                                  */
/* ------------------------------------------------------------------ */

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushInFlight: Promise<void> | null = null;

/**
 * Dipanggil fungsi save HSI/HVA/FSRA/FMS custom sesudah menulis
 * localStorage. Bila saklar penilaian = Sheets, selisih
 * terhadap potret terkonfirmasi didorong (dijeda singkat agar
 * simpan beruntun menjadi satu dorongan). Kegagalan dicatat di
 * PENILAIAN_SYNC_ERROR_KEY dan dicoba lagi pada simpan atau
 * bootstrap berikutnya — tidak ada keberhasilan palsu.
 */
export function queuePenilaianSync(actorName = 'Admin HSE'): void {
  if (typeof window === 'undefined') return;
  if (!isSheetsSource('penilaian')) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void flushPenilaianSync(actorName).catch(() => undefined);
  }, 800);
}

export async function flushPenilaianSync(
  actorName = 'Admin HSE'
): Promise<void> {
  if (!isSheetsSource('penilaian')) return;
  if (pushInFlight) return pushInFlight;
  pushInFlight = (async () => {
    const before = loadSyncedEntries();
    const after = entriesFromPenilaianSnapshot(readLocalPenilaianSnapshot());
    const { changed, deleted } = diffPenilaianEntries(before, after);
    if (changed.length === 0 && deleted.length === 0) return;
    await pushPenilaianEntries(changed, actorName);
    await deletePenilaianEntries(deleted);
    saveSyncedEntries(after);
  })();
  try {
    await pushInFlight;
  } catch (err) {
    try {
      window.localStorage.setItem(
        PENILAIAN_SYNC_ERROR_KEY,
        err instanceof Error ? err.message : 'Dorongan penilaian ke Sheets gagal.'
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

export interface PenilaianMigrationResult {
  kind: PenilaianKind;
  label: string;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export async function migrateLocalPenilaianToSheets(
  localSnapshot: PenilaianSnapshot,
  actorName: string
): Promise<PenilaianMigrationResult[]> {
  const localEntries = entriesFromPenilaianSnapshot(localSnapshot);
  const results: PenilaianMigrationResult[] = [];

  for (const tab of PENILAIAN_TABS) {
    const tabEntries = localEntries.filter((entry) => entry.tab === tab);
    const rowsBefore = await listTabRows(tab);
    const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
    const missing = tabEntries.filter((entry) => !sheetIds.has(entry.rowId));
    if (missing.length > 0) {
      await pushPenilaianEntries(missing, actorName);
    }
    const rowsAfter = await listTabRows(tab);
    markMigratedToSheets(tab);

    const kindsInTab = KNOWN_KINDS.filter(
      (kind) => PENILAIAN_KIND_TABS[kind] === tab
    );
    for (const kind of kindsInTab) {
      const kindLocal = tabEntries.filter((entry) => entry.kind === kind);
      const kindMissing = missing.filter((entry) => entry.kind === kind);
      results.push({
        kind,
        label: PENILAIAN_KIND_LABELS[kind],
        localCount: kindLocal.length,
        uploadedCount: kindMissing.length,
        skippedCount: kindLocal.length - kindMissing.length,
        sheetCountAfter: rowsAfter.filter((row) => row.jenis === kind).length,
      });
    }
  }
  saveSyncedEntries(localEntries);
  return results;
}
