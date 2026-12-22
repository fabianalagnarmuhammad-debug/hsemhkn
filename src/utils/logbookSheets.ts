/**
 * Sinkronisasi Logbook (Limbah B3 + Sampah Domestik) ke Google
 * Sheets + Drive lewat pintu server `/api/sheets-data` — modul
 * pertama program migrasi database bertahap (keputusan pengguna
 * 2026-12-21, dipercepat 2026-12-22).
 *
 * Modelnya: spreadsheet adalah sumber kebenaran saat saklar
 * modul logbook = Sheets; salinan di browser perangkat ini
 * menjadi cache tampilan/ekspor. Setiap mutasi logbook didorong
 * ke Sheets dan hanya dinyatakan berhasil sesudah Sheets
 * menerimanya; kegagalan mengembalikan cache ke keadaan
 * sebelumnya (lihat pembungkus di localHseApi.ts).
 *
 * Baris Sheets menyimpan kolom ringkas yang terbaca manusia
 * (tanggal, sumber, jumlah_kg, petugas, dst.) plus `data_json`
 * berisi entri lengkap tanpa gambar paraf, supaya seluruh field
 * entri pulih persis di perangkat mana pun. Gambar paraf
 * petugas dan paraf HSE diunggah utuh sebagai PNG ke Drive
 * folder `logbook` (tanda tangan tidak dikompresi lossy) dan
 * barisnya menyimpan id berkas Drive-nya; saat dibaca di
 * perangkat lain gambarnya diunduh kembali lewat pintu server.
 *
 * Peralihan pertama per perangkat: bila tab Sheets masih kosong
 * sedangkan data lokal perangkat ini ada, data lokal diunggah
 * sebagai migrasi awal (tidak ada yang dihapus). Bila tab sudah
 * berisi dan perangkat ini punya entri lokal yang tidak ada di
 * Sheets, entri lokal itu dicadangkan sekali ke localStorage
 * `mhkn_hse_logbook_backup_sebelum_sheets_v1` sebelum cache
 * diganti isi Sheets, supaya tidak ada data yang hilang diam-diam.
 */

import type { B3WasteLogbookEntry, DomesticWasteEntry } from '../types/hse';

export type LogbookKind = 'domestik' | 'b3';
export type LogbookEntry = DomesticWasteEntry | B3WasteLogbookEntry;

export const LOGBOOK_TABS: Record<LogbookKind, string> = {
  domestik: 'sampah_domestik',
  b3: 'logbook_b3',
};

export const LOGBOOK_BACKUP_STORAGE_KEY =
  'mhkn_hse_logbook_backup_sebelum_sheets_v1';

/**
 * Penanda perangkat ini sudah pernah tersambung ke Sheets.
 * Migrasi unggah data lokal hanya berjalan sebelum penanda ini
 * ada, supaya entri yang sengaja dihapus semua di Sheets tidak
 * hidup lagi dari data contoh lokal.
 */
export const LOGBOOK_SHEETS_MIGRATED_KEY = 'mhkn_hse_logbook_sheets_migrated_v1';

