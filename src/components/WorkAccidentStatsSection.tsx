import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplet,
  Info,
  Printer,
  ShieldAlert,
  Table2,
  Users,
  Trash2,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  WORK_ACCIDENT_2026_YEAR,
  WORK_ACCIDENT_LOST_TIME_RULES,
} from '../data/workAccident2026Seed';
import type { IncidentReport, WorkAccidentSeverityCode } from '../types/hse';
import {
  SEVERITY_CODE_META,
  computeWorkAccident2026Stats,
  formatAccidentDateOnlyId,
  formatPercentId,
  resolveAccidentSeverityCode,
  resolveEventCategoryLabel,
  resolveWorkerName,
  resolveWorkerRoleLabel,
} from '../utils/workAccidentStats';
import { apiFetch } from '../utils/toastBus';
import type { ThemeMode } from '../utils/theme';
import {
  averageWorkers,
  isValidWorkersCount,
  normalizeWorkersByMonth,
  readWorkAccidentWorkers,
} from '../utils/workAccidentWorkers';
import { GlassChartTooltip } from './GlassChartTooltip';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface WorkAccidentStatsSectionProps {
  incidents: IncidentReport[];
  theme: ThemeMode;
  mode: 'dashboard' | 'full';
  selectedYear?: number;
  /** Jumlah pekerja per bulan (Jan–Des) untuk tahun terpilih, bila induk menyediakannya. */
  workersByMonth?: number[];
  /** Dipanggil setelah jumlah pekerja satu bulan berhasil tersimpan. */
  onWorkersChange?: (year: number, workersByMonth: number[]) => void;
  availableYears?: number[];
  selectedYearFilter?: number | 'ALL';
  onChangeYearFilter?: (val: number | 'ALL') => void;
  selectedMonthFilter?: 'SEMUA' | number;
  onChangeMonthFilter?: (val: 'SEMUA' | number) => void;
  onOpenIncidentPortal?: () => void;
  onExportStatsReport?: () => void;
  onExportVictimListReport?: () => void;
}

type TrendChartMode = 'monthly_cases' | 'monthly_pct';
type BreakdownTab = 'event' | 'role' | 'status';
type SeverityFilter = 'ALL' | WorkAccidentSeverityCode;

const BREAKDOWN_PIE_COLORS = ['#0054A6', '#00A651', '#F59E0B', '#0284C7', '#EA580C', '#6366F1'];

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

