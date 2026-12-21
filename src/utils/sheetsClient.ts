/**
 * Klien pintu data Google Sheets + Drive — Tahap 0 persiapan
 * pindah penyimpanan (keputusan pengguna 2026-12-21).
 *
 * Modul ini kelak memanggil Apps Script Web App milik akun Google
 * HSE untuk membaca/menulis baris Sheets dan mengunggah berkas ke
 * Drive. Alamat Apps Script dan kunci rahasianya TIDAK ditanam di
 * kode: keduanya diisi Admin HSE lewat Kontrol Pengguna dan
 * tersimpan lokal di perangkat ini.
 *
 * Pada Tahap 0 belum ada modul yang memakai klien ini untuk data
 * live; fungsi-fungsinya disiapkan dan dijaga saklar sumber data
 * (lihat dataSource.ts) agar modul hanya beralih ke Sheets sesudah
 * Apps Script terpasang dan teruji.
 *
 * Kompresi foto sebelum unggah (pengaturan resmi):
 * - Foto temuan/dokumentasi : maks ±1600 px, kualitas JPEG ±0,78
 * - Foto dokumen (teks terbaca): maks ±2000 px, kualitas ±0,90
 * - Tanda tangan digital    : PNG utuh, tanpa kompresi lossy
 */

import { compressImageFileToDataUrl } from './imageCompression';
import { isSheetsSource, type DataModuleGroup } from './dataSource';

export interface SheetsSettings {
  /** Alamat Web App Apps Script (berakhiran /exec). */
  appsScriptUrl: string;
  /** Kunci rahasia bersama dengan Apps Script (Script Properties HSE_SECRET). */
  secretKey: string;
}

export const SHEETS_SETTINGS_STORAGE_KEY = 'mhkn_hse_sheets_settings_v1';
export const SHEETS_SETTINGS_CHANGED_EVENT = 'mhkn-hse-sheets-settings-changed';

export function loadSheetsSettings(): SheetsSettings {
  try {
    const raw = window.localStorage.getItem(SHEETS_SETTINGS_STORAGE_KEY);
    if (!raw) return { appsScriptUrl: '', secretKey: '' };
    const parsed = JSON.parse(raw) as Partial<SheetsSettings>;
    return {
      appsScriptUrl: typeof parsed.appsScriptUrl === 'string' ? parsed.appsScriptUrl : '',
      secretKey: typeof parsed.secretKey === 'string' ? parsed.secretKey : '',
    };
  } catch {
    return { appsScriptUrl: '', secretKey: '' };
  }
}

export function saveSheetsSettings(settings: SheetsSettings): void {
  try {
    window.localStorage.setItem(
      SHEETS_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        appsScriptUrl: settings.appsScriptUrl.trim(),
        secretKey: settings.secretKey.trim(),
      })
    );
  } catch {
    // Penyimpanan penuh/tidak tersedia: pengaturan tidak tersimpan.
  }
  window.dispatchEvent(new Event(SHEETS_SETTINGS_CHANGED_EVENT));
}

export function isSheetsConfigured(settings?: SheetsSettings): boolean {
  const current = settings ?? loadSheetsSettings();
  return current.appsScriptUrl.trim().length > 0 && current.secretKey.trim().length > 0;
}

export interface SheetsResponse<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function callAppsScript<T = unknown>(payload: Record<string, unknown>): Promise<SheetsResponse<T>> {
  const settings = loadSheetsSettings();
  if (!isSheetsConfigured(settings)) {
    throw new Error(
      'Sambungan Google Sheets belum diatur. Admin HSE perlu mengisi alamat Apps Script dan kuncinya di Kontrol Pengguna.'
    );
  }
  const response = await fetch(settings.appsScriptUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: settings.secretKey.trim(), ...payload }),
  });
  if (!response.ok) {
    throw new Error(`Apps Script membalas ${response.status}. Periksa alamat Web App dan kuncinya.`);
  }
  const result = (await response.json()) as SheetsResponse<T>;
  if (!result.ok) {
    throw new Error(result.error || 'Apps Script menolak permintaan.');
  }
  return result;
}

