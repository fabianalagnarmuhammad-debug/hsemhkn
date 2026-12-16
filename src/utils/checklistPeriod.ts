import type { AparMonthKey } from '../types/hse';

export const CHECKLIST_MONTH_NAMES_ID: string[] = [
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
];

export const APAR_MONTH_FULL_LABEL: Record<AparMonthKey, string> = {
  Jan: 'Januari',
  Feb: 'Februari',
  Mar: 'Maret',
  Apr: 'April',
  Mei: 'Mei',
  Jun: 'Juni',
  Jul: 'Juli',
  Agu: 'Agustus',
  Sep: 'September',
  Okt: 'Oktober',
  Nov: 'November',
  Des: 'Desember',
};

/**
 * Generates dynamic checklist year options (auto-expanding as new calendar years arrive).
 */
export function getDynamicChecklistYears(extraYears: number[] = []): number[] {
  const currentYear = new Date().getFullYear();
  const minYear = 2025;
  const maxYear = Math.max(currentYear + 1, 2027);
  const yearSet = new Set<number>();
  for (let y = minYear; y <= maxYear; y += 1) {
    yearSet.add(y);
  }
  for (const extra of extraYears) {
    if (Number.isFinite(extra) && extra >= 2020 && extra <= 2100) {
      yearSet.add(extra);
    }
  }
  return Array.from(yearSet).sort((a, b) => b - a);
}

/**
 * Updates the YYYY portion of an ISO date string (YYYY-MM-DD) while keeping MM-DD intact.
 */
export function replaceIsoDateYear(isoDate: string, targetYear: number): string {
  const today = new Date().toISOString().slice(0, 10);
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : today;
  return `${targetYear}${base.slice(4)}`;
}

/**
 * Updates the MM (1-12) portion of an ISO date string (YYYY-MM-DD) while clamping day to valid range.
 */
export function replaceIsoDateYearMonth(
  isoDate: string,
  targetYear: number,
  monthIndexZeroBased: number
): string {
  const today = new Date();
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : today.toISOString().slice(0, 10);
  const dayRaw = Number(base.slice(8, 10)) || 1;
  const maxDay = new Date(targetYear, monthIndexZeroBased + 1, 0).getDate();
  const clampedDay = String(Math.min(dayRaw, maxDay)).padStart(2, '0');
  const mm = String(monthIndexZeroBased + 1).padStart(2, '0');
  return `${targetYear}-${mm}-${clampedDay}`;
}

/**
 * Updates the year portion of DD/MM/YYYY or DD/MM/YY Indonesian short inspection dates.
 */
export function replaceShortDateYear(shortDate: string, targetYear: number): string {
  const trimmed = (shortDate || '').trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [d, m] = trimmed.split('/');
    return `${d}/${m}/${targetYear}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{2}$/.test(trimmed)) {
    const [d, m] = trimmed.split('/');
    return `${d}/${m}/${String(targetYear).slice(-2)}`;
  }
  return trimmed;
}

/**
 * Parses a "Bulan YYYY" string (e.g. "Desember 2026") into month name & year.
 */
export function parseMonthYearId(value?: string): { monthName: string; year: number } {
  const now = new Date();
  const fallbackMonth = CHECKLIST_MONTH_NAMES_ID[now.getMonth()] || 'Januari';
  const fallbackYear = now.getFullYear();
  if (!value) return { monthName: fallbackMonth, year: fallbackYear };

  const trimmed = value.trim();
  const yearMatch = trimmed.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : fallbackYear;

  const lower = trimmed.toLowerCase();
  const matchedMonth = CHECKLIST_MONTH_NAMES_ID.find(
    (m) => lower.includes(m.toLowerCase()) || lower.includes(m.slice(0, 3).toLowerCase())
  );

  return {
    monthName: matchedMonth || fallbackMonth,
    year,
  };
}
