/**
 * Sinkronisasi modul-modul yang masih lokal ke Google Sheets +
 * Drive lewat pintu server `/api/sheets-data` — kelanjutan
 * program migrasi database (keputusan pengguna 2026-12-21,
 * dipercepat 2026-12-22), mengikuti pola komiteK3Sheets.ts dan
 * checklistSheets.ts persis (pull/push/delete/diff/migrasi/
 * cadangan/lampiran data URL ke Drive dengan cache sidik),
 * digeneralisasi per kelompok saklar:
 *
 * - peminjaman   (tab peminjaman_apd): record bermuatan
 *                peminjamanApdData (Peminjaman APD/TOA).
 * - izinKerja    (tab izin_kerja): record bermuatan
 *                workPermitFormData (tiga izin kerja).
 * - proteksiLain (tab tangga_darurat, emergency_call_lift, mcfa,
 *                berita_acara_hydrant, pengujian_siamese,
 *                simulasi_kebakaran): record tanggaDaruratData,
 *                emergencyCallLiftData, mcfaBeritaAcaraData,
 *                hydrantBeritaAcaraData, Pengujian Siamese
 *                (modul k3_proteksi_kebakaran + subCategory
 *                "Pengujian Siamese", konstanta
 *                PENGUJIAN_SIAMESE_SUBCATEGORY di
 *                PengujianSiameseSection), Laporan Simulasi
 *                Kebakaran (subCategory itu), dan koleksi
 *                fireDrillReports.
 * - kedaruratan  (tab pasca_bencana, disaster_drill): record
 *                pascaBencanaFormData dan disasterDrillReportData
 *                yang bukan Laporan Simulasi Kebakaran.
 * - arsip        (tab arsip_dokumen): metadata archiveDocuments;
 *                berkasnya di localStorage berkas
 *                (mhkn_hse_portal_files_v1) ikut ke Drive sebagai
 *                lampiran. Folder arsip + penugasannya tetap milik
 *                modul pengaturan yang sudah sinkron.
 * - recordLain   (tab record_lainnya): semua record HseRecord
 *                lain yang belum disinkron modul lama (mis.
 *                MKKG, PCRA, pest control, air, lingkungan kerja).
 *
 * Record yang sudah milik modul lama TIDAK diambil kelompok ini
 * (classifyModulLainRecord mengembalikan null): tenantAuditData
 * (tenant), facilityTourData + rondeMhgData (ronde), modul
 * k3_laporan_p2k3 (komiteK3), hydrantTestData / subCategory
 * "Pengujian Hydrant" (ceklis), dan inventoryData berjenis
 * inventory_spill_kit (pengaturan).
 *
 * Spreadsheet adalah sumber kebenaran saat saklar kelompok =
 * Sheets; salinan browser menjadi cache tampilan/ekspor.
 * Setiap mutasi didorong ke Sheets dan hanya dinyatakan
 * berhasil sesudah Sheets menerimanya; kegagalan mengembalikan
 * cache (lihat pembungkus di localHseApi.ts).
 *
 * Lampiran data URL di dalam data (foto dokumentasi, paraf,
 * attachment, photoDataUrl fire drill, dll.) tidak ikut
 * `data_json`: diunggah utuh ke Drive folder kelompoknya dan
 * barisnya menyimpan peta jalur field → id berkas Drive di
 * `lampiran_drive_json`; di perangkat lain lampiran diunduh
 * kembali ke jalur field asalnya. Peta id Drive yang dikenal
 * perangkat ini dicatat beserta sidik isinya supaya simpan
 * ulang tidak mengunggah ulang lampiran yang tidak berubah.
 *
 * Berkas biner arsip dan dokumen fire drill tidak berada di
 * dalam data metadata: isinya di localStorage berkas
 * `mhkn_hse_portal_files_v1`. Kode aplikasi (localHseApi.ts)
 * menyimpannya berkunci `archive:<id dokumen>` dan
 * `firedrill:<id laporan>` (storedFileName hanya nama berkas
 * tersimpan di metadata), jadi modul ini membaca kunci itu —
 * dengan cadangan kunci storedFileName bila ada — dan menulis
 * kembali ke kunci yang sama saat pull, sebagai lampiran
 * virtual `__berkasArsip` / `__berkasFireDrill`. Catatan:
 * localHseApi memuat peta berkas itu ke memori sekali per sesi;
 * berkas hasil pull yang ditulis sesudah peta itu termuat baru
 * terbaca aplikasi sesudah halaman dimuat ulang.
 *
 * Batas ukuran: pintu server menerima unggahan base64 maks
 * 4.000.000 karakter (≈3 MB biner). Berkas arsip/fire drill
 * atau lampiran data URL yang lebih besar membuat push gagal
 * dengan pesan jelas (metadata tidak dinyatakan tersinkron
 * tanpa berkasnya). Bila berkas biner tidak ada di perangkat
 * ini (mis. metadata lama yang berkasnya sudah hilang lokal)
 * tetapi id Drive-nya dikenal cache, id itu dipakai ulang;
 * bila tidak dikenal, metadata tetap didorong tanpa berkas dan
 * berkasnya tidak tersedia di perangkat lain sampai diunggah
 * ulang dari perangkat yang memilikinya. Hasil unduhan pull
 * ditulis ke localStorage berkas apa adanya; bila kuota
 * localStorage penuh, metadata tetap tampil dan berkasnya
 * tetap ada di Drive untuk tarikan berikutnya.
 *
 * Peralihan pertama per perangkat, per kelompok+tab: tab
 * Sheets kosong sedangkan data lokal ada → data lokal diunggah
 * sebagai migrasi awal. Tab berisi dan perangkat ini punya
 * data lokal yang tidak ada di Sheets → dicadangkan sekali ke
 * localStorage `mhkn_hse_modul_lain_backup_sebelum_sheets_v1_<kelompok>`
 * sebelum cache diganti isi Sheets. Penanda migrasi per
 * kelompok+tab: `mhkn_hse_modul_lain_sheets_migrated_v1_<kelompok>_<tab>`.
 */