function hasMigratedToSheets(kind: LogbookKind): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${LOGBOOK_SHEETS_MIGRATED_KEY}_${kind}`)
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(kind: LogbookKind): void {
  try {
    window.localStorage.setItem(
      `${LOGBOOK_SHEETS_MIGRATED_KEY}_${kind}`,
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
          body: JSON.stringify({ module: 'logbook', ...init.body }),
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

function totalDomesticKg(entry: DomesticWasteEntry): number {
  const parts = [
    entry.kardusKg,
    entry.botolKg,
    entry.kertasKg,
    entry.daurUlangLainnyaKg,
    entry.residuKg,
    entry.mudahTeruraiKg,
  ];
  return parts.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

/** Entri logbook → baris Sheets (gambar paraf tidak ikut data_json). */
export function logbookEntryToRow(
  kind: LogbookKind,
  entry: LogbookEntry,
  actorName: string
): SheetRow {
  const { petugasParaf, hseParaf, ...rest } = entry as LogbookEntry & {
    petugasParaf?: string;
    hseParaf?: string;
  };
  void petugasParaf;
  void hseParaf;
  const now = new Date().toISOString();
  const base: SheetRow = {
    id: entry.id,
    dibuat_pada: entry.updatedAt || now,
    diubah_pada: entry.updatedAt || now,
    dibuat_oleh: actorName,
    status: 'aktif',
    petugas: entry.petugas || '',
    paraf_drive_id: entry.petugasParafDriveId || '',
    hse_paraf_drive_id: entry.hseParafDriveId || '',
    data_json: JSON.stringify(rest),
  };
  if (kind === 'domestik') {
    const domestic = entry as DomesticWasteEntry;
    return {
      ...base,
      tanggal: domestic.date || '',
      sumber: domestic.sumberSampah || '',
      jumlah_kg: String(totalDomesticKg(domestic)),
    };
  }
  const b3 = entry as B3WasteLogbookEntry;
  return {
    ...base,
    tanggal: b3.tanggalMasuk || '',
    jenis_limbah: b3.jenisLimbah || '',
    sumber: b3.sumberLimbah || '',
    jumlah_kg: String(b3.jumlahKg ?? 0),
  };
}

/** Baris Sheets → entri logbook (tanpa gambar paraf; diisi terpisah). */
export function logbookRowToEntry(
  kind: LogbookKind,
  row: SheetRow
): LogbookEntry | null {
  if (!row.id || row.status === 'dihapus') return null;
  try {
    const parsed = JSON.parse(row.data_json || '{}') as Partial<LogbookEntry>;
    if (!parsed || typeof parsed !== 'object' || !parsed.id) return null;
    const entry = {
      ...parsed,
      petugasParafDriveId: row.paraf_drive_id || parsed.petugasParafDriveId,
      hseParafDriveId: row.hse_paraf_drive_id || parsed.hseParafDriveId,
    } as LogbookEntry;
    void kind;
    return entry;
  } catch {
    return null;
  }
}

function dataUrlParts(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

async function uploadParaf(
  kind: LogbookKind,
  entryId: string,
  role: 'petugas' | 'hse',
  dataUrl: string
): Promise<string> {
  const parts = dataUrlParts(dataUrl);
  if (!parts) throw new Error('Gambar paraf tidak dikenali untuk diunggah ke Drive.');
  const ext = parts.mimeType.includes('png') ? 'png' : 'jpg';
  const result = await callSheetsData<{ fileId: string }>({
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `paraf-${kind}-${role}-${entryId}.${ext}`,
        mimeType: parts.mimeType,
        base64: parts.base64,
      },
    },
  });
  if (!result?.fileId) throw new Error('Drive tidak mengembalikan id berkas paraf.');
  return result.fileId;
}

async function downloadParaf(fileId: string): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>({
    method: 'GET',
    query: `action=file&module=logbook&id=${encodeURIComponent(fileId)}`,
  });
  if (!result?.base64) throw new Error('Berkas paraf tidak ditemukan di Drive.');
  return `data:${result.mimeType || 'image/png'};base64,${result.base64}`;
}

/**
 * Dorong entri yang berubah ke Sheets. Gambar paraf yang baru
 * atau berubah diunggah ke Drive lebih dulu; entri yang
 * dikembalikan sudah memuat id Drive terbarunya untuk cache.
 */
export async function pushLogbookEntries(
  kind: LogbookKind,
  entries: LogbookEntry[],
  previousById: Map<string, LogbookEntry>,
  actorName: string
): Promise<LogbookEntry[]> {
  const prepared: LogbookEntry[] = [];
  for (const entry of entries) {
    const prev = previousById.get(entry.id);
    let next: LogbookEntry = { ...entry };
    if (entry.petugasParaf?.startsWith('data:image/')) {
      if (!prev || prev.petugasParaf !== entry.petugasParaf || !entry.petugasParafDriveId) {
        const fileId = await uploadParaf(kind, entry.id, 'petugas', entry.petugasParaf);
        next = { ...next, petugasParafDriveId: fileId };
      }
    } else if (!entry.petugasParaf && entry.petugasParafDriveId) {
      next = { ...next, petugasParafDriveId: undefined };
    }
    if (entry.hseParaf?.startsWith('data:image/')) {
      if (!prev || prev.hseParaf !== entry.hseParaf || !entry.hseParafDriveId) {
        const fileId = await uploadParaf(kind, entry.id, 'hse', entry.hseParaf);
        next = { ...next, hseParafDriveId: fileId };
      }
    } else if (!entry.hseParaf && entry.hseParafDriveId) {
      next = { ...next, hseParafDriveId: undefined };
    }
    prepared.push(next);
  }
  for (let i = 0; i < prepared.length; i += 200) {
    const chunk = prepared.slice(i, i + 200);
    await callSheetsData({
      method: 'POST',
      body: {
        action: 'upsert',
        tab: LOGBOOK_TABS[kind],
        rows: chunk.map((entry) => logbookEntryToRow(kind, entry, actorName)),
      },
    });
  }
  return prepared;
}

export async function deleteLogbookEntries(
  kind: LogbookKind,
  ids: string[]
): Promise<void> {
  for (const id of ids) {
    await callSheetsData({
      method: 'POST',
      body: { action: 'delete', tab: LOGBOOK_TABS[kind], id },
    });
  }
}

function backupLocalLogbookOnce(
  domesticWaste: DomesticWasteEntry[],
  b3WasteLogbook: B3WasteLogbookEntry[]
): void {
  try {
    if (window.localStorage.getItem(LOGBOOK_BACKUP_STORAGE_KEY)) return;
    window.localStorage.setItem(
      LOGBOOK_BACKUP_STORAGE_KEY,
      JSON.stringify({
        savedAt: new Date().toISOString(),
        note: 'Cadangan data logbook lokal perangkat ini sebelum cache diganti isi Google Sheets.',
        domesticWaste,
        b3WasteLogbook,
      })
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan,
    // data Sheets tidak terpengaruh.
  }
}

/**
 * Tarik entri logbook dari Sheets untuk satu jenis.
 * - Tab kosong + data lokal ada → data lokal diunggah sebagai
 *   migrasi awal, lalu dipakai sebagai hasil.
 * - Tab berisi → isi Sheets yang dipakai; gambar paraf diambil
 *   dari cache lokal bila id Drive-nya sama, selain itu diunduh
 *   dari Drive. Entri lokal yang tidak ada di Sheets dicadangkan
 *   sekali sebelum cache diganti.
 */
export async function pullLogbookEntries(
  kind: LogbookKind,
  localEntries: LogbookEntry[],
  allLocal: {
    domesticWaste: DomesticWasteEntry[];
    b3WasteLogbook: B3WasteLogbookEntry[];
  },
  actorName: string
): Promise<LogbookEntry[]> {
  const rows = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=logbook&tab=${encodeURIComponent(LOGBOOK_TABS[kind])}`,
  });
  const sheetEntries = (rows ?? [])
    .map((row) => logbookRowToEntry(kind, row))
    .filter((entry): entry is LogbookEntry => Boolean(entry));

  if (sheetEntries.length === 0) {
    if (localEntries.length === 0 || hasMigratedToSheets(kind)) {
      markMigratedToSheets(kind);
      return [];
    }
    const previousById = new Map<string, LogbookEntry>();
    const migrated = await pushLogbookEntries(kind, localEntries, previousById, actorName);
    markMigratedToSheets(kind);
    return migrated;
  }
  markMigratedToSheets(kind);

  const sheetIds = new Set(sheetEntries.map((entry) => entry.id));
  const localOnly = localEntries.filter((entry) => !sheetIds.has(entry.id));
  if (localOnly.length > 0) {
    backupLocalLogbookOnce(allLocal.domesticWaste, allLocal.b3WasteLogbook);
  }

  const localById = new Map(localEntries.map((entry) => [entry.id, entry]));
  const merged: LogbookEntry[] = [];
  const downloads: Array<{ index: number; role: 'petugas' | 'hse'; fileId: string }> = [];
  sheetEntries.forEach((entry, index) => {
    const local = localById.get(entry.id);
    const next: LogbookEntry = { ...entry };
    if (entry.petugasParafDriveId) {
      if (local?.petugasParafDriveId === entry.petugasParafDriveId && local.petugasParaf) {
        next.petugasParaf = local.petugasParaf;
      } else {
        downloads.push({ index, role: 'petugas', fileId: entry.petugasParafDriveId });
      }
    }
    if (entry.hseParafDriveId) {
      if (local?.hseParafDriveId === entry.hseParafDriveId && local.hseParaf) {
        next.hseParaf = local.hseParaf;
      } else {
        downloads.push({ index, role: 'hse', fileId: entry.hseParafDriveId });
      }
    }
    merged.push(next);
  });

  // Unduh gambar paraf yang belum ada di cache, dibatasi agar
  // daftar panjang tidak membanjiri pintu server.
  const queue = downloads.slice(0, 300);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadParaf(item.fileId);
        if (item.role === 'petugas') merged[item.index].petugasParaf = dataUrl;
        else merged[item.index].hseParaf = dataUrl;
      } catch {
        // Gambar paraf gagal diunduh: entri tetap tampil tanpa
        // gambarnya; nama/jabatan paraf tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  return merged;
}

