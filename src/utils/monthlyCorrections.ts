import type {
  AparMonthKey,
  MonthlyCorrectionEntry,
  MonthlyCorrectionFormId,
} from '../types/hse';
import type { ExportSheetData } from './exportAllData';
import { aparMonthKeyToIndex } from './monthlyChecklistLock';
import { WORK_ACCIDENT_STORE_STORAGE_KEY } from './workAccidentWorkers';

/**
 * Jejak koreksi Admin HSE untuk ceklis bulanan yang terkunci.
 *
 * Koreksi adalah jalur prosedural di mode lokal: Admin HSE dapat membuka
 * periode terkunci (bukan tanggal 1) dengan alasan tertulis wajib. Setiap
 * penyimpanan dalam mode koreksi menambah satu entri jejak
 * { reason, correctedAt, correctedBy } yang tersimpan di store lokal utama
 * (`mhkn_hse_portal_store_v1`, field `monthlyChecklistCorrections`) sehingga
 * ikut cadangan lokal dan ekspor. Periode masa depan tidak dapat dikoreksi.
 *
 * Kunci penyimpanan: `${formId}:${year}-${month}` dengan month 1-12.
 */

export const MONTHLY_CORRECTION_FORM_IDS: MonthlyCorrectionFormId[] = [
  'apar',
  'hydrant',
  'kotak-p3k',
  'kotak-k3',
  'emergency-call-lift',
];

export const MONTHLY_CORRECTION_FORM_LABELS: Record<MonthlyCorrectionFormId, string> = {
  apar: 'Inspeksi Bulanan APAR',
  hydrant: 'Checklist Bulanan Hydrant',
  'kotak-p3k': 'Ceklis Kotak P3K',
  'kotak-k3': 'Kartu Kotak K3 (Emergency)',
  'emergency-call-lift': 'Ceklist Emergency Call Lift',
};

export const MONTHLY_CORRECTION_MARKER_LABEL = 'Terisi via Koreksi Admin';

const MONTH_NAMES_ID = [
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

const MAX_CORRECTION_REASON_LENGTH = 1000;

export function isMonthlyCorrectionFormId(
  value: unknown
): value is MonthlyCorrectionFormId {
  return (
    value === 'apar' ||
    value === 'hydrant' ||
    value === 'kotak-p3k' ||
    value === 'kotak-k3' ||
    value === 'emergency-call-lift'
  );
}

/** Kunci penyimpanan jejak koreksi untuk satu form + periode (monthIndex 0-11). */
export function monthlyCorrectionKey(
  formId: MonthlyCorrectionFormId,
  year: number,
  monthIndex: number
): string {
  return `${formId}:${year}-${monthIndex + 1}`;
}

export interface ParsedMonthlyCorrectionKey {
  formId: MonthlyCorrectionFormId;
  year: number;
  monthIndex: number;
}

/** Uraikan kunci penyimpanan; mengembalikan null bila kunci tidak valid. */
export function parseMonthlyCorrectionKey(
  key: string
): ParsedMonthlyCorrectionKey | null {
  const match = key.match(/^([^:]+):(\d{4})-(\d{1,2})$/);
  if (!match) return null;
  const formId = match[1];
  if (!isMonthlyCorrectionFormId(formId)) return null;
  const year = Number(match[2]);
  const month = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  return { formId, year, monthIndex: month - 1 };
}

/** Label periode Bahasa Indonesia, mis. "Desember 2026". */
export function formatMonthlyPeriodLabel(year: number, monthIndex: number): string {
  return `${MONTH_NAMES_ID[monthIndex] ?? ''} ${year}`.trim();
}

/** Tanggal-waktu koreksi format Indonesia (Asia/Jakarta), mis. "17 Desember 2026, 13.41 WIB". */
export function formatMonthlyCorrectionDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return `${formatted} WIB`;
}

function normalizeCorrectionEntry(value: unknown): MonthlyCorrectionEntry | null {
  if (!value || typeof value !== 'object') return null;
  const e = value as Record<string, unknown>;
  const reason = typeof e.reason === 'string' ? e.reason.trim() : '';
  if (!reason) return null;
  const correctedAt = typeof e.correctedAt === 'string' ? e.correctedAt : '';
  if (!correctedAt || Number.isNaN(new Date(correctedAt).getTime())) return null;
  const entry: MonthlyCorrectionEntry = {
    reason: reason.slice(0, MAX_CORRECTION_REASON_LENGTH),
    correctedAt,
  };
  if (typeof e.correctedBy === 'string' && e.correctedBy.trim()) {
    entry.correctedBy = e.correctedBy.trim();
  }
  return entry;
}

/**
 * Normalisasi peta jejak koreksi dari data tersimpan. Kunci/entri tidak
 * valid dibuang; entri diurutkan menaik menurut waktu koreksi. Data lama
 * tanpa field ini menghasilkan {} (kompatibel mundur).
 */
export function normalizeMonthlyCorrections(
  value: unknown
): Record<string, MonthlyCorrectionEntry[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, MonthlyCorrectionEntry[]> = {};
  for (const [key, rawEntries] of Object.entries(value as Record<string, unknown>)) {
    if (!parseMonthlyCorrectionKey(key)) continue;
    if (!Array.isArray(rawEntries)) continue;
    const entries = rawEntries
      .map(normalizeCorrectionEntry)
      .filter((entry): entry is MonthlyCorrectionEntry => entry !== null)
      .sort((a, b) => a.correctedAt.localeCompare(b.correctedAt));
    if (entries.length > 0) result[key] = entries;
  }
  return result;
}