import type {
  ArchiveDocument,
  BootstrapPayload,
  DataVerificationEntry,
  FireDrillReport,
  HseRecord,
} from '../types/hse';

export type ModulLainGroup =
  | 'peminjaman'
  | 'izinKerja'
  | 'proteksiLain'
  | 'kedaruratan'
  | 'arsip'
  | 'recordLain';

export const MODUL_LAIN_GROUPS: ModulLainGroup[] = [
  'peminjaman',
  'izinKerja',
  'proteksiLain',
  'kedaruratan',
  'arsip',
  'recordLain',
];

export const MODUL_LAIN_GROUP_LABELS: Record<ModulLainGroup, string> = {
  peminjaman: 'Peminjaman APD/TOA',
  izinKerja: 'Izin Kerja',
  proteksiLain:
    'Tangga Darurat, Emergency Call Lift, MCFA, Hydrant, Siamese & Simulasi Kebakaran',
  kedaruratan: 'Dokumen Pasca Bencana & Disaster Drill',
  arsip: 'Arsip Dokumen',
  recordLain: 'Modul Record Lainnya, Monitoring MCU & Jadwal Pelatihan',
};

/** Tab Sheets per kelompok (sama dengan dataSource + daftar putih server). */
export const MODUL_LAIN_GROUP_TABS: Record<ModulLainGroup, string[]> = {
  peminjaman: ['peminjaman_apd'],
  izinKerja: ['izin_kerja'],
  proteksiLain: [
    'tangga_darurat',
    'emergency_call_lift',
    'mcfa',
    'berita_acara_hydrant',
    'pengujian_siamese',
    'simulasi_kebakaran',
    'jadwal_pengujian',
  ],
  kedaruratan: ['pasca_bencana', 'disaster_drill'],
  arsip: ['arsip_dokumen'],
  recordLain: ['record_lainnya', 'monitoring_mcu', 'jadwal_pelatihan'],
};

export type ModulLainKind =
  | 'peminjaman-apd'
  | 'izin-kerja'
  | 'tangga-darurat'
  | 'emergency-call-lift'
  | 'mcfa'
  | 'berita-acara-hydrant'
  | 'pengujian-siamese'
  | 'simulasi-kebakaran'
  | 'laporan-fire-drill'
  | 'pasca-bencana'
  | 'disaster-drill'
  | 'arsip-dokumen'
  | 'record-lainnya'
  | 'monitoring-mcu'
  | 'pengujian-mcfa'
  | 'peserta-pelatihan'
  | 'jadwal-pelatihan'
  | 'jadwal-pengujian'
  | 'pengaturan-jumlah-karyawan'
  | 'verifikasi-unit-head';

/** Label terbaca per jenis entri (kolom `jenis` di Sheets). */
export const MODUL_LAIN_KIND_LABELS: Record<ModulLainKind, string> = {
  'peminjaman-apd': 'Peminjaman APD/TOA',
  'izin-kerja': 'Izin Kerja',
  'tangga-darurat': 'Tangga Darurat',
  'emergency-call-lift': 'Emergency Call Lift',
  mcfa: 'Berita Acara MCFA',
  'berita-acara-hydrant': 'Berita Acara Hydrant',
  'pengujian-siamese': 'Pengujian Siamese',
  'simulasi-kebakaran': 'Laporan Simulasi Kebakaran',
  'laporan-fire-drill': 'Laporan Fire Drill',
  'pasca-bencana': 'Dokumen Pasca Bencana',
  'disaster-drill': 'Disaster Drill',
  'arsip-dokumen': 'Arsip Dokumen',
  'record-lainnya': 'Record Lainnya',
  'monitoring-mcu': 'Monitoring MCU',
  'pengujian-mcfa': 'Pengujian MCFA',
  'peserta-pelatihan': 'Peserta Pelatihan Penanggulangan Kebakaran',
  'jadwal-pelatihan': 'Jadwal Pelatihan Setahun',
  'jadwal-pengujian': 'Jadwal Pengujian MCFA, Hydrant & Siamese',
  'pengaturan-jumlah-karyawan': 'Pengaturan Jumlah Karyawan',
  'verifikasi-unit-head': 'Verifikasi Unit Head HSE',
};

/** Label terbaca per tab, untuk laporan pemindahan data lama. */
export const MODUL_LAIN_TAB_LABELS: Record<string, string> = {
  peminjaman_apd: 'Peminjaman APD/TOA',
  izin_kerja: 'Izin Kerja',
  tangga_darurat: 'Tangga Darurat',
  emergency_call_lift: 'Emergency Call Lift',
  mcfa: 'Berita Acara MCFA',
  berita_acara_hydrant: 'Berita Acara Hydrant',
  pengujian_siamese: 'Pengujian Siamese',
  simulasi_kebakaran: 'Simulasi Kebakaran & Fire Drill',
  pasca_bencana: 'Dokumen Pasca Bencana',
  disaster_drill: 'Disaster Drill',
  arsip_dokumen: 'Arsip Dokumen',
  record_lainnya: 'Modul Record Lainnya',
  monitoring_mcu: 'Monitoring MCU',
  jadwal_pelatihan: 'Jadwal Pelatihan Setahun',
  jadwal_pengujian: 'Jadwal Pengujian MCFA, Hydrant & Siamese',
};

