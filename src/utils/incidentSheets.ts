/**
 * Sinkronisasi Pelaporan Insiden ke Google Sheets + Drive lewat
 * pintu server `/api/sheets-data` — modul kedua program migrasi
 * database (keputusan pengguna 2026-12-21, dipercepat 2026-12-22),
 * mengikuti pola modul logbook persis.
 *
 * Spreadsheet adalah sumber kebenaran saat saklar insiden =
 * Sheets; salinan di browser perangkat ini menjadi cache
 * tampilan/ekspor/statistik. Setiap mutasi insiden didorong ke
 * Sheets dan hanya dinyatakan berhasil sesudah Sheets
 * menerimanya; kegagalan mengembalikan cache ke keadaan
 * sebelumnya (lihat pembungkus di localHseApi.ts).
 *
 * Baris tab `insiden` menyimpan kolom ringkas terbaca (kode,
 * jenis, judul, kategori, keparahan, tanggal kejadian, lokasi,
 * unit pelapor, pelapor, status keseluruhan) plus `data_json`
 * berisi laporan lengkap, supaya seluruh field pulih persis di
 * perangkat mana pun — termasuk checklist, verifikasi unit,
 * laporan investigasi/PDCA, formulir B3, dan pemeriksaan darah
 * tertusuk jarum. Statistik insiden (jumlah pekerja per tahun
 * dan persen kasus) tidak ikut modul ini: jumlah pekerja tetap
 * pengaturan lokal sampai modul pengaturan berpindah, dan
 * persennya terhitung dari daftar insiden yang sama persis.
 *
 * Lampiran tidak ikut `data_json`: setiap string data URL
 * base64 di dalam laporan (foto lampiran, bukti investigasi,
 * lampiran lab, tanda tangan digital investigasi/formulir B3)
 * diunggah utuh ke Drive folder `insiden` — foto sudah
 * dikompresi saat diunggah ke aplikasi, tanda tangan tidak
 * dikompresi lossy — dan barisnya menyimpan peta jalur field →
 * id berkas Drive di `lampiran_drive_json`. Saat dibaca di
 * perangkat lain, lampiran diunduh kembali lewat pintu server
 * dan dipasang ke jalur field asalnya.
 *
 * Peralihan pertama per perangkat: bila tab Sheets masih kosong
 * sedangkan data lokal perangkat ini ada, data lokal diunggah
 * sebagai migrasi awal (tidak ada yang dihapus). Bila tab sudah
 * berisi dan perangkat ini punya insiden lokal yang tidak ada
 * di Sheets, insiden lokal itu dicadangkan sekali ke
 * localStorage `mhkn_hse_insiden_backup_sebelum_sheets_v1`
 * sebelum cache diganti isi Sheets.
 */

import type { IncidentReport } from '../types/hse';

export const INSIDEN_TAB = 'insiden';

export const INSIDEN_BACKUP_STORAGE_KEY =
  'mhkn_hse_insiden_backup_sebelum_sheets_v1';

/**
 * Penanda perangkat ini sudah pernah tersambung ke Sheets.
 * Migrasi unggah data lokal hanya berjalan sebelum penanda ini
 * ada, supaya insiden yang sengaja dihapus semua di Sheets
 * tidak hidup lagi dari data contoh lokal.
 */
export const INSIDEN_SHEETS_MIGRATED_KEY =
  'mhkn_hse_insiden_sheets_migrated_v1';

function hasMigratedToSheets(): boolean {
  try {
    return Boolean(window.localStorage.getItem(INSIDEN_SHEETS_MIGRATED_KEY));
  } catch {
    return false;
  }
}

function markMigratedToSheets(): void {
  try {
    window.localStorage.setItem(
      INSIDEN_SHEETS_MIGRATED_KEY,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

type SheetRow = Record<string, string>;

interface SheetsDataResponse<T = unknown> {
  ok: boolean;
  configured?: boolean;
  error?: string;
  data?: T;
}

async function callSheetsData<T = unknown>(
  init: { method: 'GET'; query: string } | { method: 'POST'; body: Record<string, unknown> }
): Promise<T> {
  const response =
    init.method === 'GET'
      ? await fetch(`/api/sheets-data?${init.query}`)
      : await fetch('/api/sheets-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ module: 'insiden', ...init.body }),
        });
  const result = (await response.json().catch(() => null)) as SheetsDataResponse<T> | null;
  if (!response.ok || !result?.ok) {
    throw new Error(
      result?.error ||
        'Pintu data Sheets di server belum siap. Periksa aktivasi Apps Script dan environment variable Vercel.'
    );
  }
  return result.data as T;
}

/* ------------------------------------------------------------------ */
/* Lampiran data URL ⇄ Drive                                           */
/* ------------------------------------------------------------------ */

const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;

/** Peta jalur field (mis. "attachment.dataUrl") → data URL / id Drive. */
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
  if (Array.isArray(value)) {
    return value.map((item) => stripDataUrls(item)) as T;
  }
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
    const part = parts[i];
    const next = (cursor as Record<string, unknown>)[part];
    if (!next || typeof next !== 'object') return;
    cursor = next as Record<string, unknown>;
  }
  (cursor as Record<string, unknown>)[parts[parts.length - 1]] = value;
}