/**
 * Pemindahan data lama logbook ke spreadsheet — pola tetap
 * program migrasi (keputusan pengguna 2026-12-22: "Data lama
 * ikut dipindahkan, cadangkan dulu dan cocokkan jumlahnya").
 * Pola yang sama dipakai modul-modul berikutnya:
 * 1. Cadangan data lokal dibuat lebih dulu (berkas unduhan +
 *    salinan localStorage), data lokal tidak dihapus.
 * 2. Baris lokal yang id-nya belum ada di spreadsheet diunggah
 *    lewat pintu server; yang id-nya sudah ada dilewati.
 * 3. Jumlah dicocokkan dan dilaporkan: baris lokal, yang masuk
 *    spreadsheet, yang dilewati karena id sama, dan total baris
 *    di spreadsheet sesudah pemindahan.
 * Saklar modul diganti ke Sheets hanya sesudah pemindahan ini
 * berhasil dan jumlahnya cocok.
 */
export interface LogbookMigrationResult {
  kind: LogbookKind;
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
}

export function buildLogbookBackup(
  domesticWaste: DomesticWasteEntry[],
  b3WasteLogbook: B3WasteLogbookEntry[]
): Record<string, unknown> {
  return {
    dibuatPada: new Date().toISOString(),
    keterangan:
      'Cadangan data logbook lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.',
    jumlahSampahDomestik: domesticWaste.length,
    jumlahLogbookB3: b3WasteLogbook.length,
    domesticWaste,
    b3WasteLogbook,
  };
}

export async function migrateLocalLogbookToSheets(
  kind: LogbookKind,
  localEntries: LogbookEntry[],
  actorName: string
): Promise<LogbookMigrationResult> {
  const rowsBefore = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=logbook&tab=${encodeURIComponent(LOGBOOK_TABS[kind])}`,
  });
  const sheetIds = new Set(
    (rowsBefore ?? []).map((row) => row.id).filter(Boolean)
  );
  const missing = localEntries.filter((entry) => !sheetIds.has(entry.id));
  const skippedCount = localEntries.length - missing.length;
  if (missing.length > 0) {
    await pushLogbookEntries(kind, missing, new Map(), actorName);
  }
  const rowsAfter = await callSheetsData<SheetRow[]>({
    method: 'GET',
    query: `action=list&module=logbook&tab=${encodeURIComponent(LOGBOOK_TABS[kind])}`,
  });
  const sheetCountAfter = (rowsAfter ?? []).filter((row) => row.id).length;
  markMigratedToSheets(kind);
  return {
    kind,
    localCount: localEntries.length,
    uploadedCount: missing.length,
    skippedCount,
    sheetCountAfter,
  };
}
