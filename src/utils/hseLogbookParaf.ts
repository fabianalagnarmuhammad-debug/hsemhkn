/**
 * Paraf HSE pada entri logbook (Logbook Limbah B3 & Logbook Sampah Domestik).
 *
 * Setelah petugas TPS selesai menginput entri logbook, HSE (sesi Admin HSE
 * lokal) dapat memberi paraf langsung pada entri tersebut. Paraf memuat:
 * - gambar paraf (data URL hasil goresan),
 * - nama penandatangan (dapat diedit),
 * - jabatan penandatangan (dapat diedit; bawaan "Unit Head HSE"),
 * - tanggal/waktu paraf (ISO 8601, terisi otomatis saat paraf disimpan).
 *
 * Field tersimpan bersama entri logbook di store lokal
 * (`mhkn_hse_portal_store_v1`), sehingga ikut tercadangkan oleh cadangan
 * lokal (localBackup menyimpan seluruh store sebagai satu payload JSON,
 * tanpa daftar field) dan ikut terbaca ulang saat aplikasi dimuat.
 * Entri lama tanpa field paraf tetap tampil normal sebagai
 * "Belum diparaf HSE".
 */
import type { LogbookHseParaf } from '../types/hse';
import { DEFAULT_UNIT_HEAD_HSE_TITLE, signerLabel } from './signerTitles';

/** Field paraf HSE yang menempel pada entri logbook B3 & sampah domestik. */
export type LogbookHseParafFields = LogbookHseParaf;

/** Payload paraf HSE yang dikirim ke endpoint lokal. */
export interface HseParafPayload {
  hseParaf: string;
  hseParafName: string;
  hseParafTitle: string;
  hseParafAt: string;
}

export const DEFAULT_HSE_PARAF_TITLE = DEFAULT_UNIT_HEAD_HSE_TITLE;

/** True bila entri sudah memiliki paraf HSE (gambar paraf atau waktu paraf). */
export function hasHseParaf(entry: LogbookHseParafFields | null | undefined): boolean {
  if (!entry) return false;
  return Boolean(
    (typeof entry.hseParaf === 'string' && entry.hseParaf.startsWith('data:image/')) ||
      (typeof entry.hseParafAt === 'string' && entry.hseParafAt.trim())
  );
}

/** Label status paraf untuk tampilan & ekspor. */
export function hseParafStatusLabel(
  entry: LogbookHseParafFields | null | undefined
): 'Terparaf HSE' | 'Belum diparaf HSE' {
  return hasHseParaf(entry) ? 'Terparaf HSE' : 'Belum diparaf HSE';
}

/** Label penandatangan "Nama — Jabatan" (jabatan bawaan Unit Head HSE). */
export function hseParafSignerLabel(
  entry: LogbookHseParafFields | null | undefined
): string {
  if (!entry) return '-';
  return signerLabel(entry.hseParafName, entry.hseParafTitle, DEFAULT_HSE_PARAF_TITLE);
}

/** Tanggal paraf tampil "18 Desember 2026" (kosong bila belum diparaf). */
export function formatHseParafDate(
  entry: LogbookHseParafFields | null | undefined
): string {
  const raw = entry?.hseParafAt?.trim();
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Tanggal + jam paraf tampil "18 Desember 2026 pukul 15.16" (id-ID). */
export function formatHseParafDateTime(
  entry: LogbookHseParafFields | null | undefined
): string {
  const raw = entry?.hseParafAt?.trim();
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Nilai kolom ekspor paraf HSE untuk satu entri logbook.
 * Kunci hasil sengaja tidak memakai kata "paraf" agar tidak tersaring
 * pola pengecualian field berkas digital pada objectsToSheet
 * (exportAllData melewati kunci yang cocok /paraf/i).
 */
export function hseParafExportValues(
  entry: LogbookHseParafFields | null | undefined
): {
  statusTandaTanganHse: string;
  penandatanganHse: string;
  jabatanPenandatanganHse: string;
  tanggalTandaTanganHse: string;
} {
  const signed = hasHseParaf(entry);
  return {
    statusTandaTanganHse: hseParafStatusLabel(entry),
    penandatanganHse: signed ? (entry?.hseParafName?.trim() ?? '') : '',
    jabatanPenandatanganHse: signed
      ? entry?.hseParafTitle?.trim() || DEFAULT_HSE_PARAF_TITLE
      : '',
    tanggalTandaTanganHse: signed ? formatHseParafDate(entry) : '',
  };
}

/** Teks ringkas paraf HSE untuk sel ekspor resmi (kosong bila belum diparaf). */
export function hseParafOfficialCellText(
  entry: LogbookHseParafFields | null | undefined
): string {
  if (!hasHseParaf(entry)) return '';
  const dateText = formatHseParafDate(entry);
  return dateText
    ? `${hseParafSignerLabel(entry)} (${dateText})`
    : hseParafSignerLabel(entry);
}

/**
 * Susun payload paraf HSE dari isian modal. Mengembalikan pesan galat
 * Bahasa Indonesia bila isian belum lengkap.
 */
export function buildHseParafPayload(input: {
  name: string;
  title: string;
  signatureDataUrl: string;
  signedAt?: string;
}): { payload: HseParafPayload } | { error: string } {
  const name = input.name.trim();
  if (!name) {
    return { error: 'Nama penandatangan HSE wajib diisi.' };
  }
  const signature = input.signatureDataUrl.trim();
  if (!signature.startsWith('data:image/')) {
    return { error: 'Goreskan paraf HSE pada kotak paraf terlebih dahulu.' };
  }
  const signedAt = input.signedAt?.trim() || new Date().toISOString();
  if (Number.isNaN(new Date(signedAt).getTime())) {
    return { error: 'Tanggal paraf tidak valid.' };
  }
  return {
    payload: {
      hseParaf: signature,
      hseParafName: name.slice(0, 200),
      hseParafTitle: (input.title.trim() || DEFAULT_HSE_PARAF_TITLE).slice(0, 200),
      hseParafAt: signedAt,
    },
  };
}