const KIND_TABS: Record<ModulLainKind, string> = {
  'peminjaman-apd': 'peminjaman_apd',
  'izin-kerja': 'izin_kerja',
  'tangga-darurat': 'tangga_darurat',
  'emergency-call-lift': 'emergency_call_lift',
  mcfa: 'mcfa',
  'berita-acara-hydrant': 'berita_acara_hydrant',
  'pengujian-siamese': 'pengujian_siamese',
  'simulasi-kebakaran': 'simulasi_kebakaran',
  'laporan-fire-drill': 'simulasi_kebakaran',
  'pasca-bencana': 'pasca_bencana',
  'disaster-drill': 'disaster_drill',
  'arsip-dokumen': 'arsip_dokumen',
  'record-lainnya': 'record_lainnya',
  'monitoring-mcu': 'monitoring_mcu',
  'pengujian-mcfa': 'mcfa',
  'peserta-pelatihan': 'record_lainnya',
  // Tab tersendiri (pola monitoring_mcu): hanya HSE/HC yang
  // melihat Jadwal Pelatihan, jadi tidak ikut record_lainnya.
  'jadwal-pelatihan': 'jadwal_pelatihan',
  // Tab tersendiri jadwal pengujian MCFA/Hydrant/Siamese.
  'jadwal-pengujian': 'jadwal_pengujian',
  'pengaturan-jumlah-karyawan': 'record_lainnya',
  // Tab verifikasi mengikuti tab data yang diverifikasi; nilai
  // ini hanya cadangan bila targetnya tidak ada di potret.
  'verifikasi-unit-head': 'record_lainnya',
};

export const MODUL_LAIN_BACKUP_STORAGE_KEY =
  'mhkn_hse_modul_lain_backup_sebelum_sheets_v1';

export const MODUL_LAIN_SHEETS_MIGRATED_KEY =
  'mhkn_hse_modul_lain_sheets_migrated_v1';

export const MODUL_LAIN_LAMPIRAN_CACHE_KEY =
  'mhkn_hse_modul_lain_lampiran_drive_v1';

/** localStorage berkas biner aplikasi (arsip + dokumen fire drill). */
export const MODUL_LAIN_FILES_STORAGE_KEY = 'mhkn_hse_portal_files_v1';

/** Batas base64 unggahan pintu server (/api/sheets-data). */
const MAX_UPLOAD_BASE64_CHARS = 4_000_000;

function hasMigratedToSheets(group: ModulLainGroup, tab: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(
        `${MODUL_LAIN_SHEETS_MIGRATED_KEY}_${group}_${tab}`
      )
    );
  } catch {
    return false;
  }
}

function markMigratedToSheets(group: ModulLainGroup, tab: string): void {
  try {
    window.localStorage.setItem(
      `${MODUL_LAIN_SHEETS_MIGRATED_KEY}_${group}_${tab}`,
      new Date().toISOString()
    );
  } catch {
    // Penanda gagal tersimpan: migrasi berikutnya tetap aman karena
    // upsert berdasarkan id tidak menggandakan baris.
  }
}

/* ------------------------------------------------------------------ */
/* Klasifikasi record                                                  */
/* ------------------------------------------------------------------ */

/** subCategory Pengujian Siamese (PENGUJIAN_SIAMESE_SUBCATEGORY). */
const PENGUJIAN_SIAMESE_SUBCATEGORY = 'Pengujian Siamese';
const SIMULASI_KEBAKARAN_SUBCATEGORY = 'Laporan Simulasi Kebakaran';
const PENGUJIAN_HYDRANT_SUBCATEGORY = 'Pengujian Hydrant';

/** Jenis + tab record modul lain; null bila milik modul lama. */
function classifyRecordKind(
  rec: HseRecord
): { group: ModulLainGroup; kind: ModulLainKind } | null {
  // Milik modul lama yang sudah sinkron: jangan diambil.
  if (rec.tenantAuditData != null) return null;
  if (rec.facilityTourData != null || rec.rondeMhgData != null) return null;
  if (rec.moduleId === 'k3_laporan_p2k3') return null;
  if (
    rec.hydrantTestData != null ||
    rec.subCategory === PENGUJIAN_HYDRANT_SUBCATEGORY
  ) {
    return null;
  }
  if (rec.inventoryData?.kind === 'inventory_spill_kit') return null;

  if (rec.peminjamanApdData != null) {
    return { group: 'peminjaman', kind: 'peminjaman-apd' };
  }
  if (rec.workPermitFormData != null) {
    return { group: 'izinKerja', kind: 'izin-kerja' };
  }
  if (rec.tanggaDaruratData != null) {
    return { group: 'proteksiLain', kind: 'tangga-darurat' };
  }
  if (rec.emergencyCallLiftData != null) {
    return { group: 'proteksiLain', kind: 'emergency-call-lift' };
  }
  if (
    rec.jadwalPengujianData != null ||
    rec.subCategory === 'Jadwal Pengujian MCFA' ||
    rec.subCategory === 'Jadwal Pengujian Hydrant' ||
    rec.subCategory === 'Jadwal Pengujian Siamese'
  ) {
    return { group: 'proteksiLain', kind: 'jadwal-pengujian' };
  }
  if (rec.mcfaPengujianData != null || rec.subCategory === 'Pengujian MCFA') {
    // Pengujian MCFA memakai tab mcfa yang sudah ada, terpisah
    // dari Berita Acara MCFA pada tab yang sama (jenis berbeda).
    return { group: 'proteksiLain', kind: 'pengujian-mcfa' };
  }
  if (rec.mcfaBeritaAcaraData != null) {
    return { group: 'proteksiLain', kind: 'mcfa' };
  }
  if (rec.monitoringMcuData != null || rec.subCategory === 'Monitoring MCU') {
    return { group: 'recordLain', kind: 'monitoring-mcu' };
  }
  if (rec.jadwalPelatihanData != null || rec.subCategory === 'Jadwal Pelatihan Setahun') {
    return { group: 'recordLain', kind: 'jadwal-pelatihan' };
  }
  if (rec.pelatihanPesertaData != null) {
    return { group: 'recordLain', kind: 'peserta-pelatihan' };
  }
  if (rec.employeeCoverageData != null) {
    return { group: 'recordLain', kind: 'pengaturan-jumlah-karyawan' };
  }
  if (rec.hydrantBeritaAcaraData != null) {
    return { group: 'proteksiLain', kind: 'berita-acara-hydrant' };
  }
  if (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    rec.subCategory === PENGUJIAN_SIAMESE_SUBCATEGORY
  ) {
    return { group: 'proteksiLain', kind: 'pengujian-siamese' };
  }
  if (rec.subCategory === SIMULASI_KEBAKARAN_SUBCATEGORY) {
    return { group: 'proteksiLain', kind: 'simulasi-kebakaran' };
  }
  if (rec.pascaBencanaFormData != null) {
    return { group: 'kedaruratan', kind: 'pasca-bencana' };
  }
  if (rec.disasterDrillReportData != null) {
    return { group: 'kedaruratan', kind: 'disaster-drill' };
  }
  return { group: 'recordLain', kind: 'record-lainnya' };
}