function requireSheetsSource(group: DataModuleGroup): void {
  if (!isSheetsSource(group)) {
    throw new Error(
      'Modul ini masih memakai sumber data lokal. Alihkan saklarnya ke Sheets di Kontrol Pengguna sesudah Apps Script teruji.'
    );
  }
}

/** Uji sambungan ke Apps Script (dipakai tombol "Uji Sambungan"). */
export async function sheetsPing(): Promise<{ spreadsheetName?: string }> {
  const result = await callAppsScript<{ spreadsheetName?: string }>({ action: 'ping' });
  return result.data ?? {};
}

/** Baca seluruh baris sebuah tab sebagai daftar objek kolom→nilai. */
export async function sheetsReadRows(
  group: DataModuleGroup,
  tab: string
): Promise<Array<Record<string, string>>> {
  requireSheetsSource(group);
  const result = await callAppsScript<Array<Record<string, string>>>({ action: 'read', tab });
  return result.data ?? [];
}

/** Tambah satu baris ke tab (tab dibuat otomatis bila belum ada). */
export async function sheetsAppendRow(
  group: DataModuleGroup,
  tab: string,
  row: Record<string, string | number>
): Promise<void> {
  requireSheetsSource(group);
  await callAppsScript({ action: 'append', tab, row });
}

/** Tulis baris berdasarkan kolom id: perbarui bila id sudah ada, tambah bila belum. */
export async function sheetsUpsertRow(
  group: DataModuleGroup,
  tab: string,
  row: Record<string, string | number>
): Promise<void> {
  requireSheetsSource(group);
  await callAppsScript({ action: 'upsert', tab, row });
}

export type SheetsUploadKind = 'foto' | 'dokumen' | 'tandaTangan';

export const SHEETS_COMPRESSION: Record<
  SheetsUploadKind,
  { maxDim: number; quality: number; label: string }
> = {
  foto: { maxDim: 1600, quality: 0.78, label: 'Foto temuan/dokumentasi: maks ±1600 px, kualitas ±78%' },
  dokumen: { maxDim: 2000, quality: 0.9, label: 'Foto dokumen: maks ±2000 px, kualitas ±90% agar teks terbaca' },
  tandaTangan: { maxDim: 0, quality: 1, label: 'Tanda tangan digital: PNG utuh tanpa kompresi' },
};

function dataUrlToBase64(dataUrl: string): { base64: string; mimeType: string } {
  const match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!match) throw new Error('Format berkas tidak dikenali untuk diunggah.');
  return { mimeType: match[1], base64: match[2] };
}

/**
 * Unggah foto/berkas ke Google Drive lewat Apps Script.
 * Foto dikompresi dulu di perangkat sesuai jenisnya; tanda tangan
 * digital diteruskan utuh sebagai PNG (berikan dataUrl PNG).
 */
export async function sheetsUploadFile(
  group: DataModuleGroup,
  options: {
    kind: SheetsUploadKind;
    folder: string;
    fileName: string;
    file?: File;
    dataUrl?: string;
  }
): Promise<{ fileId: string; url: string }> {
  requireSheetsSource(group);
  let dataUrl = options.dataUrl ?? '';
  if (options.file) {
    if (options.kind === 'tandaTangan') {
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca berkas tanda tangan.'));
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(options.file as File);
      });
    } else {
      const preset = SHEETS_COMPRESSION[options.kind];
      dataUrl = await compressImageFileToDataUrl(options.file, {
        maxDim: preset.maxDim,
        quality: preset.quality,
      });
    }
  }
  if (!dataUrl) throw new Error('Tidak ada berkas yang diunggah.');
  const { base64, mimeType } = dataUrlToBase64(dataUrl);
  const result = await callAppsScript<{ fileId: string; url: string }>({
    action: 'upload',
    file: { name: options.fileName, mimeType, base64, folder: options.folder },
  });
  if (!result.data) throw new Error('Apps Script tidak mengembalikan tautan berkas.');
  return result.data;
}
