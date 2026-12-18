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

/** Jabatan resmi penandatangan DiReview (Dwi Novrita Maulidia) sejak revisi 2026-12-18. */
export const KADEPT_PSQRM_TITLE = 'Kadept PSQRM';

/**
 * Petakan jabatan lama "Kadept Manajemen Resiko/Risiko Mutu" ke jabatan
 * resmi baru "Kadept PSQRM". Dipakai saat membaca data tersimpan (workbook
 * HSI/HVA lama) dan saat menyimpan lembar pengesahan, agar teks jabatan
 * lama tidak lagi tampil di layar maupun hasil ekspor. Jabatan lain
 * dikembalikan apa adanya.
 */
export function normalizeOfficialSignatoryTitle(title: string): string {
  const value = title || '';
  // Jabatan lama Bahasa Indonesia dan padanan Inggrisnya pada dokumen
  // resmi FSRA ("Quality Risk Management Dept Head") sama-sama dipetakan
  // ke jabatan resmi baru.
  return /kadept\s+manajemen\s+r[ei]siko\s+mutu/i.test(value) ||
    /quality\s+risk\s+management\s+dept\s+head/i.test(value)
    ? KADEPT_PSQRM_TITLE
    : title;
}

/**
 * Nama penandatangan DiReview ditampilkan tanpa gelar:
 * "Dwi Novrita Maulidia" (varian bergelar pada dokumen lama dipetakan).
 */
export function normalizeSignatoryName(name: string): string {
  return /dwi\s+novrita\s+maulidia/i.test(name || '')
    ? 'Dwi Novrita Maulidia'
    : name;
}

/** Normalisasi jabatan seluruh penandatangan (salinan baru, data asal tidak diubah). */
export function normalizeSignatoryTitles<T extends { title: string; name?: string }>(
  signatories: T[]
): T[] {
  return (signatories ?? []).map((s) => ({
    ...s,
    title: normalizeOfficialSignatoryTitle(s.title ?? ''),
    ...(typeof s.name === 'string' ? { name: normalizeSignatoryName(s.name) } : {}),
  }));
}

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
