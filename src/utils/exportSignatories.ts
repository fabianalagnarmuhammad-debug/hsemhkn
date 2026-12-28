/**
 * Daftar pilihan penandatangan dokumen ekspor.
 *
 * Keputusan pengguna (2026-12-22): saat ekspor, penandatangan dapat
 * dipilih dari daftar pilihan; daftar pilihannya (nama + jabatan)
 * hanya dapat diatur dan diinput di Kontrol Pengguna oleh Admin —
 * bukan dari halaman modul.
 *
 * Susunan penandatangan resmi tiap dokumen tetap menjadi bawaan:
 * langkah ekspor menawarkan "Bawaan dokumen" untuk tiap peran, dan
 * pilihan lain hanya mengganti nama + jabatan pada peran itu untuk
 * ekspor tersebut. Saat saklar Pengaturan & Data Induk = Sheets
 * (Kontrol Pengguna), daftar ini tersinkron ke Google Sheets
 * lewat pengaturanSheets.ts; saat saklar = Lokal, daftar tetap
 * per perangkat/browser ini.
 */

import { queuePengaturanSync } from './pengaturanSheets';
import { getCurrentAccessRole, isFullAccess } from './authAccess';

export interface ExportSignatoryOption {
  id: string;
  name: string;
  title: string;
}

/** Satu peran penandatangan pada dokumen yang akan diekspor. */
export interface ExportSignatorySlot {
  /** Label peran, mis. "Dibuat Oleh". */
  roleLabel: string;
  /** Nama bawaan dokumen untuk peran ini. */
  defaultName: string;
  /** Jabatan bawaan dokumen untuk peran ini. */
  defaultTitle: string;
}

/** Penandatangan terpilih untuk satu peran pada satu ekspor. */
export interface ChosenExportSignatory {
  roleLabel: string;
  name: string;
  title: string;
}

const OPTIONS_KEY = 'mhkn_hse_export_signatory_options_v1';
export const EXPORT_SIGNATORY_OPTIONS_CHANGED_EVENT =
  'mhkn:export-signatory-options-changed';

/**
 * Pilihan awal: pejabat yang sudah menjadi penandatangan resmi
 * dokumen ekspor (HVA/HSI/umum) dan penandatangan Ronde Fasilitas.
 * Admin dapat menambah, mengubah, atau menghapusnya di Kontrol
 * Pengguna; susunan bawaan tiap dokumen tidak berubah karenanya.
 */
export const DEFAULT_EXPORT_SIGNATORY_OPTIONS: ExportSignatoryOption[] = [
  { id: 'dedi-handoko', name: 'Dedi Handoko', title: 'Unit Head HSE' },
  { id: 'suwari', name: 'Suwari', title: 'Kadept FMS-GA' },
  { id: 'dwi-novrita-maulidia', name: 'Dwi Novrita Maulidia', title: 'Kadept PSQRM' },
  {
    id: 'daesy-sugesty-muktiyani',
    name: 'dr. Deasy Sugesty Muktiyani, MARS',
    title: 'Hospital Director',
  },
  { id: 'selamet-efendi', name: 'Selamet Efendi', title: 'Unit Head FMS' },
  { id: 'uly-puspita-sari', name: 'Uly Puspita Sari', title: 'Unit Head GA' },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadExportSignatoryOptions(): ExportSignatoryOption[] {
  const stored = readJson<ExportSignatoryOption[] | null>(OPTIONS_KEY, null);
  if (Array.isArray(stored)) {
    return stored.filter(
      (o) => o && typeof o.id === 'string' && typeof o.name === 'string'
    );
  }
  return DEFAULT_EXPORT_SIGNATORY_OPTIONS;
}

export function saveExportSignatoryOptions(
  options: ExportSignatoryOption[]
): void {
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    /* penyimpanan penuh: daftar tetap berjalan dalam sesi ini */
  }
  window.dispatchEvent(new CustomEvent(EXPORT_SIGNATORY_OPTIONS_CHANGED_EVENT));
  // Saklar pengaturan = Sheets: dorong selisihnya ke Sheets
  // (dijadwalkan pengaturanSheets). Saklar Lokal: tidak
  // melakukan apa pun.
  queuePengaturanSync();
}
