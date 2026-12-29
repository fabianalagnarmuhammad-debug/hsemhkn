/**
 * Saringan Tahun + Bulan bersama untuk daftar data HSE dan Lingkungan.
 *
 * Melengkapi src/utils/yearOptions.ts (yang hanya menangani tahun) dengan
 * pengambilan bulan dari berbagai format tanggal aplikasi dan pencocokan
 * gabungan tahun+bulan. Saringan ini hanya menyaring tampilan daftar;
 * data dan ekspor tidak berubah.
 */
import { extractYear } from './yearOptions';

export type MonthFilterValue = 'SEMUA' | string; // 'SEMUA' atau '01'..'12'

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const MONTH_OPTIONS: { value: string; label: string }[] = MONTH_NAMES_ID.map(
  (label, idx) => ({ value: String(idx + 1).padStart(2, '0'), label })
);

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  januari: 1,
  jan: 1,
  january: 1,
  februari: 2,
  feb: 2,
  february: 2,
  maret: 3,
  mar: 3,
  march: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  june: 6,
  juli: 7,
  jul: 7,
  july: 7,
  agustus: 8,
  agu: 8,
  ags: 8,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
  december: 12,
  dec: 12,
};

function padMonth(m: number): string | null {
  if (!Number.isFinite(m) || m < 1 || m > 12) return null;
  return String(m).padStart(2, '0');
}

/**
 * Ambil bulan ('01'..'12') dari berbagai format tanggal aplikasi:
 * ISO `2026-08-03`, periode `2026-08`, `3/12/2029`, label `NOVEMBER 2026`,
 * atau `12 November 2026`. Mengembalikan null bila tidak ditemukan.
 */
export function extractMonth(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return null;
  const text = String(value).trim();
  if (!text) return null;
  const iso = text.match(/\b20\d{2}-(\d{2})-\d{2}/);
  if (iso) return padMonth(Number(iso[1]));
  const isoPeriod = text.match(/\b20\d{2}-(\d{2})\b/);
  if (isoPeriod) return padMonth(Number(isoPeriod[1]));
  const slash = text.match(/\b\d{1,2}\/(\d{1,2})\/20\d{2}\b/);
  if (slash) return padMonth(Number(slash[1]));
  const named = text
    .toLowerCase()
    .match(
      /\b(januari|january|jan|februari|february|feb|maret|march|mar|april|apr|mei|may|juni|june|jun|juli|july|jul|agustus|august|agu|ags|aug|september|sept|sep|oktober|october|okt|oct|november|nov|desember|december|des|dec)\b/
    );
  if (named) return padMonth(MONTH_NAME_TO_INDEX[named[1]] ?? 0);
  return null;
}

export interface YearMonthParts {
  year: number | null;
  month: string | null;
}

export function extractYearMonth(
  value: string | number | null | undefined
): YearMonthParts {
  return { year: extractYear(value), month: extractMonth(value) };
}

/**
 * Cocokkan satu nilai tanggal dengan saringan tahun+bulan.
 * Tahun 'SEMUA'/'ALL'/'' dan bulan 'SEMUA'/'ALL'/'' berarti tidak menyaring.
 * Nilai tanpa tahun/bulan yang dapat dibaca tidak cocok bila saringan
 * tahun/bulan tertentu dipilih.
 */
export function matchesYearMonth(
  value: string | number | null | undefined,
  yearFilter: string,
  monthFilter: string
): boolean {
  const yearActive = yearFilter !== 'SEMUA' && yearFilter !== 'ALL' && yearFilter !== '';
  const monthActive =
    monthFilter !== 'SEMUA' && monthFilter !== 'ALL' && monthFilter !== '';
  if (!yearActive && !monthActive) return true;
  const { year, month } = extractYearMonth(value);
  if (yearActive) {
    const target = Number(yearFilter);
    if (!Number.isFinite(target)) return true;
    if (year !== target) return false;
  }
  if (monthActive) {
    const target = padMonth(Number(monthFilter));
    if (!target) return true;
    if (month !== target) return false;
  }
  return true;
}

/** Saring daftar bertanggal apa pun berdasarkan tahun+bulan. */
export function filterByYearMonth<T>(
  items: T[],
  yearFilter: string,
  monthFilter: string,
  getDate: (item: T) => string | number | null | undefined
): T[] {
  const yearActive = yearFilter !== 'SEMUA' && yearFilter !== 'ALL' && yearFilter !== '';
  const monthActive =
    monthFilter !== 'SEMUA' && monthFilter !== 'ALL' && monthFilter !== '';
  if (!yearActive && !monthActive) return items;
  return items.filter((item) => matchesYearMonth(getDate(item), yearFilter, monthFilter));
}

export function monthFilterLabel(monthFilter: string): string {
  if (monthFilter === 'SEMUA' || monthFilter === 'ALL' || monthFilter === '') {
    return 'Semua Bulan';
  }
  const idx = Number(monthFilter) - 1;
  return MONTH_NAMES_ID[idx] ?? 'Semua Bulan';
}