/**
 * Kelompok modul lain pemilik record ini, atau null bila record
 * sudah milik modul lama (tenant/ronde/komiteK3/ceklis/
 * pengaturan spill kit). Kelompok arsip tidak memiliki record.
 */
export function classifyModulLainRecord(
  rec: HseRecord
): ModulLainGroup | null {
  return classifyRecordKind(rec)?.group ?? null;
}

export function isModulLainRecord(
  rec: HseRecord,
  group: ModulLainGroup
): boolean {
  return classifyModulLainRecord(rec) === group;
}

/* ------------------------------------------------------------------ */
/* Potret data kelompok ⇄ entri baris Sheets                           */
/* ------------------------------------------------------------------ */

export interface ModulLainSnapshot {
  /** Record HSE milik kelompok ini (kosong untuk arsip). */
  records: HseRecord[];
  /** Hanya kelompok proteksiLain; kelompok lain selalu kosong. */
  fireDrillReports: FireDrillReport[];
  /** Hanya kelompok arsip; kelompok lain selalu kosong. */
  archiveDocuments: ArchiveDocument[];
  /** Hanya stempel verifikasi milik data kelompok ini. */
  dataVerifications: Record<string, DataVerificationEntry>;
}

export interface ModulLainEntry {
  rowId: string;
  tab: string;
  kind: ModulLainKind;
  group: ModulLainGroup;
  data: unknown;
}

function emptySnapshot(): ModulLainSnapshot {
  return {
    records: [],
    fireDrillReports: [],
    archiveDocuments: [],
    dataVerifications: {},
  };
}

/**
 * Stempel verifikasi milik kelompok ini: dataKind "record"
 * untuk record kelompoknya, ditambah dataKind fire drill /
 * arsip untuk koleksi kelompok proteksiLain / arsip bila ada.
 */
function isGroupDataVerification(
  entry: DataVerificationEntry,
  recordIds: Set<string>,
  fireDrillIds: Set<string>,
  archiveIds: Set<string>
): boolean {
  if (entry.dataKind === 'record') return recordIds.has(entry.dataId);
  if (entry.dataKind === 'fire-drill' || entry.dataKind === 'fire-drill-report') {
    return fireDrillIds.has(entry.dataId);
  }
  if (entry.dataKind === 'archive-document' || entry.dataKind === 'arsip-dokumen') {
    return archiveIds.has(entry.dataId);
  }
  return false;
}

export function extractModulLainSnapshot(
  source: BootstrapPayload,
  group: ModulLainGroup
): ModulLainSnapshot {
  const records = (source.records ?? []).filter((rec) =>
    isModulLainRecord(rec, group)
  );
  const fireDrillReports =
    group === 'proteksiLain' ? [...(source.fireDrillReports ?? [])] : [];
  const archiveDocuments =
    group === 'arsip' ? [...(source.archiveDocuments ?? [])] : [];
  const recordIds = new Set(records.map((rec) => rec.id));
  const fireDrillIds = new Set(fireDrillReports.map((report) => report.id));
  const archiveIds = new Set(archiveDocuments.map((doc) => doc.id));
  const dataVerifications: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(source.dataVerifications ?? {})) {
    if (
      entry &&
      isGroupDataVerification(entry, recordIds, fireDrillIds, archiveIds)
    ) {
      dataVerifications[key] = entry;
    }
  }
  return { records, fireDrillReports, archiveDocuments, dataVerifications };
}

export function entriesFromModulLainSnapshot(
  snapshot: ModulLainSnapshot,
  group: ModulLainGroup
): ModulLainEntry[] {
  const entries: ModulLainEntry[] = [];
  const tabByTargetId = new Map<string, string>();
  for (const rec of snapshot.records) {
    const classified = classifyRecordKind(rec);
    if (!classified || classified.group !== group) continue;
    const tab = KIND_TABS[classified.kind];
    tabByTargetId.set(rec.id, tab);
    entries.push({
      rowId: rec.id,
      tab,
      kind: classified.kind,
      group,
      data: rec,
    });
  }
  if (group === 'proteksiLain') {
    for (const report of snapshot.fireDrillReports) {
      tabByTargetId.set(report.id, KIND_TABS['laporan-fire-drill']);
      entries.push({
        rowId: `fire-drill:${report.id}`,
        tab: KIND_TABS['laporan-fire-drill'],
        kind: 'laporan-fire-drill',
        group,
        data: report,
      });
    }
  }
  if (group === 'arsip') {
    for (const doc of snapshot.archiveDocuments) {
      tabByTargetId.set(doc.id, KIND_TABS['arsip-dokumen']);
      entries.push({
        rowId: doc.id,
        tab: KIND_TABS['arsip-dokumen'],
        kind: 'arsip-dokumen',
        group,
        data: doc,
      });
    }
  }
  for (const entry of Object.values(snapshot.dataVerifications)) {
    entries.push({
      rowId: `verifikasi-unit-head:${entry.dataKind}:${entry.dataId}`,
      tab:
        tabByTargetId.get(entry.dataId) ?? MODUL_LAIN_GROUP_TABS[group][0],
      kind: 'verifikasi-unit-head',
      group,
      data: entry,
    });
  }
  return entries;
}

export function snapshotFromModulLainEntries(
  entries: ModulLainEntry[]
): ModulLainSnapshot {
  const snapshot = emptySnapshot();
  for (const entry of entries) {
    if (entry.kind === 'laporan-fire-drill') {
      snapshot.fireDrillReports.push(entry.data as FireDrillReport);
    } else if (entry.kind === 'arsip-dokumen') {
      snapshot.archiveDocuments.push(entry.data as ArchiveDocument);
    } else if (entry.kind === 'verifikasi-unit-head') {
      const data = entry.data as DataVerificationEntry;
      if (data.dataKind && data.dataId) {
        snapshot.dataVerifications[`${data.dataKind}:${data.dataId}`] = data;
      }
    } else {
      snapshot.records.push(entry.data as HseRecord);
    }
  }
  snapshot.records.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  snapshot.fireDrillReports.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  snapshot.archiveDocuments.sort((a, b) =>
    String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || ''))
  );
  return snapshot;
}

