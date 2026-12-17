import type { IncidentReport, WorkAccidentSeverityCode } from '../types/hse';
import {
  WORK_ACCIDENT_2026_TOTAL_WORKERS,
  WORK_ACCIDENT_2026_YEAR,
} from '../data/workAccident2026Seed';
import { resolveIncidentType } from './incidentWorkflow';
import {
  averageWorkers,
  normalizeWorkersByMonth,
} from './workAccidentWorkers';

export interface MonthlyAccidentStatRow {
  monthIndex: number; // 0..11
  monthUpper: string; // 'JANUARI'..'DESEMBER'
  monthShort: string; // 'Jan'..'Des'
  /** Jumlah pekerja pada bulan ini (basis persentase bulanan). */
  workers: number;
  targetPctLabel: string; // '0%'
  lr: number;
  lb: number;
  m: number;
  total: number;
  lrPct: number;
  lbPct: number;
  mPct: number;
  totalPct: number;
  lrPctLabel: string;
  lbPctLabel: string;
  mPctLabel: string;
  totalPctLabel: string;
}

export interface AccidentBreakdownItem {
  label: string;
  count: number;
  pct: number;
}

export interface WorkAccident2026Stats {
  year: number;
  /** Basis tahunan: rata-rata jumlah pekerja 12 bulan (dibulatkan). */
  totalWorkers: number;
  /** Jumlah pekerja per bulan (Jan–Des) yang dipakai perhitungan. */
  workersByMonth: number[];
  totalVictims: number;
  lrCount: number;
  lbCount: number;
  mCount: number;
  lrPct: number;
  lbPct: number;
  mPct: number;
  totalPct: number;
  lrPctLabel: string;
  lbPctLabel: string;
  mPctLabel: string;
  totalPctLabel: string;
  totalLostTimeHours: number;
  monthlyRows: MonthlyAccidentStatRow[];
  roleSummary: AccidentBreakdownItem[];
  eventTypeSummary: AccidentBreakdownItem[];
  chronologicalCases: IncidentReport[];
}

const MONTHS_ID: { upper: string; short: string }[] = [
  { upper: 'JANUARI', short: 'Jan' },
  { upper: 'FEBRUARI', short: 'Feb' },
  { upper: 'MARET', short: 'Mar' },
  { upper: 'APRIL', short: 'Apr' },
  { upper: 'MEI', short: 'Mei' },
  { upper: 'JUNI', short: 'Jun' },
  { upper: 'JULI', short: 'Jul' },
  { upper: 'AGUSTUS', short: 'Agu' },
  { upper: 'SEPTEMBER', short: 'Sep' },
  { upper: 'OKTOBER', short: 'Okt' },
  { upper: 'NOVEMBER', short: 'Nov' },
  { upper: 'DESEMBER', short: 'Des' },
];

export const SEVERITY_CODE_META: Record<
  WorkAccidentSeverityCode,
  {
    code: WorkAccidentSeverityCode;
    label: string;
    fullLabel: string;
    chartColor: string;
    badgeBg: string;
    badgeText: string;
    borderClass: string;
  }
> = {
  LR: {
    code: 'LR',
    label: 'Luka Ringan',
    fullLabel: 'LR - Luka Ringan',
    chartColor: '#F59E0B',
    badgeBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    badgeText: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-400/60 dark:border-amber-600/60',
  },
  LB: {
    code: 'LB',
    label: 'Luka Berat',
    fullLabel: 'LB - Luka Berat',
    chartColor: '#EA580C',
    badgeBg: 'bg-orange-500/15 dark:bg-orange-500/20',
    badgeText: 'text-orange-800 dark:text-orange-300',
    borderClass: 'border-orange-500/60 dark:border-orange-600/60',
  },
  M: {
    code: 'M',
    label: 'Meninggal',
    fullLabel: 'M - Meninggal',
    chartColor: '#DC2626',
    badgeBg: 'bg-red-600/15 dark:bg-red-600/25',
    badgeText: 'text-red-700 dark:text-red-300',
    borderClass: 'border-red-500/60 dark:border-red-600/60',
  },
};

