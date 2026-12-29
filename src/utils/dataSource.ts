/**
 * Saklar sumber data per modul — Tahap 0 persiapan pindah ke
 * Google Sheets + Drive (keputusan pengguna 2026-12-21).
 *
 * Setiap kelompok modul mempunyai pilihan sumber data:
 * - 'lokal'  : data dibaca/ditulis di browser perangkat ini
 *              (perilaku aplikasi saat ini, dan bawaan semua modul).
 * - 'sheets' : kelak data dibaca/ditulis lewat Apps Script ke
 *              Google Sheets (tahap berikutnya, per modul).
 *
 * Pada Tahap 0 saklar ini hanya disiapkan: semua modul tetap
 * memakai sumber lokal sehingga perilaku aplikasi tidak berubah.
 * Modul baru dialihkan ke Sheets satu per satu pada tahap
 * berikutnya sesudah Apps Script terpasang dan teruji.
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
    label: 'Modul Record Lainnya & Monitoring MCU',
    sheetsTabs: ['record_lainnya', 'monitoring_mcu'],
  },
];

export const DATA_SOURCE_STORAGE_KEY = 'mhkn_hse_data_source_v1';
export const DATA_SOURCE_CHANGED_EVENT = 'mhkn-hse-data-source-changed';

export type DataSourceMap = Record<DataModuleGroup, DataSourceKind>;

export function defaultDataSources(): DataSourceMap {
  return {
    insiden: 'lokal',
    ronde: 'lokal',
    ceklis: 'lokal',
    tenant: 'lokal',
    logbook: 'lokal',
    penilaian: 'lokal',
    komiteK3: 'lokal',
    antrean: 'lokal',
    pengaturan: 'lokal',
    peminjaman: 'lokal',
    izinKerja: 'lokal',
    proteksiLain: 'lokal',
    kedaruratan: 'lokal',
    arsip: 'lokal',
    recordLain: 'lokal',
  };
}

export function loadDataSources(): DataSourceMap {
  const defaults = defaultDataSources();
  try {
    const raw = window.localStorage.getItem(DATA_SOURCE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    const result = { ...defaults };
    for (const group of DATA_MODULE_GROUPS) {
      const value = parsed[group.id];
      if (value === 'lokal' || value === 'sheets') result[group.id] = value;
    }
    return result;
  } catch {
    return defaults;
  }
}

export function saveDataSources(sources: DataSourceMap): void {
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(DATA_SOURCE_STORAGE_KEY, JSON.stringify(sources));
  } catch {
    // Penyimpanan penuh/tidak tersedia: saklar kembali ke bawaan lokal.
  }
  window.dispatchEvent(new Event(DATA_SOURCE_CHANGED_EVENT));
}

export function getDataSource(group: DataModuleGroup): DataSourceKind {
  return loadDataSources()[group];
}

export function isSheetsSource(group: DataModuleGroup): boolean {
  return getDataSource(group) === 'sheets';
}