function AccidentTrendTooltip({
  active,
  payload,
  label,
  year,
  trendMode,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  year: number;
  trendMode: TrendChartMode;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="mhkn-glass-tooltip rounded-xl px-3.5 py-2.5 text-xs min-w-[168px]">
      <p className="font-display font-bold text-slate-900 dark:text-white pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
        Bulan {label} {year}
      </p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey || entry.name}-${idx}`} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#0054A6' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {trendMode === 'monthly_pct'
                ? `${String(entry.value ?? 0).replace('.', ',')}%`
                : `${entry.value ?? 0} org`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkAccidentStatsSection({
  incidents,
  theme,
  mode,
  selectedYear,
  workersByMonth: workersByMonthProp,
  onWorkersChange,
  availableYears,
  selectedYearFilter,
  onChangeYearFilter,
  selectedMonthFilter,
  onChangeMonthFilter,
  onOpenIncidentPortal,
  onExportStatsReport,
  onExportVictimListReport,
}: WorkAccidentStatsSectionProps) {
  const [trendMode, setTrendMode] = useState<TrendChartMode>('monthly_cases');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('event');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [localMonthIdx, setLocalMonthIdx] = useState<number | null>(null);
  const [showFullMatrixInDashboard, setShowFullMatrixInDashboard] = useState(false);

  const selectedMonthIdx: number | null =
    selectedMonthFilter !== undefined
      ? selectedMonthFilter === 'SEMUA'
        ? null
        : selectedMonthFilter
      : localMonthIdx;

  const setSelectedMonthIdx = (idx: number | null) => {
    if (onChangeMonthFilter) {
      onChangeMonthFilter(idx === null ? 'SEMUA' : idx);
    } else {
      setLocalMonthIdx(idx);
    }
  };

  // Jumlah pekerja per bulan: basis persentase bulanan dapat diatur per
  // bulan (mode full) dan tersimpan di store lokal; basis tahunan adalah
  // rata-rata 12 bulan. Mode dashboard membaca nilai tersimpan yang sama.
  const effectiveYear = selectedYear ?? WORK_ACCIDENT_2026_YEAR;
  const [workersByMonth, setWorkersByMonth] = useState<number[]>(() =>
    normalizeWorkersByMonth(
      workersByMonthProp ?? readWorkAccidentWorkers(effectiveYear)
    )
  );
  const [workerDrafts, setWorkerDrafts] = useState<string[]>(() =>
    normalizeWorkersByMonth(
      workersByMonthProp ?? readWorkAccidentWorkers(effectiveYear)
    ).map(String)
  );
  const [workersSaveError, setWorkersSaveError] = useState<string | null>(null);
  const [workersSavedNotice, setWorkersSavedNotice] = useState<string | null>(null);
  const [savingMonthIdx, setSavingMonthIdx] = useState<number | null>(null);
  // Draf kotak tunggal "Jumlah Pekerja" di panel atas tabel. null berarti
  // kotak menampilkan rata-rata tahunan tersimpan saat ini.
  const [singleWorkersDraft, setSingleWorkersDraft] = useState<string | null>(null);
  const [savingAllWorkers, setSavingAllWorkers] = useState(false);
  const [deleteWorkersOpen, setDeleteWorkersOpen] = useState(false);
  const [deletingWorkers, setDeletingWorkers] = useState(false);
  const lastExternalWorkersRef = useRef<string>('');

  useEffect(() => {
    const external = normalizeWorkersByMonth(
      workersByMonthProp ?? readWorkAccidentWorkers(effectiveYear)
    );
    const key = `${effectiveYear}:${external.join(',')}`;
    if (lastExternalWorkersRef.current !== key) {
      lastExternalWorkersRef.current = key;
      setWorkersByMonth(external);
      setWorkerDrafts(external.map(String));
      setWorkersSaveError(null);
      setWorkersSavedNotice(null);
      setSingleWorkersDraft(null);
    }
  }, [effectiveYear, workersByMonthProp]);

  const handleWorkerDraftChange = (monthIndex: number, rawValue: string) => {
    setWorkerDrafts((prev) => {
      const next = [...prev];
      next[monthIndex] = rawValue;
      return next;
    });
    // Hitung ulang langsung selama angka yang diketik valid. Isian kosong
    // atau tidak valid tidak mengubah perhitungan (tetap memakai nilai
    // valid terakhir), sehingga tidak terjadi pembagian nol/NaN.
    const parsed = Number(rawValue.trim());
    if (isValidWorkersCount(parsed)) {
      setWorkersByMonth((prev) => {
        if (prev[monthIndex] === parsed) return prev;
        const next = [...prev];
        next[monthIndex] = parsed;
        return next;
      });
      setWorkersSaveError(null);
      setWorkersSavedNotice(null);
    }
  };

  const revertWorkerMonthDraft = (monthIndex: number) => {
    const stored = normalizeWorkersByMonth(
      readWorkAccidentWorkers(effectiveYear)
    );
    setWorkersByMonth((prev) => {
      const next = [...prev];
      next[monthIndex] = stored[monthIndex];
      return next;
    });
    setWorkerDrafts((prev) => {
      const next = [...prev];
      next[monthIndex] = String(stored[monthIndex]);
      return next;
    });
  };

  const commitWorkerMonth = async (monthIndex: number) => {
    if (savingAllWorkers) return;
    const parsed = Number((workerDrafts[monthIndex] ?? '').trim());
    if (!isValidWorkersCount(parsed)) {
      setWorkersSaveError(
        'Jumlah pekerja harus bilangan bulat minimal 1. Isian dikembalikan ke nilai sebelumnya.'
      );
      setWorkersSavedNotice(null);
      revertWorkerMonthDraft(monthIndex);
      return;
    }
    const storedMonth = normalizeWorkersByMonth(
      readWorkAccidentWorkers(effectiveYear)
    )[monthIndex];
    if (parsed === storedMonth) {
      setWorkerDrafts((prev) => {
        const next = [...prev];
        next[monthIndex] = String(parsed);
        return next;
      });
      return;
    }
    setWorkersSaveError(null);
    setWorkersSavedNotice(null);
    setSavingMonthIdx(monthIndex);
    try {
      const res = await apiFetch('/api/work-accident/workers/month', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year: effectiveYear,
          monthIndex,
          workers: parsed,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        workersByMonth?: number[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan jumlah pekerja.');
      }
      const nextWorkers = [...workersByMonth];
      nextWorkers[monthIndex] = parsed;
      const saved = normalizeWorkersByMonth(data.workersByMonth ?? nextWorkers);
      setWorkersByMonth(saved);
      setWorkerDrafts(saved.map(String));
      onWorkersChange?.(effectiveYear, saved);
      setWorkersSavedNotice('Jumlah pekerja tersimpan dan tabel sudah diperbarui.');
    } catch (err) {
      setWorkersSaveError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan jumlah pekerja. Coba lagi.'
      );
      revertWorkerMonthDraft(monthIndex);
    } finally {
      setSavingMonthIdx(null);
    }
  };

  const saveWorkersYear = async (nextWorkersInput: number[]) => {
    const nextWorkers = normalizeWorkersByMonth(nextWorkersInput);
    setWorkersSaveError(null);
    setWorkersSavedNotice(null);
    setSavingAllWorkers(true);
    setWorkersByMonth(nextWorkers);
    setWorkerDrafts(nextWorkers.map(String));
    try {
      const res = await apiFetch('/api/work-accident/workers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year: effectiveYear,
          workersByMonth: nextWorkers,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        workersByMonth?: number[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan jumlah pekerja.');
      }
      const saved = normalizeWorkersByMonth(data.workersByMonth ?? nextWorkers);
      setWorkersByMonth(saved);
      setWorkerDrafts(saved.map(String));
      onWorkersChange?.(effectiveYear, saved);
      setWorkersSavedNotice('Jumlah pekerja tersimpan dan tabel sudah diperbarui.');
    } catch (err) {
      setWorkersSaveError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan jumlah pekerja. Coba lagi.'
      );
      const reverted = normalizeWorkersByMonth(
        readWorkAccidentWorkers(effectiveYear)
      );
      setWorkersByMonth(reverted);
      setWorkerDrafts(reverted.map(String));
    } finally {
      setSavingAllWorkers(false);
    }
  };

  // Kotak tunggal di panel: satu angka menjadi jumlah pekerja untuk
  // seluruh bulan pada tahun terpilih. Bila bulan-bulan sebelumnya berbeda
  // (diatur lewat kolom tabel), menerapkan angka baru menyamakan semuanya.
    const handleDeleteWorkersYear = async () => {
    setDeletingWorkers(true);
    setWorkersSaveError(null);
    setWorkersSavedNotice(null);
    try {
      const res = await apiFetch(
        `/api/work-accident/workers?year=${effectiveYear}`,
        { method: 'DELETE' }
      );
      const data = (await res.json().catch(() => ({}))) as {
        workersByMonth?: number[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus pengaturan jumlah pekerja.');
      }
      const saved = normalizeWorkersByMonth(data.workersByMonth);
      setWorkersByMonth(saved);
      setWorkerDrafts(saved.map(String));
      setSingleWorkersDraft(null);
      onWorkersChange?.(effectiveYear, saved);
      setDeleteWorkersOpen(false);
      setWorkersSavedNotice(
        `Pengaturan jumlah pekerja Tahun ${effectiveYear} dihapus dan kembali ke nilai bawaan.`
      );
    } catch (err) {
      setWorkersSaveError(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus pengaturan jumlah pekerja. Coba lagi.'
      );
    } finally {
      setDeletingWorkers(false);
    }
  };

  const applySingleWorkers = () => {
    const parsed = Number(
      (singleWorkersDraft ?? String(averageWorkers(workersByMonth))).trim()
    );
    if (!isValidWorkersCount(parsed)) {
      setWorkersSaveError(
        'Jumlah pekerja harus bilangan bulat minimal 1. Isian dikembalikan ke nilai sebelumnya.'
      );
      setWorkersSavedNotice(null);
      setSingleWorkersDraft(null);
      return;
    }
    setSingleWorkersDraft(null);
    void saveWorkersYear(Array.from({ length: 12 }, () => parsed));
  };

  const stats = useMemo(
    () => computeWorkAccident2026Stats(incidents, workersByMonth, selectedYear),
    [incidents, workersByMonth, selectedYear]
  );
  const isDark = theme === 'dark';

  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';

  const safetyAnalytics = useMemo(() => {
    const zeroAccidentMonths = stats.monthlyRows.filter((r) => r.total === 0).length;
    const safeWorkforceRate = Math.max(0, 100 - stats.totalPct);
    const safeWorkersCount = Math.max(0, stats.totalWorkers - stats.totalVictims);

    let runningTotal = 0;
    const monthlySeries = stats.monthlyRows.map((row) => {
      runningTotal += row.total;
      return {
        ...row,
        cumulative: runningTotal,
        totalPctRounded: Number(row.totalPct.toFixed(2)),
      };
    });

    let peakMonthLabel = 'Nihil';
    let peakMonthCount = 0;
    for (const row of stats.monthlyRows) {
      if (row.total > peakMonthCount) {
        peakMonthCount = row.total;
        peakMonthLabel = row.monthShort;
      }
    }

    let closedCases = 0;
    let activeCases = 0;
    let needlestickBloodCheckActive = 0;
    let withPdcaReport = 0;
    const bodyPartMap = new Map<string, number>();

    for (const inc of stats.chronologicalCases) {
      if (inc.overallStatus === 'Terverifikasi Lengkap') closedCases += 1;
      else activeCases += 1;

      if (inc.investigationReport) withPdcaReport += 1;
      if (inc.bloodCheck && !inc.bloodCheck.stoppedEarly && !inc.bloodCheck.k3NegativeVerified) {
        needlestickBloodCheckActive += 1;
      }

      const part = (inc.injuredBodyPart || '').trim() || 'Tidak tercatat';
      bodyPartMap.set(part, (bodyPartMap.get(part) ?? 0) + 1);
    }

    const bodyPartSummary = Array.from(bodyPartMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: stats.totalVictims > 0 ? Math.round((count / stats.totalVictims) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));

    const completionRate =
      stats.totalVictims > 0 ? Math.round((closedCases / stats.totalVictims) * 100) : 100;

    return {
      zeroAccidentMonths,
      safeWorkforceRate,
      safeWorkersCount,
      monthlySeries,
      peakMonthLabel,
      peakMonthCount,
      closedCases,
      activeCases,
      needlestickBloodCheckActive,
      withPdcaReport,
      completionRate,
      bodyPartSummary,
    };
  }, [stats]);

  const filteredCases = useMemo(() => {
    let list = [...stats.chronologicalCases].reverse();
    if (severityFilter !== 'ALL') {
      list = list.filter((inc) => resolveAccidentSeverityCode(inc) === severityFilter);
    }
    if (selectedMonthIdx !== null) {
      list = list.filter((inc) => {
        const d = new Date(inc.occurredAt);
        return !Number.isNaN(d.getTime()) && d.getMonth() === selectedMonthIdx;
      });
    }
    return list;
  }, [stats.chronologicalCases, severityFilter, selectedMonthIdx]);

  const maxRoleCount = Math.max(1, ...stats.roleSummary.map((r) => r.count));
  const maxEventCount = Math.max(1, ...stats.eventTypeSummary.map((e) => e.count));
  const maxBodyPartCount = Math.max(1, ...safetyAnalytics.bodyPartSummary.map((b) => b.count));

  const showTableMatrix = mode === 'full' || showFullMatrixInDashboard;
  const selectedMonthRow =
    selectedMonthIdx !== null ? stats.monthlyRows[selectedMonthIdx] ?? null : null;

  // SVG Circular Gauge math (r = 34, circumference = 2 * pi * 34 ≈ 213.63)
  const gaugeRadius = 34;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset =
    gaugeCircumference * (1 - Math.min(100, Math.max(0, safetyAnalytics.safeWorkforceRate)) / 100);

  return (
    <section
      aria-label={`Laporan Statistik Kecelakaan Kerja ${stats.year}`}
      className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
    >
      {/* Executive Header Band with Safety Rate Gauge */}
      <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-br from-[#EFF6FC]/90 via-white to-emerald-50/55 dark:from-[#0E1E36] dark:via-[#111C2E] dark:to-[#0C2420]">
        <div className="page-header">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400">
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Lampiran Form P2K3 (Komite K3)</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Jan – Des {stats.year}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#008742] dark:text-emerald-400">
                Target 0% Zero Accident
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl leading-snug font-bold text-slate-900 dark:text-white mt-1.5 page-header-title">
              Statistik &amp; Analitik Kecelakaan Kerja {stats.year}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Basis tahunan (rata-rata){' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                {stats.totalWorkers} pekerja
              </span>{' '}
              MHKN · Jumlah pekerja dapat diatur pada panel Atur Jumlah Pekerja di atas tabel statistik bulanan. Terhubung langsung dengan pelaporan insiden, investigasi PDCA, dan cek darah tertusuk jarum.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onExportStatsReport && (
              <button
                type="button"
                onClick={onExportStatsReport}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                <span>Export Statistik P2K3 (Komite K3)</span>
              </button>
            )}
            {mode === 'full' && onExportVictimListReport && (
              <button
                type="button"
                onClick={onExportVictimListReport}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5 text-[#00A651] dark:text-emerald-400" />
                <span>Export Daftar Korban</span>
              </button>
            )}
            {mode === 'dashboard' && onOpenIncidentPortal && (
              <button
                type="button"
                onClick={onOpenIncidentPortal}
                className="min-h-[40px] px-4 rounded-xl neu-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Buka Pelaporan Insiden</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Executive Safety Overview Row: Circular Safety Ring + 3 KPI Highlights */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Circular Safety Rate Gauge */}
          <div className="mhkn-stagger-card rounded-xl bg-white/95 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center gap-3.5">
            <div
              className="relative w-[76px] h-[76px] shrink-0 mhkn-circular-gauge"
              data-circular-ring="true"
              style={
                {
                  '--ring-circumference': `${gaugeCircumference}`,
                  '--ring-target-offset': `${gaugeOffset}`,
                } as React.CSSProperties
              }
            >
              <svg viewBox="0 0 84 84" className="w-full h-full mhkn-circular-ring-svg" aria-hidden="true">
                <g transform="rotate(-90 42 42)">
                  <circle
                    cx="42"
                    cy="42"
                    r={gaugeRadius}
                    fill="none"
                    stroke={isDark ? '#1E293B' : '#E2E8F0'}
                    strokeWidth="7"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r={gaugeRadius}
                    fill="none"
                    stroke="#00A651"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={gaugeCircumference}
                    strokeDashoffset={gaugeOffset}
                    className="mhkn-circular-ring-progress"
                  />
                </g>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className="font-mono text-xs font-bold text-[#008742] dark:text-emerald-400 tabular-nums"
                  data-kpi-count="true"
                >
                  {formatPercentId(safetyAnalytics.safeWorkforceRate)}
                </span>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Pekerja Tanpa Cedera
              </p>
              <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {safetyAnalytics.safeWorkersCount}
                <span className="text-xs font-normal text-slate-400"> / {stats.totalWorkers}</span>
              </p>
              <p className="text-[11px] text-[#008742] dark:text-emerald-400 font-medium mt-0.5">
                Tingkat keselamatan kerja
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/95 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/70 text-[#0054A6] dark:text-sky-400 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Bulan Zero Accident
              </p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {safetyAnalytics.zeroAccidentMonths}
                <span className="text-xs font-medium text-slate-400"> / 12 bln</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {safetyAnalytics.peakMonthCount > 0
                  ? `Puncak: ${safetyAnalytics.peakMonthLabel} (${safetyAnalytics.peakMonthCount} kasus)`
                  : 'Seluruh bulan nihil kasus'}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/95 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Lost Time &amp; Fatalitas
              </p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {stats.totalLostTimeHours}{' '}
                <span className="text-xs font-medium text-slate-400">jam</span>
              </p>
              <p
                className={`text-[11px] font-medium truncate ${
                  stats.mCount === 0
                    ? 'text-[#008742] dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {stats.mCount === 0 ? 'Zero Fatality (M = 0)' : `${stats.mCount} kasus fatalitas (M)`}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/95 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Tindak Lanjut PDCA
              </p>
              <p className="font-mono text-xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                {safetyAnalytics.completionRate}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {safetyAnalytics.closedCases} terverifikasi · {safetyAnalytics.activeCases} berjalan
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* Interactive Severity Filter Cards (2x2 on mobile, 4 cols on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              {
                key: 'ALL' as const,
                title: 'Total Korban',
                count: stats.totalVictims,
                pctLabel: stats.totalPctLabel,
                sharePct: 100,
                accentColor: '#0054A6',
                numCls: 'text-slate-900 dark:text-white',
                sub: `Lost Time ${stats.totalLostTimeHours} jam`,
              },
              {
                key: 'LR' as const,
                title: 'Luka Ringan (LR)',
                count: stats.lrCount,
                pctLabel: `${stats.lrPctLabel} dari rata-rata ${stats.totalWorkers}`,
                sharePct: stats.totalVictims > 0 ? Math.round((stats.lrCount / stats.totalVictims) * 100) : 0,
                accentColor: SEVERITY_CODE_META.LR.chartColor,
                numCls: 'text-amber-600 dark:text-amber-400',
                sub: 'Rawat jalan / ringan',
              },
              {
                key: 'LB' as const,
                title: 'Luka Berat (LB)',
                count: stats.lbCount,
                pctLabel: `${stats.lbPctLabel} dari rata-rata ${stats.totalWorkers}`,
                sharePct: stats.totalVictims > 0 ? Math.round((stats.lbCount / stats.totalVictims) * 100) : 0,
                accentColor: SEVERITY_CODE_META.LB.chartColor,
                numCls: 'text-orange-600 dark:text-orange-400',
                sub: 'Cedera berat / inap',
              },
              {
                key: 'M' as const,
                title: 'Meninggal (M)',
                count: stats.mCount,
                pctLabel: `${stats.mPctLabel} dari rata-rata ${stats.totalWorkers}`,
                sharePct: stats.totalVictims > 0 ? Math.round((stats.mCount / stats.totalVictims) * 100) : 0,
                accentColor: SEVERITY_CODE_META.M.chartColor,
                numCls: 'text-red-600 dark:text-red-400',
                sub: stats.mCount === 0 ? 'Nihil fatalitas' : 'Kasus fatalitas',
              },
            ] as const
          ).map((card) => {
            const active = severityFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setSeverityFilter(active && card.key !== 'ALL' ? 'ALL' : card.key)}
                className={`rounded-xl border p-3.5 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                  active
                    ? 'border-[#0054A6] dark:border-sky-400 bg-[#EFF6FC]/70 dark:bg-sky-950/40 ring-1 ring-[#0054A6]/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-tight">
                      {card.title}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: card.accentColor }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-2 flex flex-col items-start gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                    <span className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${card.numCls}`}>
                      {card.count}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums leading-snug">
                      {card.pctLabel}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${card.count > 0 ? Math.max(8, card.sharePct) : 0}%`,
                        backgroundColor: card.accentColor,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{card.sub}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive 12-Month Calendar Heat Strip (Tap any month to filter cases) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 bg-slate-50/40 dark:bg-slate-900/30">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-display font-semibold text-slate-900 dark:text-white">
                Peta Kalender Keselamatan {stats.year}
              </span>
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                · Klik bulan untuk memfilter kasus
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/80" /> Zero
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> LR
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-orange-600" /> LB
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600" /> M
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 sm:gap-2">
            {stats.monthlyRows.map((row) => {
              const isSelected = selectedMonthIdx === row.monthIndex;
              const isZero = row.total === 0;
              const toneCls = isZero
                ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-900/60 text-[#008742] dark:text-emerald-400'
                : row.m > 0
                  ? 'bg-red-50 dark:bg-red-950/45 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                  : row.lb > 0
                    ? 'bg-orange-50 dark:bg-orange-950/45 border-orange-200 dark:border-orange-900/70 text-orange-700 dark:text-orange-300'
                    : 'bg-amber-50 dark:bg-amber-950/45 border-amber-200 dark:border-amber-900/70 text-amber-700 dark:text-amber-300';

              return (
                <button
                  key={row.monthShort}
                  type="button"
                  onClick={() =>
                    setSelectedMonthIdx(isSelected ? null : row.monthIndex)
                  }
                  className={`rounded-lg border py-2 px-1 text-center transition-all cursor-pointer ${toneCls} ${
                    isSelected
                      ? 'ring-2 ring-[#0054A6] dark:ring-sky-400 scale-[1.02]'
                      : 'hover:opacity-90'
                  }`}
                >
                  <p className="text-[10px] font-semibold opacity-80">{row.monthShort}</p>
                  <p className="font-mono text-sm font-bold tabular-nums mt-0.5">
                    {row.total}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Visual Analytics Grid: Monthly Trend Chart (7 cols) + Tabbed Risk Breakdown (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Monthly Trend Chart */}
          <div className="lg:col-span-7 min-w-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div className="min-w-0 flex-1">
                <h4 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                  {trendMode === 'monthly_cases'
                    ? `Tren Bulanan & Kumulatif (${stats.year})`
                    : `Persentase Kasus Bulanan (Pekerja per Bulan)`}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {trendMode === 'monthly_cases'
                    ? 'Distribusi kasus LR, LB, M per bulan dibandingkan garis kumulatif'
                    : 'Persentase insiden bulanan terhadap target 0% zero accident'}
                </p>
              </div>

              <div className="inline-flex flex-wrap max-w-full items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly_cases')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    trendMode === 'monthly_cases'
                      ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Jumlah Kasus
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly_pct')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    trendMode === 'monthly_pct'
                      ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Persentase (%)
                </button>
              </div>
            </div>

            {/* Clean HTML Legend above chart — never overlaps bars or tooltips on mobile */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pb-3 mb-2 border-b border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300">
              {trendMode === 'monthly_cases' ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: SEVERITY_CODE_META.LR.chartColor }}
                    />
                    Luka Ringan (LR)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: SEVERITY_CODE_META.LB.chartColor }}
                    />
                    Luka Berat (LB)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: SEVERITY_CODE_META.M.chartColor }}
                    />
                    Meninggal (M)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 rounded-full bg-[#0054A6] shrink-0" />
                    Kumulatif
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 rounded-full bg-[#0054A6] shrink-0" />
                  Persentase Korban Bulanan (%)
                </span>
              )}
            </div>

            <div className="h-[240px] sm:h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {trendMode === 'monthly_cases' ? (
                  <ComposedChart
                    data={safetyAnalytics.monthlySeries}
                    margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="monthShort"
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={[0, (dataMax: number) => Math.max(4, dataMax + 1)]}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                      content={
                        <AccidentTrendTooltip year={stats.year} trendMode={trendMode} />
                      }
                    />
                    <Bar
                      dataKey="lr"
                      name="Luka Ringan (LR)"
                      stackId="acc"
                      fill={SEVERITY_CODE_META.LR.chartColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      dataKey="lb"
                      name="Luka Berat (LB)"
                      stackId="acc"
                      fill={SEVERITY_CODE_META.LB.chartColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      dataKey="m"
                      name="Meninggal (M)"
                      stackId="acc"
                      fill={SEVERITY_CODE_META.M.chartColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                    <Line
                      type="monotone"
                      dataKey="cumulative"
                      name="Kumulatif"
                      stroke="#0054A6"
                      strokeWidth={2.25}
                      dot={{ r: 3, fill: '#0054A6', strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                  </ComposedChart>
                ) : (
                  <AreaChart
                    data={safetyAnalytics.monthlySeries}
                    margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="accidentPctGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0054A6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0054A6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="monthShort"
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      unit="%"
                      domain={[0, (dataMax: number) => Math.max(0.5, Number((dataMax + 0.2).toFixed(1)))]}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={
                        <AccidentTrendTooltip year={stats.year} trendMode={trendMode} />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="totalPctRounded"
                      name="Persentase Korban"
                      stroke="#0054A6"
                      fill="url(#accidentPctGradient)"
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Panel: Tabbed Risk & Handling Breakdown (Full readable labels on mobile & desktop) */}
          <div className="lg:col-span-5 min-w-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col">
            <div className="flex flex-col gap-3 mb-4 min-w-0">
              <h4 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                Analisis Risiko &amp; Penanganan
              </h4>
              <div className="grid grid-cols-3 w-full max-w-full items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 gap-0.5">
                {(
                  [
                    { id: 'event', label: 'Jenis Kejadian' },
                    { id: 'role', label: 'Jabatan' },
                    { id: 'status', label: 'Cedera & PDCA' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBreakdownTab(tab.id)}
                    className={`w-full min-w-0 px-2 py-1.5 rounded-md text-[11px] sm:text-xs font-medium text-center truncate cursor-pointer transition-colors ${
                      breakdownTab === tab.id
                        ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {breakdownTab === 'event' && (
              <div className="flex-1 flex flex-col justify-between gap-4 min-w-0">
                {stats.eventTypeSummary.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
                    Belum ada kejadian kecelakaan kerja tercatat tahun {stats.year}.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col xl:flex-row items-center gap-4 min-w-0">
                      <div className="w-[144px] h-[144px] relative shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={stats.eventTypeSummary}
                              dataKey="count"
                              nameKey="label"
                              cx="50%"
                              cy="50%"
                              innerRadius={42}
                              outerRadius={62}
                              paddingAngle={3}
                              stroke="none"
                            >
                              {stats.eventTypeSummary.map((entry, idx) => (
                                <Cell
                                  key={entry.label}
                                  fill={BREAKDOWN_PIE_COLORS[idx % BREAKDOWN_PIE_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              content={
                                <GlassChartTooltip
                                  total={stats.totalVictims}
                                  unit="kasus"
                                />
                              }
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                            {stats.totalVictims}
                          </span>
                          <span className="text-[10px] font-medium text-slate-400">total kasus</span>
                        </div>
                      </div>

                      <div className="w-full min-w-0 flex-1 space-y-3">
                        {stats.eventTypeSummary.map((item, idx) => (
                          <div key={item.label} className="space-y-1.5 min-w-0">
                            <div className="flex items-start justify-between gap-2 text-xs">
                              <span className="flex items-start gap-2 min-w-0 text-slate-700 dark:text-slate-200 font-medium leading-snug">
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0 mt-1"
                                  style={{
                                    backgroundColor:
                                      BREAKDOWN_PIE_COLORS[idx % BREAKDOWN_PIE_COLORS.length],
                                  }}
                                />
                                <span>{item.label}</span>
                              </span>
                              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0 whitespace-nowrap">
                                {item.count}{' '}
                                <span className="text-slate-400 font-normal">({item.pct}%)</span>
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.max(10, (item.count / maxEventCount) * 100)}%`,
                                  backgroundColor:
                                    BREAKDOWN_PIE_COLORS[idx % BREAKDOWN_PIE_COLORS.length],
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                      Fokus pencegahan K3 diprioritaskan pada kategori kejadian tertinggi di atas.
                    </p>
                  </>
                )}
              </div>
            )}

            {breakdownTab === 'role' && (
              <div className="flex-1 flex flex-col justify-between gap-3">
                {stats.roleSummary.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
                    Belum ada data unit/jabatan terdampak.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {stats.roleSummary.map((item, idx) => (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-200 font-medium">
                            <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500 w-5 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="leading-snug">{item.label}</span>
                          </span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0 whitespace-nowrap">
                            {item.count} org{' '}
                            <span className="text-slate-400 font-normal">({item.pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0054A6] to-[#0284C7]"
                            style={{ width: `${Math.max(10, (item.count / maxRoleCount) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  Profesi dan unit dengan paparan risiko kerja tertinggi untuk prioritas sosialisasi K3.
                </p>
              </div>
            )}

            {breakdownTab === 'status' && (
              <div className="flex-1 flex flex-col justify-between gap-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="min-w-0 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60 p-2 sm:p-2.5">
                    <p className="font-mono text-lg font-bold text-[#008742] dark:text-emerald-400 tabular-nums">
                      {safetyAnalytics.closedCases}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">Terverifikasi</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-900/60 p-2 sm:p-2.5">
                    <p className="font-mono text-lg font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                      {safetyAnalytics.withPdcaReport}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">Laporan PDCA</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/60 p-2 sm:p-2.5">
                    <p className="font-mono text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {safetyAnalytics.needlestickBloodCheckActive}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">Lab 3×3 Aktif</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Bagian Tubuh Terdampak
                  </p>
                  {safetyAnalytics.bodyPartSummary.slice(0, 4).map((bp) => (
                    <div key={bp.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-700 dark:text-slate-200 font-medium leading-snug">
                          {bp.label}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                          {bp.count} ({bp.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00A651]"
                          style={{ width: `${Math.max(12, (bp.count / maxBodyPartCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Interactive 2026 Case Spotlight List */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                Sorotan Kasus Kecelakaan Kerja {stats.year}
              </h4>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                ({filteredCases.length} kasus
                {severityFilter !== 'ALL' ? ` · ${severityFilter}` : ''}
                {selectedMonthRow ? ` · ${selectedMonthRow.monthShort}` : ''})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(severityFilter !== 'ALL' || selectedMonthIdx !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setSeverityFilter('ALL');
                    setSelectedMonthIdx(null);
                  }}
                  className="h-8 px-2.5 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/60 text-xs font-semibold text-[#0054A6] dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset Filter</span>
                </button>
              )}
              {mode === 'dashboard' && (
                <button
                  type="button"
                  onClick={() => setShowFullMatrixInDashboard((prev) => !prev)}
                  className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Table2 className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                  <span>{showFullMatrixInDashboard ? 'Tutup Tabel 12 Bulan' : 'Tabel 12 Bulan P2K3 (Komite K3)'}</span>
                  {showFullMatrixInDashboard ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {filteredCases.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-6 h-6 mx-auto text-[#00A651] mb-1.5" />
              Nihil kecelakaan kerja untuk filter yang dipilih.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {(mode === 'dashboard' ? filteredCases.slice(0, 5) : filteredCases).map((inc) => {
                const sevCode = resolveAccidentSeverityCode(inc);
                const sevMeta = SEVERITY_CODE_META[sevCode];
                const eventLabel = resolveEventCategoryLabel(inc);
                const roleLabel = resolveWorkerRoleLabel(inc);
                const hasActiveBloodCheck = Boolean(
                  inc.bloodCheck &&
                    !inc.bloodCheck.stoppedEarly &&
                    !inc.bloodCheck.k3NegativeVerified
                );

                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onOpenIncidentPortal?.()}
                    className="w-full px-4 py-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {resolveWorkerName(inc)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {roleLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {inc.code}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                        {eventLabel}
                        {inc.injuredBodyPart ? ` · Cedera: ${inc.injuredBodyPart}` : ''}
                        {inc.location ? ` · ${inc.location}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                      <div className="text-left sm:text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        <p>{formatAccidentDateOnlyId(inc.occurredAt)}</p>
                        <p className="text-slate-400 dark:text-slate-500">
                          Lost Time: {inc.lostTimeHours ?? 0} jam · {inc.overallStatus}
                        </p>
                      </div>

                      {hasActiveBloodCheck && (
                        <span
                          title="Dalam pemantauan cek darah berkala 3×3 bulan"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                          <Droplet className="w-3.5 h-3.5" />
                          <span>Lab 3×3</span>
                        </span>
                      )}

                      <span
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                      >
                        {sevCode}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Official 12-Month P2K3 (Komite K3) Table & Lost Time Rules */}
        {showTableMatrix && (
          <div className="space-y-5 pt-1">
            {/* Panel Atur Jumlah Pekerja — satu kotak isian tepat di atas tabel statistik bulanan */}
            <div className="rounded-xl border border-[#0054A6]/30 dark:border-sky-500/30 bg-[#EFF6FC]/70 dark:bg-sky-950/25 p-4 space-y-3">
              <div className="min-w-0">
                <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                  Atur Jumlah Pekerja {stats.year}
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  Satu angka untuk seluruh bulan tahun {stats.year}. Tabel, persentase, dan grafik langsung menyesuaikan setelah diterapkan.
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Jumlah Pekerja
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={singleWorkersDraft ?? String(stats.totalWorkers)}
                    disabled={savingAllWorkers}
                    onChange={(e) => {
                      setSingleWorkersDraft(e.target.value);
                      setWorkersSaveError(null);
                      setWorkersSavedNotice(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applySingleWorkers();
                      }
                    }}
                    aria-label={`Jumlah pekerja tahun ${stats.year}`}
                    className="w-28 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40 disabled:opacity-60"
                  />
                </label>
                <button
                  type="button"
                  onClick={applySingleWorkers}
                  disabled={savingAllWorkers}
                  className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#00448A] text-white text-xs font-semibold inline-flex items-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {savingAllWorkers ? 'Menyimpan…' : 'Terapkan'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteWorkersOpen(true)}
                  disabled={savingAllWorkers || deletingWorkers}
                  className="min-h-[36px] px-3.5 rounded-lg border border-red-200 dark:border-red-700/70 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Pengaturan Tahun Ini
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 pb-1.5">
                  Berlaku untuk seluruh bulan tahun {stats.year}.
                </span>
              </div>

              {(savingAllWorkers || savingMonthIdx !== null) && (
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Menyimpan jumlah pekerja…
                </p>
              )}
              {workersSavedNotice && !workersSaveError && (
                <p
                  role="status"
                  className="text-[11px] font-semibold text-[#008742] dark:text-emerald-400 inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {workersSavedNotice}
                </p>
              )}
              {workersSaveError && (
                <p
                  role="alert"
                  className="text-[11px] font-semibold text-red-600 dark:text-red-400"
                >
                  {workersSaveError}
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Isi bilangan bulat minimal 1. Isian kosong atau tidak valid dikembalikan ke nilai sebelumnya dan tidak mengubah perhitungan.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Statistik Bulanan Kecelakaan Kerja {stats.year} (Basis Tahunan Rata-rata {stats.totalWorkers} Pekerja)
                  </h4>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Persentase bulanan = jumlah korban : jumlah pekerja bulan tersebut · Persentase tahunan memakai rata-rata pekerja 12 bulan ({stats.totalWorkers}) · Jumlah pekerja dapat diubah pada panel Atur Jumlah Pekerja di atas tabel atau langsung pada kolom Jumlah Pekerja
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {availableYears && availableYears.length > 0 && onChangeYearFilter && (
                    <select
                      value={selectedYearFilter === 'ALL' ? 'ALL' : String(selectedYearFilter ?? stats.year)}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeYearFilter(val === 'ALL' ? 'ALL' : Number(val));
                      }}
                      aria-label="Filter tahun tabel statistik bulanan"
                      className="h-8 px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-white dark:bg-[#111C2E] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
                    >
                      {availableYears.map((yr) => (
                        <option
                          key={yr}
                          value={String(yr)}
                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          Tahun {yr}
                        </option>
                      ))}
                      <option
                        value="ALL"
                        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        Semua Tahun
                      </option>
                    </select>
                  )}
                  <select
                    value={selectedMonthIdx === null ? 'SEMUA' : String(selectedMonthIdx)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedMonthIdx(val === 'SEMUA' ? null : Number(val));
                    }}
                    aria-label="Filter bulan tabel statistik bulanan"
                    className="h-8 px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-white dark:bg-[#111C2E] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
                  >
                    <option
                      value="SEMUA"
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      Semua Bulan (12 Bln)
                    </option>
                    {stats.monthlyRows.map((row) => (
                      <option
                        key={row.monthUpper}
                        value={String(row.monthIndex)}
                        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        {row.monthUpper.charAt(0) + row.monthUpper.slice(1).toLowerCase()} ({row.total})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0054A6] text-white">
                      <th rowSpan={2} className="px-3 py-2.5 font-semibold border-r border-white/20 align-middle">
                        BULAN
                      </th>
                      <th rowSpan={2} className="px-3 py-2.5 font-semibold text-center border-r border-white/20 align-middle">
                        JUMLAH PEKERJA
                      </th>
                      <th rowSpan={2} className="px-3 py-2.5 font-semibold text-center border-r border-white/20 align-middle">
                        TARGET
                      </th>
                      <th colSpan={4} className="px-3 py-2 font-semibold text-center border-b border-r border-white/20">
                        JUMLAH KORBAN KECELAKAAN KERJA (ORANG)
                      </th>
                      <th colSpan={4} className="px-3 py-2 font-semibold text-center border-b border-white/20">
                        PERSENTASE (%)
                      </th>
                    </tr>
                    <tr className="bg-[#00448A] text-white text-[11px]">
                      <th className="px-2.5 py-2 text-center border-r border-white/15">LR</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/15">LB</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/15">M</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/20">TOTAL</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/15">LR %</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/15">LB %</th>
                      <th className="px-2.5 py-2 text-center border-r border-white/15">M %</th>
                      <th className="px-2.5 py-2 text-center">TOTAL %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {(selectedMonthRow ? [selectedMonthRow] : stats.monthlyRows).map((row) => (
                      <tr
                        key={row.monthUpper}
                        className={
                          row.total > 0
                            ? 'bg-amber-50/40 dark:bg-amber-950/15 hover:bg-amber-50/70 dark:hover:bg-amber-950/25'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="px-3 py-2 font-sans font-semibold text-slate-800 dark:text-slate-100">
                          {row.monthUpper}
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            value={workerDrafts[row.monthIndex] ?? String(row.workers)}
                            disabled={savingAllWorkers || savingMonthIdx === row.monthIndex}
                            onChange={(e) =>
                              handleWorkerDraftChange(row.monthIndex, e.target.value)
                            }
                            onBlur={() => void commitWorkerMonth(row.monthIndex)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                (e.currentTarget as HTMLInputElement).blur();
                              }
                            }}
                            aria-label={`Jumlah pekerja bulan ${row.monthUpper} ${stats.year}`}
                            className="w-20 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40 disabled:opacity-60"
                          />
                        </td>
                        <td className="px-3 py-2 text-center text-[#008742] dark:text-emerald-400 font-semibold">
                          0%
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-700 dark:text-slate-200">
                          {row.lr}
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-700 dark:text-slate-200">
                          {row.lb}
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-700 dark:text-slate-200">
                          {row.m}
                        </td>
                        <td className="px-2.5 py-2 text-center font-bold text-slate-900 dark:text-white">
                          {row.total}
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300">
                          {row.lrPctLabel}
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300">
                          {row.lbPctLabel}
                        </td>
                        <td className="px-2.5 py-2 text-center text-slate-600 dark:text-slate-300">
                          {row.mPctLabel}
                        </td>
                        <td className="px-2.5 py-2 text-center font-bold text-[#0054A6] dark:text-sky-300">
                          {row.totalPctLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700">
                      <td className="px-3 py-2.5 font-sans">
                        {selectedMonthRow ? `TOTAL ${selectedMonthRow.monthUpper} ${stats.year}` : `TOTAL ${stats.year}`}
                      </td>
                      <td className="px-2.5 py-2.5 text-center" title={selectedMonthRow ? undefined : 'Rata-rata jumlah pekerja 12 bulan'}>
                        {selectedMonthRow ? selectedMonthRow.workers : stats.totalWorkers}
                      </td>
                      <td className="px-3 py-2.5 text-center text-[#008742] dark:text-emerald-400">0%</td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.lr : stats.lrCount}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.lb : stats.lbCount}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.m : stats.mCount}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.total : stats.totalVictims}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.lrPctLabel : stats.lrPctLabel}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.lbPctLabel : stats.lbPctLabel}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        {selectedMonthRow ? selectedMonthRow.mPctLabel : stats.mPctLabel}
                      </td>
                      <td className="px-2.5 py-2.5 text-center text-[#0054A6] dark:text-sky-300">
                        {selectedMonthRow ? selectedMonthRow.totalPctLabel : stats.totalPctLabel}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
                Kolom Jumlah Pekerja adalah basis persentase bulan tersebut. Baris TOTAL memakai basis tahunan berupa rata-rata jumlah pekerja 12 bulan ({stats.totalWorkers} pekerja).
              </p>
            </div>

            {mode === 'full' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Daftar Korban Kecelakaan Kerja {stats.year}
                    {selectedMonthRow
                      ? ` — ${selectedMonthRow.monthUpper.charAt(0) + selectedMonthRow.monthUpper.slice(1).toLowerCase()}`
                      : ''}{' '}
                    ({filteredCases.length} Kasus)
                  </h4>
                  <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    Total Kehilangan Jam Kerja:{' '}
                    {filteredCases.reduce((sum, inc) => sum + (inc.lostTimeHours ?? 0), 0)} jam
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                        <th className="px-3 py-2.5 font-semibold w-10">No</th>
                        <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                        <th className="px-3 py-2.5 font-semibold">Nama Korban</th>
                        <th className="px-3 py-2.5 font-semibold">Unit / Jabatan</th>
                        <th className="px-3 py-2.5 font-semibold">Jenis Kejadian</th>
                        <th className="px-3 py-2.5 font-semibold">Bagian Cedera</th>
                        <th className="px-3 py-2.5 font-semibold text-center">Kategori</th>
                        <th className="px-3 py-2.5 font-semibold text-right">Lost Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {[...filteredCases].reverse().map((inc, idx) => {
                        const sev = resolveAccidentSeverityCode(inc);
                        const meta = SEVERITY_CODE_META[sev];
                        return (
                          <tr
                            key={inc.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="px-3 py-2.5 font-mono text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300 tabular-nums">
                              {formatAccidentDateOnlyId(inc.occurredAt)}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              {resolveWorkerName(inc)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {resolveWorkerRoleLabel(inc)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200">
                              {resolveEventCategoryLabel(inc)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                              {inc.injuredBodyPart || '-'}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span
                                className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.borderClass}`}
                              >
                                {sev}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                              {inc.lostTimeHours ?? 0} jam
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                <Info className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                <span>Ketentuan Perhitungan Kehilangan Jam Kerja (Lost Time) P2K3 (Komite K3)</span>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                {WORK_ACCIDENT_LOST_TIME_RULES.map((rule) => (
                  <li key={rule} className="flex items-start gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    
      <ConfirmDeleteModal
        open={deleteWorkersOpen}
        itemName={`Pengaturan jumlah pekerja Tahun ${stats.year}`}
        itemDetail="Jumlah pekerja kembali ke nilai bawaan dan persentase dihitung ulang"
        deleting={deletingWorkers}
        onCancel={() => setDeleteWorkersOpen(false)}
        onConfirm={handleDeleteWorkersYear}
      />
    </section>
  );
}