/** Gabungkan record hasil tarikan; record kelompok/modul lain utuh. */
export function mergeModulLainRecords(
  local: HseRecord[],
  pulled: HseRecord[],
  group: ModulLainGroup
): HseRecord[] {
  const others = local.filter((rec) => !isModulLainRecord(rec, group));
  return [...pulled, ...others];
}

/**
 * Gabungkan stempel verifikasi hasil tarikan; stempel modul
 * lain utuh. localIds/pulledIds adalah id data kelompok ini
 * (record + fire drill + arsip) sebelum/sesudah tarikan.
 */
export function mergeModulLainDataVerifications(
  local: Record<string, DataVerificationEntry>,
  pulled: Record<string, DataVerificationEntry>,
  localIds: Set<string>,
  pulledIds: Set<string>
): Record<string, DataVerificationEntry> {
  const ids = new Set([...localIds, ...pulledIds]);
  const merged: Record<string, DataVerificationEntry> = {};
  for (const [key, entry] of Object.entries(local)) {
    if (
      entry &&
      !isGroupDataVerification(entry, ids, ids, ids)
    ) {
      merged[key] = entry;
    }
  }
  return { ...merged, ...pulled };
}

export function diffModulLainEntries(
  before: ModulLainEntry[],
  after: ModulLainEntry[]
): { changed: ModulLainEntry[]; deleted: ModulLainEntry[] } {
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
  group: ModulLainGroup,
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
          body: JSON.stringify({ module: group, ...init.body }),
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

async function listTabRows(
  group: ModulLainGroup,
  tab: string
): Promise<SheetRow[]> {
  const rows = await callSheetsData<SheetRow[]>(group, {
    method: 'GET',
    query: `action=list&module=${encodeURIComponent(group)}&tab=${encodeURIComponent(tab)}`,
  });
  return rows ?? [];
}

/* ------------------------------------------------------------------ */
/* Lampiran data URL + berkas biner ⇄ Drive                            */
/* ------------------------------------------------------------------ */

const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;

/** Jalur lampiran virtual berkas biner di luar data metadata. */
const ARCHIVE_FILE_PATH = '__berkasArsip';
const FIRE_DRILL_FILE_PATH = '__berkasFireDrill';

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
    const raw = window.localStorage.getItem(MODUL_LAIN_LAMPIRAN_CACHE_KEY);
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
      MODUL_LAIN_LAMPIRAN_CACHE_KEY,
      JSON.stringify(cache)
    );
  } catch {
    // Cache gagal tersimpan: unggahan berikutnya mengunggah ulang
    // lampirannya, data Sheets tetap benar.
  }
}

function cacheKeyOf(entry: ModulLainEntry): string {
  return `${entry.group}:${entry.tab}:${entry.rowId}`;
}

/* Berkas biner localStorage aplikasi (arsip + fire drill). */

interface StoredBinaryFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
}

function loadStoredBinaryFiles(): Record<string, StoredBinaryFile> {
  try {
    const raw = window.localStorage.getItem(MODUL_LAIN_FILES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredBinaryFile>)
      : {};
  } catch {
    return {};
  }
}

/**
 * Kunci berkas biner entri ini di localStorage berkas, beserta
 * jalur lampiran virtualnya; null untuk entri tanpa berkas
 * biner terpisah. Kunci utama mengikuti localHseApi.ts
 * (`archive:<id>` / `firedrill:<id>`).
 */
function binaryFileOf(
  entry: ModulLainEntry
): { path: string; storageKey: string; storedFileName: string } | null {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'arsip-dokumen') {
    return {
      path: ARCHIVE_FILE_PATH,
      storageKey: `archive:${String(data.id ?? '')}`,
      storedFileName: String(data.storedFileName ?? ''),
    };
  }
  if (entry.kind === 'laporan-fire-drill') {
    const documentMeta = data.document as
      | Record<string, unknown>
      | undefined;
    if (!documentMeta) return null;
    return {
      path: FIRE_DRILL_FILE_PATH,
      storageKey: `firedrill:${String(data.id ?? '')}`,
      storedFileName: String(documentMeta.storedFileName ?? ''),
    };
  }
  return null;
}

function readBinaryDataUrl(entry: ModulLainEntry): string | null {
  const binary = binaryFileOf(entry);
  if (!binary) return null;
  const files = loadStoredBinaryFiles();
  const stored =
    files[binary.storageKey] ??
    (binary.storedFileName ? files[binary.storedFileName] : undefined);
  if (!stored || typeof stored.base64Data !== 'string' || !stored.base64Data) {
    return null;
  }
  const base64 = stored.base64Data.includes(',')
    ? stored.base64Data.split(',').slice(1).join(',')
    : stored.base64Data;
  return `data:${stored.mimeType || 'application/octet-stream'};base64,${base64}`;
}

function writeBinaryDataUrl(entry: ModulLainEntry, dataUrl: string): void {
  const binary = binaryFileOf(entry);
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!binary || !match) return;
  const data = (entry.data ?? {}) as Record<string, unknown>;
  const documentMeta = data.document as Record<string, unknown> | undefined;
  const fileName =
    entry.kind === 'arsip-dokumen'
      ? String(data.fileName ?? binary.storedFileName ?? 'dokumen')
      : String(documentMeta?.fileName ?? binary.storedFileName ?? 'dokumen');
  const sizeBytes =
    entry.kind === 'arsip-dokumen'
      ? Number(data.sizeBytes) || Math.floor((match[2].length * 3) / 4)
      : Number(documentMeta?.sizeBytes) ||
        Math.floor((match[2].length * 3) / 4);
  try {
    const files = loadStoredBinaryFiles();
    files[binary.storageKey] = {
      fileName,
      mimeType: match[1],
      sizeBytes,
      base64Data: match[2],
    };
    window.localStorage.setItem(
      MODUL_LAIN_FILES_STORAGE_KEY,
      JSON.stringify(files)
    );
  } catch {
    // Kuota localStorage penuh: metadata tetap tampil, berkasnya
    // tetap ada di Drive dan dicoba lagi pada tarikan berikutnya.
  }
}

