import type { AparMonthKey } from '../types/hse';

/**
 * Aturan kunci ceklis bulanan:
 * pengisian/edit ceklis untuk suatu periode bulan hanya aktif bila hari ini
 * (tanggal Asia/Jakarta) adalah tanggal 1 DAN periode yang dipilih adalah
 * bulan berjalan. Di luar itu periode terkunci read-only; periode yang belum
 * terisi ditampilkan dengan keterangan "Tidak diisi".
 */

export const MONTHLY_NOT_FILLED_LABEL = 'Tidak diisi';

export const MONTHLY_LOCK_MESSAGE_NOT_FILLED =
  'Pengisian ceklis bulanan hanya dapat dilakukan pada tanggal 1. Periode ini tidak diisi.';

export const MONTHLY_LOCK_MESSAGE_FILLED =
  'Periode ini sudah terisi dan terkunci; pengisian ceklis bulanan hanya dapat dilakukan pada tanggal 1.';

export type MonthlyPeriodLockReason = 'open' | 'past' | 'future' | 'not_first_day';

export interface MonthlyPeriodLockState {
  locked: boolean;
  isCurrentPeriod: boolean;
  reason: MonthlyPeriodLockReason;
}

const APAR_MONTH_KEY_ORDER: AparMonthKey[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/** Indeks bulan 0-11 untuk kunci bulan kartu ceklis (Jan..Des). */
export function aparMonthKeyToIndex(monthKey: AparMonthKey): number {
  const idx = APAR_MONTH_KEY_ORDER.indexOf(monthKey);
  return idx >= 0 ? idx : 0;
}

/** Bagian tanggal (tahun, bulan 0-11, tanggal) menurut zona Asia/Jakarta. */
export function getJakartaDateParts(now: Date = new Date()): {
  year: number;
  monthIndex: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return { year: now.getFullYear(), monthIndex: now.getMonth(), day: now.getDate() };
  }
  return { year, monthIndex: month - 1, day };
}

/**
 * Status kunci suatu periode bulan (year + monthIndex 0-11).
 * Terbuka hanya bila periode adalah bulan berjalan Asia/Jakarta dan hari ini tanggal 1.
 */
export function getMonthlyPeriodLockState(
  year: number,
  monthIndex: number,
  now: Date = new Date()
): MonthlyPeriodLockState {
  const today = getJakartaDateParts(now);
  const periodValue = year * 12 + monthIndex;
  const currentValue = today.year * 12 + today.monthIndex;
  const isCurrentPeriod = periodValue === currentValue;
  if (periodValue < currentValue) {
    return { locked: true, isCurrentPeriod: false, reason: 'past' };
  }
  if (periodValue > currentValue) {
    return { locked: true, isCurrentPeriod: false, reason: 'future' };
  }
  if (today.day !== 1) {
    return { locked: true, isCurrentPeriod: true, reason: 'not_first_day' };
  }
  return { locked: false, isCurrentPeriod: true, reason: 'open' };
}

/** Teks penjelasan untuk form terkunci, sesuai status terisi periode. */
export function getMonthlyLockMessage(lock: MonthlyPeriodLockState, filled: boolean): string {
  if (!lock.locked) return '';
  return filled ? MONTHLY_LOCK_MESSAGE_FILLED : MONTHLY_LOCK_MESSAGE_NOT_FILLED;
}

const MONTHLY_CHECK_FIELDS = [
  'pinPengaman',
  'valve',
  'handle',
  'pressure',
  'tabung',
  'hose',
  'nozzle',
  'roda',
  'itemNormal',
  'lampuIndikator',
  'pullPushButton',
  'phoneJack',
  'hornSirene',
  'hoseSelang',
] as const;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Menentukan apakah entri inspeksi bulanan tersimpan sudah "terisi".
 * - Kartu itemChecks (Kotak P3K / Kotak K3): ada tanda cek non-kosong,
 *   tanda tangan, atau bukti simpan (updatedAt).
 * - Kartu APAR / Hydrant: ada tanggal inspeksi dan nilai cek komponen.
 * Entri yang tidak ada / kosong dianggap belum terisi ("Tidak diisi").
 */
export function isMonthlyEntryFilled(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false;
  const e = entry as Record<string, unknown>;

  const itemChecks = e.itemChecks;
  if (itemChecks && typeof itemChecks === 'object') {
    if (Object.values(itemChecks as Record<string, unknown>).some(isNonEmptyString)) {
      return true;
    }
  }

  if (isNonEmptyString(e.signatureDataUrl) || isNonEmptyString(e.evidencePhotoUrl)) {
    return true;
  }

  const dateValue = e.tanggalInspeksi ?? e.tanggalDiperiksa ?? e.tanggal;
  const hasDate = isNonEmptyString(dateValue);
  if (!hasDate) return false;

  if (MONTHLY_CHECK_FIELDS.some((field) => isNonEmptyString(e[field]))) {
    return true;
  }

  return isNonEmptyString(e.updatedAt);
}