/**
 * Baca peta jejak koreksi langsung dari store lokal (sinkron), mengikuti
 * pola readWorkAccidentWorkersMap. Mengembalikan {} bila store belum ada.
 */
export function readMonthlyCorrectionsMap(): Record<string, MonthlyCorrectionEntry[]> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(WORK_ACCIDENT_STORE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      monthlyChecklistCorrections?: unknown;
    } | null;
    return normalizeMonthlyCorrections(parsed?.monthlyChecklistCorrections);
  } catch {
    return {};
  }
}

/** Daftar jejak koreksi satu form + periode (urutan menaik menurut waktu). */
export function getMonthlyCorrections(
  map: Record<string, MonthlyCorrectionEntry[]>,
  formId: MonthlyCorrectionFormId,
  year: number,
  monthIndex: number
): MonthlyCorrectionEntry[] {
  return map[monthlyCorrectionKey(formId, year, monthIndex)] ?? [];
}

/** Penanda ekspor/riwayat: "Terisi via Koreksi Admin" bila periode pernah dikoreksi. */
export function monthlyCorrectionMarker(
  map: Record<string, MonthlyCorrectionEntry[]>,
  formId: MonthlyCorrectionFormId,
  year: number,
  monthIndex: number
): string {
  return getMonthlyCorrections(map, formId, year, monthIndex).length > 0
    ? MONTHLY_CORRECTION_MARKER_LABEL
    : '';
}

/** Penanda koreksi untuk kunci bulan kartu ceklis (Jan..Des), mis. pada baris ekspor inspeksi. */
export function monthlyCorrectionMarkerForMonthKey(
  map: Record<string, MonthlyCorrectionEntry[]>,
  formId: MonthlyCorrectionFormId,
  year: number,
  monthKey: string
): string {
  return monthlyCorrectionMarker(
    map,
    formId,
    year,
    aparMonthKeyToIndex(monthKey as AparMonthKey)
  );
}

export interface RecordMonthlyCorrectionResult {
  entry: MonthlyCorrectionEntry;
  entries: MonthlyCorrectionEntry[];
  monthlyChecklistCorrections: Record<string, MonthlyCorrectionEntry[]>;
}

/**
 * Catat satu entri jejak koreksi melalui API lokal (menulis ke store utama
 * lewat localHseApi agar tidak tertimpa persist berikutnya). Melempar Error
 * dengan pesan Bahasa Indonesia bila pencatatan gagal/ditolak.
 */
export async function recordMonthlyCorrection(
  formId: MonthlyCorrectionFormId,
  year: number,
  monthIndex: number,
  reason: string
): Promise<RecordMonthlyCorrectionResult> {
  const response = await fetch('/api/monthly-corrections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ formId, year, monthIndex, reason: reason.trim() }),
  });
  const payload = (await response.json().catch(() => null)) as {
    entry?: MonthlyCorrectionEntry;
    entries?: MonthlyCorrectionEntry[];
    monthlyChecklistCorrections?: Record<string, MonthlyCorrectionEntry[]>;
    error?: string;
  } | null;
  if (!response.ok || !payload?.entry) {
    throw new Error(payload?.error || 'Gagal mencatat jejak koreksi Admin HSE.');
  }
  return {
    entry: payload.entry,
    entries: payload.entries ?? [payload.entry],
    monthlyChecklistCorrections: normalizeMonthlyCorrections(
      payload.monthlyChecklistCorrections
    ),
  };
}

/**
 * Sheet "Koreksi Admin" untuk Export Semua Data: satu baris per entri jejak
 * koreksi pada form yang diminta, tersaring tahun bila yearFilter numerik.
 */
export function buildMonthlyCorrectionSheet(
  formIds: MonthlyCorrectionFormId[],
  yearFilter?: string
): ExportSheetData {
  const map = readMonthlyCorrectionsMap();
  const yearNumber =
    yearFilter && yearFilter !== 'SEMUA' ? Number(yearFilter) : null;
  const rows: { sortKey: string; row: (string | number)[] }[] = [];
  for (const [key, entries] of Object.entries(map)) {
    const parsed = parseMonthlyCorrectionKey(key);
    if (!parsed || !formIds.includes(parsed.formId)) continue;
    if (yearNumber !== null && Number.isFinite(yearNumber) && parsed.year !== yearNumber) {
      continue;
    }
    for (const entry of entries) {
      rows.push({
        sortKey: `${parsed.year}-${String(parsed.monthIndex).padStart(2, '0')}-${entry.correctedAt}`,
        row: [
          MONTHLY_CORRECTION_FORM_LABELS[parsed.formId],
          formatMonthlyPeriodLabel(parsed.year, parsed.monthIndex),
          entry.reason,
          formatMonthlyCorrectionDateTime(entry.correctedAt),
          entry.correctedBy ?? 'Admin HSE',
        ],
      });
    }
  }
  rows.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return {
    name: 'Koreksi Admin',
    headers: [
      'Formulir',
      'Periode',
      'Alasan Koreksi',
      'Tanggal & Waktu Koreksi',
      'Dikoreksi Oleh',
    ],
    rows: rows.map((r) => r.row),
    columnWidths: [28, 18, 52, 26, 20],
    note: 'Jejak koreksi Admin HSE pada ceklis bulanan terkunci (di luar tanggal 1). Setiap penyimpanan dalam mode koreksi tercatat dengan alasan tertulis.',
  };
}
