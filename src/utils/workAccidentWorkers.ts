import {
  WORK_ACCIDENT_2026_TOTAL_WORKERS,
  WORK_ACCIDENT_2026_YEAR,
} from '../data/workAccident2026Seed';

/**
 * Jumlah pekerja per bulan untuk statistik kecelakaan kerja (P2K3 — Komite K3).
 *
 * Data disimpan di dalam store lokal utama (`mhkn_hse_portal_store_v1`)
 * pada field `workAccidentWorkersByYear`, sehingga ikut tercadangkan oleh
 * fitur cadangan lokal yang hanya mencakup kunci store tersebut.
 * Bentuk: { "2026": [504, 504, ...] } — 12 angka untuk Januari–Desember.
 */

export const WORK_ACCIDENT_STORE_STORAGE_KEY = 'mhkn_hse_portal_store_v1';

export const DEFAULT_WORK_ACCIDENT_WORKERS = WORK_ACCIDENT_2026_TOTAL_WORKERS;

export const MIN_WORK_ACCIDENT_YEAR = 2000;
export const MAX_WORK_ACCIDENT_YEAR = 2100;
export const MAX_WORK_ACCIDENT_WORKERS = 100000;

export function isValidWorkAccidentYear(year: unknown): year is number {
  return (
    typeof year === 'number' &&
    Number.isInteger(year) &&
    year >= MIN_WORK_ACCIDENT_YEAR &&
    year <= MAX_WORK_ACCIDENT_YEAR
  );
}

export function isValidWorkersCount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_WORK_ACCIDENT_WORKERS
  );
}

/**
 * Normalisasi nilai apa pun menjadi array 12 jumlah pekerja (Jan–Des).
 * Entri yang tidak valid (bukan bilangan bulat >= 1) diganti nilai bawaan.
 */
export function normalizeWorkersByMonth(
  value: unknown,
  fallback: number = DEFAULT_WORK_ACCIDENT_WORKERS
): number[] {
  const safeFallback = isValidWorkersCount(fallback)
    ? fallback
    : DEFAULT_WORK_ACCIDENT_WORKERS;
  const source = Array.isArray(value) ? value : [];
  return Array.from({ length: 12 }, (_, idx) => {
    const entry = source[idx];
    return isValidWorkersCount(entry) ? entry : safeFallback;
  });
}

/**
 * Normalisasi peta tahun -> jumlah pekerja per bulan dari data tersimpan.
 * Tahun yang tidak masuk akal dibuang; tiap tahun dinormalisasi 12 bulan.
 */
export function normalizeWorkersByYear(
  value: unknown
): Record<string, number[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, number[]> = {};
  for (const [yearKey, monthValues] of Object.entries(
    value as Record<string, unknown>
  )) {
    const year = Number(yearKey);
    if (!isValidWorkAccidentYear(year)) continue;
    result[String(year)] = normalizeWorkersByMonth(monthValues);
  }
  return result;
}

/** Basis tahunan: rata-rata jumlah pekerja 12 bulan, dibulatkan. */
export function averageWorkers(workersByMonth: number[]): number {
  const normalized = normalizeWorkersByMonth(workersByMonth);
  const sum = normalized.reduce((acc, n) => acc + n, 0);
  return Math.max(1, Math.round(sum / 12));
}

/**
 * Baca peta jumlah pekerja per tahun langsung dari store lokal (sinkron).
 * Aman dipanggil di luar React (mis. ekspor laporan); mengembalikan {}
 * bila store belum ada / tidak terbaca.
 */
export function readWorkAccidentWorkersMap(): Record<string, number[]> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(WORK_ACCIDENT_STORE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      workAccidentWorkersByYear?: unknown;
    } | null;
    return normalizeWorkersByYear(parsed?.workAccidentWorkersByYear);
  } catch {
    return {};
  }
}

/**
 * Jumlah pekerja 12 bulan untuk satu tahun dari store lokal (sinkron).
 * Tahun yang belum diatur memakai nilai bawaan 504 pekerja per bulan.
 */
export function readWorkAccidentWorkers(
  year: number = WORK_ACCIDENT_2026_YEAR
): number[] {
  const map = readWorkAccidentWorkersMap();
  return normalizeWorkersByMonth(map[String(year)]);
}