/** Semua lampiran entri: data URL di data + berkas biner virtual. */
function collectEntryAttachments(entry: ModulLainEntry): AttachmentMap {
  const current: AttachmentMap = {};
  collectDataUrls(entry.data, '', current);
  const binary = binaryFileOf(entry);
  if (binary) {
    const dataUrl = readBinaryDataUrl(entry);
    if (dataUrl) current[binary.path] = dataUrl;
  }
  return current;
}

async function uploadAttachment(
  entry: ModulLainEntry,
  path: string,
  dataUrl: string
): Promise<string> {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error(
      `Lampiran ${MODUL_LAIN_KIND_LABELS[entry.kind]} tidak dikenali untuk diunggah ke Drive.`
    );
  }
  if (match[2].length > MAX_UPLOAD_BASE64_CHARS) {
    throw new Error(
      `Berkas/lampiran ${MODUL_LAIN_KIND_LABELS[entry.kind]} terlalu besar untuk pintu server (maks ±3 MB). Kecilkan berkasnya lalu simpan ulang.`
    );
  }
  const mimeType = match[1];
  const subtype = mimeType.split('/')[1]?.replace(/[^a-zA-Z0-9]+/g, '') ?? '';
  const ext = mimeType.includes('pdf')
    ? 'pdf'
    : mimeType.includes('png')
      ? 'png'
      : mimeType.includes('jpeg') || mimeType.includes('jpg')
        ? 'jpg'
        : subtype.slice(0, 10) || 'bin';
  const safeId = entry.rowId.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const safePath = path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60);
  const result = await callSheetsData<{ fileId: string }>(entry.group, {
    method: 'POST',
    body: {
      action: 'upload',
      file: {
        name: `${entry.tab}-${entry.kind}-${safeId}-${safePath}.${ext}`,
        mimeType,
        base64: match[2],
      },
    },
  });
  if (!result?.fileId) {
    throw new Error(
      `Drive tidak mengembalikan id berkas lampiran ${MODUL_LAIN_KIND_LABELS[entry.kind]}.`
    );
  }
  return result.fileId;
}

async function downloadAttachment(
  group: ModulLainGroup,
  fileId: string
): Promise<string> {
  const result = await callSheetsData<{ mimeType: string; base64: string }>(
    group,
    {
      method: 'GET',
      query: `action=file&module=${encodeURIComponent(group)}&id=${encodeURIComponent(fileId)}`,
    }
  );
  if (!result?.base64) {
    throw new Error('Berkas lampiran tidak ditemukan di Drive.');
  }
  return `data:${result.mimeType || 'application/octet-stream'};base64,${result.base64}`;
}

/* ------------------------------------------------------------------ */
/* Pemetaan entri ⇄ baris Sheets                                       */
/* ------------------------------------------------------------------ */

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function summaryColumns(entry: ModulLainEntry): SheetRow {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      jenis: entry.kind,
      kode: '',
      judul: '',
      sub_kategori: text(data.dataKind),
      tanggal: text(data.verifiedAt).slice(0, 10),
      lokasi: '',
      pic: text(data.verifiedBy),
    };
  }
  if (entry.kind === 'laporan-fire-drill') {
    return {
      jenis: entry.kind,
      kode: text(data.code),
      judul: text(data.judulKegiatan),
      sub_kategori: text(data.skenario),
      tanggal: text(data.tanggal),
      lokasi: text(data.lokasi),
      pic: text(data.koordinator),
    };
  }
  if (entry.kind === 'arsip-dokumen') {
    return {
      jenis: entry.kind,
      kode: text(data.docNumber),
      judul: text(data.title),
      sub_kategori: text(data.category),
      tanggal: text(data.uploadedAt).slice(0, 10),
      lokasi: text(data.folderId),
      pic: text(data.uploadedBy),
    };
  }
  return {
    jenis: entry.kind,
    kode: text(data.code),
    judul: text(data.reportTitle || data.title),
    sub_kategori: text(data.subCategory),
    tanggal: text(data.date),
    lokasi: text(data.location),
    pic: text(data.pic),
  };
}

function entryTimestamps(
  entry: ModulLainEntry,
  now: string
): { dibuatPada: string; diubahPada: string } {
  const data = (entry.data ?? {}) as Record<string, unknown>;
  if (entry.kind === 'verifikasi-unit-head') {
    return {
      dibuatPada: text(data.verifiedAt) || now,
      diubahPada: text(data.verifiedAt) || now,
    };
  }
  if (entry.kind === 'arsip-dokumen') {
    return {
      dibuatPada: text(data.uploadedAt) || now,
      diubahPada: text(data.updatedAt || data.uploadedAt) || now,
    };
  }
  if (entry.kind === 'laporan-fire-drill') {
    return {
      dibuatPada: text(data.createdAt) || now,
      diubahPada: text(data.updatedAt || data.createdAt) || now,
    };
  }
  return {
    dibuatPada: text(data.createdAt) || now,
    diubahPada: text(data.verifiedAt) || text(data.createdAt) || now,
  };
}