export function formatPercentId(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2).replace('.', ',')}%`;
}

export function resolveAccidentSeverityCode(incident: IncidentReport): WorkAccidentSeverityCode {
  if (
    incident.accidentSeverityCode === 'LR' ||
    incident.accidentSeverityCode === 'LB' ||
    incident.accidentSeverityCode === 'M'
  ) {
    return incident.accidentSeverityCode;
  }

  const impact = incident.formData?.akibatPetugas || '';
  if (impact === 'Kematian' || incident.severity === 'Kritis') {
    return 'M';
  }
  if (impact === 'Cedera berat' || incident.severity === 'Tinggi') {
    return 'LB';
  }
  return 'LR';
}

export function resolveEventCategoryLabel(incident: IncidentReport): string {
  if (incident.eventCategoryLabel?.trim()) {
    return incident.eventCategoryLabel.trim();
  }
  const incType = resolveIncidentType(incident);
  if (incType === 'tertusuk_jarum') {
    return 'Tertusuk jarum';
  }
  if (incType === 'tumpahan_b3') {
    return 'Tumpahan / paparan B3';
  }
  const haystack = `${incident.title} ${incident.description}`.toLowerCase();
  if (haystack.includes('lalu lintas') || haystack.includes('motor') || haystack.includes('ditabrak')) {
    return 'Kecelakaan lalu lintas (berangkat/pulang dinas)';
  }
  if (haystack.includes('karang') || haystack.includes('outing') || haystack.includes('snorkeling')) {
    return 'Cedera saat kegiatan outing (terkena karang)';
  }
  if (haystack.includes('terpeleset') || haystack.includes('terjatuh') || haystack.includes('jatuh')) {
    return 'Terjatuh / terpeleset';
  }
  return incident.category || 'Insiden kerja lainnya';
}

export function resolveWorkerRoleLabel(incident: IncidentReport): string {
  const role =
    incident.unitPelapor?.trim() ||
    incident.formData?.unitKerjaBagian?.trim() ||
    incident.reporterRole?.trim();
  return role || 'Lainnya';
}

export function resolveWorkerName(incident: IncidentReport): string {
  return (
    incident.affectedPerson?.trim() ||
    incident.formData?.nama?.trim() ||
    incident.reporterName?.trim() ||
    '-'
  );
}

export function resolveWorkerAgeLabel(incident: IncidentReport): string {
  if (typeof incident.workerAge === 'number' && Number.isFinite(incident.workerAge) && incident.workerAge > 0) {
    return String(incident.workerAge);
  }
  const formAge = incident.formData?.umur?.trim();
  if (formAge && formAge !== '-') {
    return formAge;
  }
  return '-';
}

export function formatAccidentDayDateId(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(dt);
}

export function formatAccidentDateOnlyId(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(dt);
}

export function formatAccidentTimeId(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '-';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(dt);
  return formatted.replace(':', '.');
}

function getJakartaYearAndMonth(iso: string): { year: number; monthIndex: number } | null {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(dt);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, monthIndex: month - 1 };
}

/**
 * Hitung statistik kecelakaan kerja satu tahun.
 *
 * Parameter kedua menerima:
 * - `number[]`: jumlah pekerja per bulan (Jan–Des); persentase tiap bulan
 *   memakai pekerja bulan tersebut, basis tahunan = rata-rata 12 bulan.
 * - `number` (kompatibilitas lama): satu basis pekerja untuk semua bulan.
 * - `undefined`: nilai bawaan 504 pekerja per bulan.
 */
export function computeWorkAccident2026Stats(
  incidents: IncidentReport[],
  workersOrTotal?: number | number[],
  year = WORK_ACCIDENT_2026_YEAR
): WorkAccident2026Stats {
  const workersByMonth = Array.isArray(workersOrTotal)
    ? normalizeWorkersByMonth(workersOrTotal)
    : normalizeWorkersByMonth(
        undefined,
        typeof workersOrTotal === 'number' &&
          Number.isFinite(workersOrTotal) &&
          workersOrTotal >= 1
          ? Math.round(workersOrTotal)
          : WORK_ACCIDENT_2026_TOTAL_WORKERS
      );
  const safeWorkers = averageWorkers(workersByMonth);

  const yearIncidents = incidents.filter((inc) => {
    const ym = getJakartaYearAndMonth(inc.occurredAt);
    return ym !== null && ym.year === year;
  });

  const chronologicalCases = [...yearIncidents].sort(
    (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
  );

  const buckets = MONTHS_ID.map((m, idx) => ({
    monthIndex: idx,
    monthUpper: m.upper,
    monthShort: m.short,
    lr: 0,
    lb: 0,
    m: 0,
  }));

  const roleCounts = new Map<string, number>();
  const eventCounts = new Map<string, number>();
  let totalLostTimeHours = 0;

  for (const inc of chronologicalCases) {
    const ym = getJakartaYearAndMonth(inc.occurredAt);
    const sev = resolveAccidentSeverityCode(inc);
    if (ym && buckets[ym.monthIndex]) {
      if (sev === 'LR') buckets[ym.monthIndex].lr += 1;
      else if (sev === 'LB') buckets[ym.monthIndex].lb += 1;
      else buckets[ym.monthIndex].m += 1;
    }

    const role = resolveWorkerRoleLabel(inc);
    roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);

    const eventLabel = resolveEventCategoryLabel(inc);
    eventCounts.set(eventLabel, (eventCounts.get(eventLabel) ?? 0) + 1);

    if (typeof inc.lostTimeHours === 'number' && Number.isFinite(inc.lostTimeHours)) {
      totalLostTimeHours += inc.lostTimeHours;
    }
  }

  let lrCount = 0;
  let lbCount = 0;
  let mCount = 0;

  const monthlyRows: MonthlyAccidentStatRow[] = buckets.map((b) => {
    lrCount += b.lr;
    lbCount += b.lb;
    mCount += b.m;
    const total = b.lr + b.lb + b.m;
    const monthWorkers = workersByMonth[b.monthIndex] ?? safeWorkers;
    const lrPct = (b.lr / monthWorkers) * 100;
    const lbPct = (b.lb / monthWorkers) * 100;
    const mPct = (b.m / monthWorkers) * 100;
    const totalPct = (total / monthWorkers) * 100;

    return {
      monthIndex: b.monthIndex,
      monthUpper: b.monthUpper,
      monthShort: b.monthShort,
      workers: monthWorkers,
      targetPctLabel: '0%',
      lr: b.lr,
      lb: b.lb,
      m: b.m,
      total,
      lrPct,
      lbPct,
      mPct,
      totalPct,
      lrPctLabel: formatPercentId(lrPct),
      lbPctLabel: formatPercentId(lbPct),
      mPctLabel: formatPercentId(mPct),
      totalPctLabel: formatPercentId(totalPct),
    };
  });

  const totalVictims = lrCount + lbCount + mCount;
  const lrPct = (lrCount / safeWorkers) * 100;
  const lbPct = (lbCount / safeWorkers) * 100;
  const mPct = (mCount / safeWorkers) * 100;
  const totalPct = (totalVictims / safeWorkers) * 100;

  const sortBreakdown = (map: Map<string, number>): AccidentBreakdownItem[] =>
    Array.from(map.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: totalVictims > 0 ? Math.round((count / totalVictims) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));

  return {
    year,
    totalWorkers: safeWorkers,
    workersByMonth,
    totalVictims,
    lrCount,
    lbCount,
    mCount,
    lrPct,
    lbPct,
    mPct,
    totalPct,
    lrPctLabel: formatPercentId(lrPct),
    lbPctLabel: formatPercentId(lbPct),
    mPctLabel: formatPercentId(mPct),
    totalPctLabel: formatPercentId(totalPct),
    totalLostTimeHours,
    monthlyRows,
    roleSummary: sortBreakdown(roleCounts),
    eventTypeSummary: sortBreakdown(eventCounts),
    chronologicalCases,
  };
}
