/**
 * Jabatan penandatangan/paraf pada form checklist.
 *
 * Nama penandatangan sudah dapat diubah pada form checklist; jabatan kini
 * juga dapat diketik/diubah dan tersimpan bersama data checklist
 * (field `inspectorTitle` / `pemeriksaTitle` / field jabatan per
 * penandatangan). Data lama tanpa field jabatan memakai jabatan bawaan
 * yang selama ini tampil pada checklist terkait.
 */

export const DEFAULT_INSPECTOR_TITLE = 'Petugas Pemeriksa';
export const DEFAULT_KOTAK_K3_INSPECTOR_TITLE = 'Petugas Pemeriksa Kotak Emergency';
export const DEFAULT_KEPALA_UNIT_RUANGAN_TITLE = 'Kepala Unit Ruangan';
export const DEFAULT_UNIT_HEAD_HSE_TITLE = 'Unit Head HSE';

/** Jabatan tampil: nilai tersimpan bila ada, selain itu jabatan bawaan. */
export function signerTitleOrDefault(
  title: string | undefined | null,
  fallbackTitle: string = DEFAULT_INSPECTOR_TITLE
): string {
  const trimmed = (title || '').trim();
  return trimmed || fallbackTitle;
}

/** Label penandatangan "Nama — Jabatan" untuk tampilan hasil & ekspor. */
export function signerLabel(
  name: string | undefined | null,
  title: string | undefined | null,
  fallbackTitle: string = DEFAULT_INSPECTOR_TITLE
): string {
  const cleanName = (name || '').trim();
  if (!cleanName) return '-';
  return `${cleanName} — ${signerTitleOrDefault(title, fallbackTitle)}`;
}