export function modulLainEntryToRow(
  entry: ModulLainEntry,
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

const KNOWN_KINDS = Object.keys(MODUL_LAIN_KIND_LABELS) as ModulLainKind[];

export function modulLainRowToEntry(
  group: ModulLainGroup,
  tab: string,
  row: SheetRow
): { entry: ModulLainEntry; lampiranDrive: AttachmentMap } | null {
  if (!row.id || row.status === 'dihapus') return null;
  if (!MODUL_LAIN_GROUP_TABS[group].includes(tab)) return null;
  const kind = KNOWN_KINDS.find(
    (candidate) =>
      candidate === row.jenis &&
      (candidate === 'verifikasi-unit-head' || KIND_TABS[candidate] === tab)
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
      entry: { rowId: row.id, tab, kind, group, data: parsed },
      lampiranDrive,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Dorong / hapus / tarik                                              */
/* ------------------------------------------------------------------ */

export async function pushModulLainEntries(
  group: ModulLainGroup,
  entries: ModulLainEntry[],
  actorName: string
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  const rowsByTab = new Map<string, SheetRow[]>();
  for (const entry of entries) {
    const current = collectEntryAttachments(entry);
    const cachedForEntry = cache[cacheKeyOf(entry)] ?? {};
    const lampiranDrive: AttachmentMap = {};
    const nextCache: Record<string, LampiranCacheEntry> = {};
    for (const [path, dataUrl] of Object.entries(current)) {
      const fingerprint = attachmentFingerprint(dataUrl);
      const cached = cachedForEntry[path];
      if (cached && cached.fingerprint === fingerprint) {
        lampiranDrive[path] = cached.driveId;
        nextCache[path] = cached;
      } else {
        const driveId = await uploadAttachment(
          { ...entry, group },
          path,
          dataUrl
        );
        lampiranDrive[path] = driveId;
        nextCache[path] = { driveId, fingerprint };
      }
    }
    // Berkas biner tidak ada di perangkat ini tetapi id Drive-nya
    // dikenal: pakai ulang supaya edit metadata tidak memutus
    // kaitan berkasnya di Sheets.
    const binary = binaryFileOf(entry);
    if (binary && !current[binary.path] && cachedForEntry[binary.path]) {
      lampiranDrive[binary.path] = cachedForEntry[binary.path].driveId;
      nextCache[binary.path] = cachedForEntry[binary.path];
    }
    cache[cacheKeyOf(entry)] = nextCache;
    const rows = rowsByTab.get(entry.tab) ?? [];
    rows.push(modulLainEntryToRow(entry, lampiranDrive, actorName));
    rowsByTab.set(entry.tab, rows);
  }
  saveLampiranCache(cache);
  for (const [tab, rows] of rowsByTab.entries()) {
    for (let i = 0; i < rows.length; i += 200) {
      await callSheetsData(group, {
        method: 'POST',
        body: { action: 'upsert', tab, rows: rows.slice(i, i + 200) },
      });
    }
  }
}

export async function deleteModulLainEntries(
  group: ModulLainGroup,
  entries: ModulLainEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  const cache = loadLampiranCache();
  for (const entry of entries) {
    await callSheetsData(group, {
      method: 'POST',
      body: { action: 'delete', tab: entry.tab, id: entry.rowId },
    });
    delete cache[cacheKeyOf(entry)];
  }
  saveLampiranCache(cache);
}

function backupLocalModulLainOnce(
  group: ModulLainGroup,
  snapshot: ModulLainSnapshot
): void {
  try {
    const key = `${MODUL_LAIN_BACKUP_STORAGE_KEY}_${group}`;
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(
      key,
      JSON.stringify(buildModulLainBackup(group, snapshot))
    );
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): migrasi tetap jalan.
  }
}

export async function pullModulLain(
  group: ModulLainGroup,
  localSnapshot: ModulLainSnapshot,
  actorName: string
): Promise<ModulLainSnapshot> {
  const localEntries = entriesFromModulLainSnapshot(localSnapshot, group);
  const localByKey = new Map(
    localEntries.map((entry) => [`${entry.tab}:${entry.rowId}`, entry])
  );
  const cache = loadLampiranCache();
  const resultEntries: ModulLainEntry[] = [];
  const downloads: Array<{
    entry: ModulLainEntry;
    path: string;
    fileId: string;
  }> = [];
  let hasLocalOnly = false;

  let failedTabs = 0;
  let firstTabError: unknown = null;
  for (const tab of MODUL_LAIN_GROUP_TABS[group]) {
   try {
    const rows = await listTabRows(group, tab);
    const sheetItems = rows
      .map((row) => modulLainRowToEntry(group, tab, row))
      .filter(
        (item): item is { entry: ModulLainEntry; lampiranDrive: AttachmentMap } =>
          Boolean(item)
      );
    const localTabEntries = localEntries.filter((entry) => entry.tab === tab);

    if (sheetItems.length === 0) {
      if (localTabEntries.length === 0 || hasMigratedToSheets(group, tab)) {
        markMigratedToSheets(group, tab);
        continue;
      }
      await pushModulLainEntries(group, localTabEntries, actorName);
      markMigratedToSheets(group, tab);
      resultEntries.push(...localTabEntries);
      continue;
    }
    markMigratedToSheets(group, tab);

    const sheetKeys = new Set(
      sheetItems.map((item) => `${tab}:${item.entry.rowId}`)
    );
    if (
      localTabEntries.some((entry) => !sheetKeys.has(`${tab}:${entry.rowId}`))
    ) {
      hasLocalOnly = true;
    }

    for (const item of sheetItems) {
      const entry: ModulLainEntry = {
        ...item.entry,
        data: JSON.parse(JSON.stringify(item.entry.data)) as unknown,
      };
      const local = localByKey.get(`${tab}:${entry.rowId}`);
      const localUrls: AttachmentMap = local
        ? collectEntryAttachments(local)
        : {};
      const sameAsLocal =
        local !== undefined &&
        JSON.stringify(stripDataUrls(local.data)) ===
          JSON.stringify(entry.data);
      const cachedForEntry = cache[cacheKeyOf(entry)] ?? {};
      const nextCache: Record<string, LampiranCacheEntry> = {};
      for (const [path, fileId] of Object.entries(item.lampiranDrive)) {
        const cachedUrl = localUrls[path];
        const cached = cachedForEntry[path];
        const isBinaryPath =
          path === ARCHIVE_FILE_PATH || path === FIRE_DRILL_FILE_PATH;
        if (
          cachedUrl &&
          (sameAsLocal ||
            (cached &&
              cached.driveId === fileId &&
              cached.fingerprint === attachmentFingerprint(cachedUrl)))
        ) {
          if (!isBinaryPath) {
            setAtPath(entry.data as Record<string, unknown>, path, cachedUrl);
          }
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
      cache[cacheKeyOf(entry)] = nextCache;
      resultEntries.push(entry);
    }
   } catch (error) {
    // Satu tab belum tersedia di Apps Script ter-deploy (mis.
    // monitoring_mcu menunggu deploy ulang): tab lain tetap
    // ditarik dan entri lokal tab ini dipertahankan apa adanya,
    // tidak hilang dari tampilan.
    failedTabs += 1;
    firstTabError ??= error;
    const failedLocalEntries = localEntries.filter(
      (entry) => entry.tab === tab
    );
    if (failedLocalEntries.length > 0) hasLocalOnly = true;
    resultEntries.push(...failedLocalEntries);
   }
  }
  if (failedTabs === MODUL_LAIN_GROUP_TABS[group].length) {
    throw firstTabError instanceof Error
      ? firstTabError
      : new Error('Semua tab kelompok ini gagal ditarik dari Sheets.');
  }

  if (hasLocalOnly) {
    backupLocalModulLainOnce(group, localSnapshot);
  }

  const queue = downloads.slice(0, 1000);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      try {
        const dataUrl = await downloadAttachment(group, item.fileId);
        if (
          item.path === ARCHIVE_FILE_PATH ||
          item.path === FIRE_DRILL_FILE_PATH
        ) {
          writeBinaryDataUrl(item.entry, dataUrl);
        } else {
          setAtPath(
            item.entry.data as Record<string, unknown>,
            item.path,
            dataUrl
          );
        }
        const cachedForEntry = cache[cacheKeyOf(item.entry)] ?? {};
        cachedForEntry[item.path] = {
          driveId: item.fileId,
          fingerprint: attachmentFingerprint(dataUrl),
        };
        cache[cacheKeyOf(item.entry)] = cachedForEntry;
      } catch {
        // Lampiran gagal diunduh: data tetap tampil tanpa lampirannya;
        // nama berkasnya tetap ada di data_json.
      }
    }
  });
  await Promise.all(workers);
  saveLampiranCache(cache);
  return snapshotFromModulLainEntries(resultEntries);
}

/* ------------------------------------------------------------------ */
/* Pemindahan data lama (pola tetap program migrasi)                   */
/* ------------------------------------------------------------------ */

export interface ModulLainMigrationResult {
  tab: string;
  label: string;
  /** Jumlah entri lokal tab ini. */
  local: number;
  /** Jumlah entri lokal yang baru masuk Sheets. */
  masuk: number;
  /** Jumlah entri lokal yang sudah ada di Sheets (dilewati). */
  dilewati: number;
  /** Jumlah baris tab ini di Sheets sesudah pemindahan. */
  total: number;
  // Nama field pola migrasi modul lain, nilai sama dengan di atas.
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  sheetCountAfter: number;
  /** Terisi bila tab ini belum bisa dipindahkan (mis. belum
   * terdaftar di Apps Script ter-deploy); data lokalnya tetap
   * dipertahankan dan dipindahkan pull berikutnya saat tab
   * tersedia. */
  gagal?: string;
}

export function buildModulLainBackup(
  group: ModulLainGroup,
  snapshot: ModulLainSnapshot
): Record<string, unknown> {
  const entries = entriesFromModulLainSnapshot(snapshot, group);
  const jumlahPerJenis: Record<string, number> = {};
  for (const entry of entries) {
    jumlahPerJenis[entry.kind] = (jumlahPerJenis[entry.kind] ?? 0) + 1;
  }
  return {
    dibuatPada: new Date().toISOString(),
    keterangan: `Cadangan data lokal ${MODUL_LAIN_GROUP_LABELS[group]} sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan. Berkas biner arsip/fire drill tidak ikut cadangan ini (tetap di localStorage berkas dan Drive).`,
    jumlahPerJenis,
    records: snapshot.records,
    fireDrillReports: snapshot.fireDrillReports,
    archiveDocuments: snapshot.archiveDocuments,
    dataVerifications: snapshot.dataVerifications,
  };
}

export async function migrateLocalModulLainToSheets(
  group: ModulLainGroup,
  snapshot: ModulLainSnapshot,
  actorName: string
): Promise<ModulLainMigrationResult[]> {
  const localEntries = entriesFromModulLainSnapshot(snapshot, group);
  const results: ModulLainMigrationResult[] = [];

  for (const tab of MODUL_LAIN_GROUP_TABS[group]) {
    const tabEntries = localEntries.filter((entry) => entry.tab === tab);
   try {
    const rowsBefore = await listTabRows(group, tab);
    const sheetIds = new Set(rowsBefore.map((row) => row.id).filter(Boolean));
    const missing = tabEntries.filter((entry) => !sheetIds.has(entry.rowId));
    if (missing.length > 0) {
      await pushModulLainEntries(group, missing, actorName);
    }
    const rowsAfter = await listTabRows(group, tab);
    markMigratedToSheets(group, tab);
    results.push({
      tab,
      label: MODUL_LAIN_TAB_LABELS[tab] ?? tab,
      local: tabEntries.length,
      masuk: missing.length,
      dilewati: tabEntries.length - missing.length,
      total: rowsAfter.length,
      localCount: tabEntries.length,
      uploadedCount: missing.length,
      skippedCount: tabEntries.length - missing.length,
      sheetCountAfter: rowsAfter.length,
    });
   } catch (error) {
    results.push({
      tab,
      label: MODUL_LAIN_TAB_LABELS[tab] ?? tab,
      local: tabEntries.length,
      masuk: 0,
      dilewati: 0,
      total: -1,
      localCount: tabEntries.length,
      uploadedCount: 0,
      skippedCount: 0,
      sheetCountAfter: -1,
      gagal:
        error instanceof Error ? error.message : 'Tab belum bisa dipindahkan.',
    });
   }
  }
  return results;
}
