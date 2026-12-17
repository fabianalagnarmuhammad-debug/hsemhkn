/**
 * Sumber rentang tahun bersama untuk seluruh halaman periodik hsemhkn.
 *
 * Rentang: min(tahun data tertua, 2026) s.d. max(tahun berjalan + 10, tahun data terbaru).
 * Contoh pada 2026: 2026–2036. Tahun tanpa data tetap tampil sebagai opsi dan
 * halaman menampilkan keadaan kosong yang wajar (bukan error, bukan data karangan).
 */
import type { HseRecord } from '../types/hse';

export const BASE_YEAR = 2026;
export const FUTURE_YEAR_COUNT = 10;

export type YearFilterValue = 'SEMUA' | number;

export function currentYear(): number {
  return new Date().getFullYear();
}

/** Tahun terakhir pada dropdown: tahun berjalan + 10 (mis. 2026 → 2036). */
export function maxDropdownYear(): number {
  return currentYear() + FUTURE_YEAR_COUNT;
}

function isPlausibleYear(y: unknown): y is number {
  return typeof y === 'number' && Number.isFinite(y) && y >= 2000 && y <= 2100;
}

/**
 * Bangun daftar tahun menurun untuk dropdown.
 * `dataYears` = tahun-tahun yang benar-benar ada pada data halaman.
 */
export function buildYearOptions(
  dataYears: Iterable<number | null | undefined> = []
): number[] {
  let minYear = BASE_YEAR;
  let maxYear = maxDropdownYear();
  for (const y of dataYears) {
    if (!isPlausibleYear(y)) continue;
    if (y < minYear) minYear = y;
    if (y > maxYear) maxYear = y;
  }
  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y -= 1) years.push(y);
  return years;
}

/**
 * Ambil tahun (4 digit) dari berbagai format tanggal yang dipakai aplikasi:
 * ISO `2026-08-03`, datetime ISO, `3/12/2029`, label periode `NOVEMBER 2026`,
 * atau angka tahun langsung. Mengembalikan null bila tidak ditemukan.
 */
export function extractYear(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return isPlausibleYear(value) ? value : null;
  const text = String(value).trim();
  if (!text) return null;
  const iso = text.match(/\b(20\d{2})-\d{2}-\d{2}/);
  if (iso) return Number(iso[1]);
  const slash = text.match(/\b\d{1,2}\/\d{1,2}\/(20\d{2})\b/);
  if (slash) return Number(slash[1]);
  const any = text.match(/\b(20\d{2})\b/);
  if (any) return Number(any[1]);
  return null;
}

/** Tahun sebuah record HSE: dari tanggal record, lalu createdAt, lalu judul/kode. */
export function recordYear(rec: Pick<HseRecord, 'date' | 'createdAt'> &
  Partial<Pick<HseRecord, 'reportTitle' | 'title' | 'subCategory' | 'code'>>): number | null {
  return (
    extractYear(rec.date) ??
    extractYear(rec.createdAt) ??
    extractYear(`${rec.reportTitle ?? ''} ${rec.title ?? ''} ${rec.subCategory ?? ''} ${rec.code ?? ''}`)
  );
}

export function matchesYearFilter(
  year: number | null,
  filter: YearFilterValue | string
): boolean {
  if (filter === 'SEMUA' || filter === 'ALL' || filter === '') return true;
  const target = typeof filter === 'number' ? filter : Number(filter);
  if (!isPlausibleYear(target)) return true;
  return year === target;
}

export function filterRecordsByYear<T extends HseRecord>(
  records: T[],
  filter: YearFilterValue | string
): T[] {
  if (filter === 'SEMUA' || filter === 'ALL' || filter === '') return records;
  return records.filter((r) => matchesYearFilter(recordYear(r), filter));
}

/** Saring daftar bertanggal apa pun berdasarkan fungsi pengambil tahun. */
export function filterByYear<T>(
  items: T[],
  filter: YearFilterValue | string,
  getYear: (item: T) => number | null
): T[] {
  if (filter === 'SEMUA' || filter === 'ALL' || filter === '') return items;
  return items.filter((item) => matchesYearFilter(getYear(item), filter));
}

export function yearFilterLabel(filter: YearFilterValue | string): string {
  if (filter === 'SEMUA' || filter === 'ALL' || filter === '') return 'semua';
  return String(filter);
}

export function yearFilterDisplayLabel(filter: YearFilterValue | string): string {
  if (filter === 'SEMUA' || filter === 'ALL' || filter === '') return 'Semua Tahun';
  return `Tahun ${filter}`;
}

/** Hitung jumlah data per tahun (untuk label opsi dropdown). */
export function countByYear<T>(
  items: T[],
  getYear: (item: T) => number | null
): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const item of items) {
    const y = getYear(item);
    if (y !== null) counts[y] = (counts[y] ?? 0) + 1;
  }
  return counts;
}