function getAtPath(source: unknown, path: string): unknown {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let cursor: unknown = source;
  for (const part of parts) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

async function uploadAttachment(
  incidentId: string,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) throw new Error('Lampiran insiden tidak dikenali untuk diunggah ke Drive.');
  const mimeType = match[1];
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('pdf')
      ? 'pdf'
      : 'jpg';
  const safePath = path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const result = await callSheetsData<{ fileId: string }>({
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `insiden-${incidentId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) throw new Error('Drive tidak mengembalikan id berkas lampiran insiden.');
  return result.fileId;
}

async function downloadAttachment(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=insiden&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) throw new Error('Berkas lampiran insiden tidak ditemukan di Drive.');
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan laporan ⇄ baris Sheets                                     */
/* ------------------------------------------------------------------ */

/**
 * Laporan insiden → baris Sheets. `lampiranDrive` adalah peta
 * jalur field → id berkas Drive hasil unggahan; data URL tidak
 * ikut `data_json`.
 */
export function incidentToRow(
  incident: IncidentReport,
  lampiranDrive: AttachmentMap,
  actorName: string
): SheetRow {
  const now = new Date().toISOString();
  return {
    id: incident.id,
    dibuat_pada: incident.createdAt || now,
    diubah_pada: now,
    dibuat_oleh: actorName,
    status: 'aktif',
    kode: incident.code || '',
    jenis_insiden: incident.incidentType || 'umum',
    judul: incident.title || '',
    kategori: incident.category || '',
    tingkat_keparahan: incident.severity || '',
    tanggal_kejadian: incident.occurredAt || '',
    lokasi: incident.location || '',
    unit_pelapor: incident.unitPelapor || '',
    pelapor: incident.reporterName || '',
    status_keseluruhan: incident.overallStatus || '',
    lampiran_drive_json: JSON.stringify(lampiranDrive),
    data_json: JSON.stringify(stripDataUrls(incident)),
  };
}

/** Baris Sheets → laporan insiden (lampiran diisi terpisah). */
export function incidentRowToReport(
  row: SheetRow
): { incident: IncidentReport; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  try {
    const parsed = JSON.parse(row.data_json || '{}') as Partial<IncidentReport>;
    if (!parsed || typeof parsed !== 'object' || !parsed.id) return null;
    let lampiranDrive: AttachmentMap = {};
    try {
      const raw = JSON.parse(row.lampiran_drive_json || '{}') as unknown;
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        lampiranDrive = raw as AttachmentMap;
      }
    } catch {
      lampiranDrive = {};
    }
    return { incident: parsed as IncidentReport, lampiranDrive };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

/**
 * Dorong insiden yang berubah ke Sheets. Lampiran yang baru
 * atau berubah diunggah ke Drive lebih dulu; lampiran yang
 * tidak berubah memakai id Drive dari peta sebelumnya bila
 * diketahui pemanggil lewat `previousLampiranById`.
 */
export async function pushIncidents(
  incidents: IncidentReport[],
  previousById: Map<string, IncidentReport>,
  actorName: string,
  previousLampiranById?: Map<string, AttachmentMap>
): Promise<void> {
  const rows: SheetRow[] = [];
  for (const incident of incidents) {
    const current: AttachmentMap = {};
    collectDataUrls(incident, '', current);
    const previous = previousById.get(incident.id);
    const previousUrls: AttachmentMap = {};
    if (previous) collectDataUrls(previous, '', previousUrls);
    const previousDrive = previousLampiranById?.get(incident.id) ?? {};
    const lampiranDrive: AttachmentMap = {};
    for (const [path, dataUrl] of Object.entries(current)) {
      if (previousUrls[path] === dataUrl && previousDrive[path]) {
        lampiranDrive[path] = previousDrive[path];
      } else {
        lampiranDrive[path] = await uploadAttachment(incident.id, path, dataUrl);
      }
    }
    rows.push(incidentToRow(incident, lampiranDrive, actorName));
  }
  for (let i = 0; i < rows.length; i += 200) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'upsert', tab: INSIDEN_TAB, rows: rows.slice(i, i + 200) },
    });
  }
}

export async function deleteIncidents(ids: string[]): Promise<void> {
  for (const id of ids) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'delete', tab: INSIDEN_TAB, id },
    });
  }
}

function backupLocalIncidentsOnce(incidents: IncidentReport[]): void {
  try {
    if (window.localStorage.getItem(INSIDEN_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      INSIDEN_BACKUP_STORAGE_KEY,
      JSON.stringify({
        savedAt: new Date().toISOString(),
        note: 'Cadangan insiden lokal perangkat ini sebelum cache diganti isi Google Sheets.',
        incidents,
      })
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan,
    // data Sheets tidak terpengaruh.
  }
}

/**
 * Tarik insiden dari Sheets.
 * - Tab kosong + data lokal ada → data lokal diunggah sebagai
 *   migrasi awal, lalu dipakai sebagai hasil.
 * - Tab berisi → isi Sheets yang dipakai; lampiran diambil dari
 *   cache lokal bila data URL-nya sudah ada di jalur yang sama,
 *   selain itu diunduh dari Drive. Insiden lokal yang tidak ada
 *   di Sheets dicadangkan sekali sebelum cache diganti.
 */
export async function pullIncidents(
  localIncidents: IncidentReport[],
  actorName: string
): Promise<IncidentReport[]> {
  const rows = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=insiden&tab=${encodeURIComponent(INSIDEN_TAB)}`,
  });
  const sheetItems = (rows ?? [])
    .map((row) => incidentRowToReport(row))
    .filter(
      (item): item is { incident: IncidentReport; lampiranDrive: AttachmentMap } =>
        Boolean(item)
    );

  if (sheetItems.length === 0) {
    if (localIncidents.length === 0 || hasMigratedToSheets()) {
      markMigratedToSheets();
      return [];
    }
    await pushIncidents(localIncidents, new Map(), actorName);
    markMigratedToSheets();
    return localIncidents;
  }
  markMigratedToSheets();

  const sheetIds = new Set(sheetItems.map((item) => item.incident.id));
  const localOnly = localIncidents.filter((incident) => !sheetIds.has(incident.id));
  if (localOnly.length > 0) {
    backupLocalIncidentsOnce(localIncidents);
  }

  const localById = new Map(localIncidents.map((incident) => [incident.id, incident]));
  const downloads: Array<{ index: number; path: string; fileId: string }> = [];
  const merged = sheetItems.map((item, index) => {
    const incident = { ...item.incident } as unknown as Record<string, unknown>;
    const local = localById.get(item.incident.id);
    for (const [path, fileId] of Object.entries(item.lampiranDrive)) {
      const cached = local ? getAtPath(local, path) : undefined;
      if (typeof cached === 'string' && DATA_URL_PATTERN.test(cached)) {
        setAtPath(incident, path, cached);
      } else {
        downloads.push({ index, path, fileId });
      }
    }
    return incident as unknown as IncidentReport;
  });

  // Unduh lampiran yang belum ada di cache, dibatasi agar daftar
  // panjang tidak membanjiri pintu server.
  const queue = downloads.slice(0, 300);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadAttachment(item.fileId);
        setAtPath(
          merged[item.index] as unknown as Record<string, unknown>,
          item.path,
          dataUrl
        );
      } catch {
        // Lampiran gagal diunduh: insiden tetap tampil tanpa
        // lampirannya; nama berkasnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  return merged;
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface IncidentMigrationResult {
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildIncidentBackup(
  incidents: IncidentReport[]
): Record<string, unknown> {
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan insiden lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahInsiden: incidents.length,
    incidents,
  };
}

/**
 * Pemindahan data lama insiden ke spreadsheet — pola tetap
 * program migrasi (keputusan pengguna 2026-12-22: "Data lama
 * ikut dipindahkan, cadangkan dulu dan cocokkan jumlahnya"):
 * baris lokal yang id-nya belum ada di spreadsheet diunggah
 * lewat pintu server, yang sudah ada dilewati, jumlah
 * dicocokkan dan dilaporkan. Saklar insiden diganti ke Sheets
 * hanya sesudah pemindahan ini berhasil dan jumlahnya cocok.
 */
export async function migrateLocalIncidentsToSheets(
  localIncidents: IncidentReport[],
  actorName: string
): Promise<IncidentMigrationResult> {
  const rowsBefore = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=insiden&tab=${encodeURIComponent(INSIDEN_TAB)}`,
  });
  const sheetIds = new Set(
    (rowsBefore ?? []).map((row) => row.id).filter(Boolean)
  );
  const missing = localIncidents.filter((incident) => !sheetIds.has(incident.id));
  const skippedCount = localIncidents.length - missing.length;
  if (missing.length > 0) {
    await pushIncidents(missing, new Map(), actorName);
  }
  const rowsAfter = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=insiden&tab=${encodeURIComponent(INSIDEN_TAB)}`,
  });
  const sheetCountAfter = (rowsAfter ?? []).filter((row) => row.id).length;
  markMigratedToSheets();
  return {
    localCount: localIncidents.length,
    uploadedCount: missing.length,
    skippedCount,
    sheetCountAfter,
  };
}
