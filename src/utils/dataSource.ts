/**
 * Sumber data aplikasi: Google Sheets + Drive untuk SEMUA modul
 * (keputusan pengguna 2026-12-29: "lokal tidak usah, hanya
 * gunakan sheets saja, tidak perlu diperlihatkan di tampilan
 * admin, otomatis sinkronkan ketika ada data yang masuk dan
 * backup otomatis jika sedang diisi tapi terkendala jaringan").
 *
 * Tidak ada lagi saklar Lokal/Sheets per perangkat dan panel
 * Sumber Data dihapus dari Kontrol Pengguna. Semua modul
 * membaca/menulis lewat pintu server /api/sheets-data (alamat +
 * kunci Apps Script hanya di server), jadi perangkat baru tidak
 * perlu mengisi apa pun. Salinan di browser hanya cache +
 * cadangan antrean saat jaringan terkendala; data lokal lama
 * perangkat yang belum pernah beralih dipindahkan otomatis pada
 * kunjungan pertama (lihat localHseApi.ts), cadangannya tidak
 * dihapus.
 *
 * Tipe dan fungsi lama dipertahankan agar pemanggil yang ada
 * tidak berubah, tetapi hasilnya selalu 'sheets'.
 */

import { getCurrentAccessRole, isFullAccess } from './authAccess';

export type DataSourceKind = 'lokal' | 'sheets';

export type DataModuleGroup =
  | 'insiden'
  | 'ronde'
  | 'ceklis'
  | 'tenant'
  | 'logbook'
  | 'penilaian'
  | 'komiteK3'
  | 'antrean'
  | 'pengaturan'
  | 'peminjaman'
  | 'izinKerja'
  | 'proteksiLain'
  | 'kedaruratan'
  | 'arsip'
  | 'recordLain';

export interface DataModuleGroupInfo {
  id: DataModuleGroup;
  label: string;
  /** Nama tab Sheets untuk kelompok ini (rencana pemetaan data). */
  sheetsTabs: string[];
}

export const DATA_MODULE_GROUPS: DataModuleGroupInfo[] = [
  { id: 'insiden', label: 'Pelaporan Insiden', sheetsTabs: ['insiden'] },
  { id: 'ronde', label: 'Ronde Fasilitas', sheetsTabs: ['ronde', 'ronde_temuan'] },
  {
    id: 'ceklis',
    label: 'Ceklis Berkala (APAR, Hydrant, P3K, dll.)',
    sheetsTabs: [
      'ceklis_apar',
      'ceklis_hydrant',
      'pengujian_hydrant',
      'ceklis_p3k',
      'ceklis_k3',
      'ceklis_lainnya',
    ],
  },
  { id: 'tenant', label: 'Inspeksi Tenant', sheetsTabs: ['tenant_hasil', 'tenant_temuan'] },
  {
    id: 'logbook',
    label: 'Logbook B3, Sampah Domestik & TPS',
    sheetsTabs: ['logbook_b3', 'sampah_domestik', 'kiriman_tps'],
  },
  { id: 'penilaian', label: 'HSI, HVA & FSRA', sheetsTabs: ['hsi_jawaban', 'hva_peristiwa', 'fsra'] },
  { id: 'komiteK3', label: 'Laporan Komite K3', sheetsTabs: ['komite_k3'] },
  { id: 'antrean', label: 'Antrean Verifikator', sheetsTabs: ['antrean_verifikator'] },
  { id: 'pengaturan', label: 'Pengaturan & Data Induk', sheetsTabs: ['pengaturan', 'inventaris'] },
  { id: 'peminjaman', label: 'Peminjaman APD/TOA', sheetsTabs: ['peminjaman_apd'] },
  { id: 'izinKerja', label: 'Izin Kerja', sheetsTabs: ['izin_kerja'] },
  {
    id: 'proteksiLain',
    label:
      'Tangga Darurat, Emergency Call Lift, MCFA, Hydrant, Siamese & Simulasi Kebakaran',
    sheetsTabs: [
      'tangga_darurat',
      'emergency_call_lift',
      'mcfa',
      'berita_acara_hydrant',
      'pengujian_siamese',
      'simulasi_kebakaran',
      'jadwal_pengujian',
    ],
  },
  {
    id: 'kedaruratan',
    label: 'Dokumen Pasca Bencana & Disaster Drill',
    sheetsTabs: ['pasca_bencana', 'disaster_drill'],
  },
  { id: 'arsip', label: 'Arsip Dokumen', sheetsTabs: ['arsip_dokumen'] },
  {
    id: 'recordLain',
    label: 'Modul Record Lainnya, Monitoring MCU & Jadwal Pelatihan',
    sheetsTabs: ['record_lainnya', 'monitoring_mcu', 'jadwal_pelatihan'],
  },
];

export const DATA_SOURCE_STORAGE_KEY = 'mhkn_hse_data_source_v1';
export const DATA_SOURCE_CHANGED_EVENT = 'mhkn-hse-data-source-changed';

export type DataSourceMap = Record<DataModuleGroup, DataSourceKind>;

export function defaultDataSources(): DataSourceMap {
  return {
    insiden: 'sheets',
    ronde: 'sheets',
    ceklis: 'sheets',
    tenant: 'sheets',
    logbook: 'sheets',
    penilaian: 'sheets',
    komiteK3: 'sheets',
    antrean: 'sheets',
    pengaturan: 'sheets',
    peminjaman: 'sheets',
    izinKerja: 'sheets',
    proteksiLain: 'sheets',
    kedaruratan: 'sheets',
    arsip: 'sheets',
    recordLain: 'sheets',
  };
}

/**
 * Peta saklar lama yang tersimpan di perangkat ini (sebelum
 * 2026-12-29), hanya untuk mengenali perangkat yang data
 * lokalnya belum pernah dipindahkan. Tidak dipakai lagi untuk
 * menentukan sumber data.
 */
export function loadStoredDataSourcesRaw(): Partial<
  Record<DataModuleGroup, DataSourceKind>
> {
  try {
    const raw = window.localStorage.getItem(DATA_SOURCE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    const result: Partial<Record<DataModuleGroup, DataSourceKind>> = {};
    for (const group of DATA_MODULE_GROUPS) {
      const value = parsed[group.id];
      if (value === 'lokal' || value === 'sheets') result[group.id] = value;
    }
    return result;
  } catch {
    return {};
  }
}

export function loadDataSources(): DataSourceMap {
  // Selalu Sheets untuk semua modul, apa pun saklar lama yang
  // tersimpan di perangkat ini.
  return defaultDataSources();
}

export function saveDataSources(_sources: DataSourceMap): void {
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(
      DATA_SOURCE_STORAGE_KEY,
      JSON.stringify(defaultDataSources())
    );
  } catch {
    // Penyimpanan penuh/tidak tersedia: sumber data tetap Sheets.
  }
  window.dispatchEvent(new Event(DATA_SOURCE_CHANGED_EVENT));
}

export function getDataSource(group: DataModuleGroup): DataSourceKind {
  return loadDataSources()[group];
}

export function isSheetsSource(_group: DataModuleGroup): boolean {
  return true;
}
