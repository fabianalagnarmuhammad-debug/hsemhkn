import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  buildCountRecapSheet,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
} from '../utils/exportAllData';
import { INCIDENT_FLOW } from '../utils/exportFlows';
import {
  buildYearOptions,
  currentYear,
  extractYear,
  filterByYear,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import { runViewEntranceAnimations } from '../utils/viewAnimations';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Droplets,
  Eye,
  FileCheck2,
  Flame,
  Leaf,
  Printer,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MODULE_CATALOG } from '../data/flowchartCatalog';
import { GHS_PICTOGRAM_META, isB3InventoryRecord } from '../data/inventoryConfig';
import { DomesticWasteDashboardSection } from './DomesticWasteDashboardSection';
import {
  FloatingGlassBreakdownTooltip,
  GlassChartTooltip,
  type BreakdownMetricRow,
} from './GlassChartTooltip';
import { LiveWeatherCard, useLiveWeather } from './LiveWeatherCard';
import type {
  AparUnit,
  DomesticWasteEntry,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  IncidentReport,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  SessionUser,
  WorkspaceView,
} from '../types/hse';
import {
  buildRecordsReport,
  buildWorkAccidentStats2026Report,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  computeChecklistInspectionProgress,
  computeExecutiveSummary,
  computeIncidentCategoryDistribution,
  computeModuleComplianceBreakdown,
  computeP2K3ReminderStatus,
  computePestControlTrend,
  computeScheduleComparison,
  computeWaterLimbahTrend,
} from '../utils/hseAnalytics';
import {
  SEVERITY_CODE_META,
  computeWorkAccident2026Stats,
  formatPercentId,
  resolveAccidentSeverityCode,
  resolveWorkerName,
} from '../utils/workAccidentStats';
import { readWorkAccidentWorkers } from '../utils/workAccidentWorkers';
import type { ThemeMode } from '../utils/theme';

interface AnalyticsDashboardProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  incidents: IncidentReport[];
  aparUnits?: AparUnit[];
  hydrantUnits?: HydrantUnit[];
  kotakK3Units?: KotakK3Unit[];
  kotakP3kUnits?: KotakP3kUnit[];
  eyeWashUnits?: EyeWashUnit[];
  domesticWaste?: DomesticWasteEntry[];
  onNavigate: (view: WorkspaceView) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onQuickReportIncident: () => void;
}

type DashboardSectionTab = 'all' | 'k3' | 'lingkungan' | 'modul';
type ChecklistFilterTab = 'ALL' | 'KEBAKARAN' | 'KESELAMATAN' | 'ATTENTION';

const K3_MODULES_FOR_CHART: { id: ModuleId; shortLabel: string }[] = [
  { id: 'k3_keselamatan_kerja', shortLabel: 'Keselamatan' },
  { id: 'k3_kesehatan_kerja', shortLabel: 'Kesehatan' },
  { id: 'k3_proteksi_kebakaran', shortLabel: 'Kebakaran' },
  { id: 'k3_kedaruratan_bencana', shortLabel: 'Bencana' },
  { id: 'k3_konstruksi_renovasi', shortLabel: 'PCRA' },
  { id: 'k3_laporan_p2k3', shortLabel: 'Komite K3' },
];

const LINGKUNGAN_MODULES_FOR_CHART: { id: ModuleId; shortLabel: string }[] = [
  { id: 'ling_sla', shortLabel: 'SLA Vendor' },
  { id: 'ling_inventaris', shortLabel: 'Inv. B3' },
  { id: 'ling_pest_control', shortLabel: 'Pest Ctrl' },
  { id: 'ling_air_limbah', shortLabel: 'Air & IPAL' },
  { id: 'ling_pengukuran_kerja', shortLabel: 'Lingk. Kerja' },
  { id: 'ling_kdm', shortLabel: 'KDM' },
  { id: 'ling_limbah_b3', shortLabel: 'Limbah B3' },
  { id: 'ling_laporan_lingkungan', shortLabel: 'Pelaporan' },
];

const INCIDENT_PIE_COLORS = ['#0054A6', '#00A651', '#0284C7', '#D97706', '#DC2626'];
const B3_GHS_PIE_COLORS = ['#F59E0B', '#DC2626', '#0054A6', '#00A651', '#7C3AED', '#0284C7', '#EA580C'];

function formatIndonesianDayDate(now: Date): { dayDate: string; timeStr: string; greeting: string } {
  const dayDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(now);
  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(now)
  );
  const greeting =
    hour < 11 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 19 ? 'Selamat Sore' : 'Selamat Malam';
  return { dayDate, timeStr, greeting };
}

function CircularGauge({
  value,
  size = 86,
  strokeWidth = 7,
  trackColor = 'rgba(255,255,255,0.2)',
  progressColor = '#34D399',
  textColor = '#FFFFFF',
  label,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  progressColor?: string;
  textColor?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 mhkn-circular-gauge"
      data-circular-ring="true"
      style={
        {
          width: size,
          height: size,
          '--ring-circumference': `${circumference}`,
          '--ring-target-offset': `${offset}`,
        } as React.CSSProperties
      }
    >
      <svg width={size} height={size} className="mhkn-circular-ring-svg" aria-hidden="true">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={progressColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="mhkn-circular-ring-progress"
          />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-mono font-bold tabular-nums leading-none"
          data-kpi-count="true"
          style={{ color: textColor, fontSize: size >= 80 ? '1.125rem' : '0.75rem' }}
        >
          {clamped}%
        </span>
        {label && (
          <span className="text-[10px] font-medium text-white/80 mt-0.5 leading-none">{label}</span>
        )}
      </div>
    </div>
  );
}

export function AnalyticsDashboard({
  user,
  theme,
  records: allRecords,
  incidents: allIncidents,
  aparUnits = [],
  hydrantUnits = [],
  kotakK3Units = [],
  kotakP3kUnits = [],
  eyeWashUnits = [],
  domesticWaste = [],
  onNavigate,
  onOpenPrintReport,
  onQuickReportIncident,
}: AnalyticsDashboardProps) {
  // Filter tahun bersama untuk data periodik dashboard (record & insiden).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const availableYears = useMemo(
    () =>
      buildYearOptions([
        ...allRecords.map((r) => recordYear(r)),
        ...allIncidents.map((i) => extractYear(i.occurredAt || i.createdAt)),
        ...domesticWaste.map((e) => extractYear(e.date) ?? extractYear(e.periodLabel)),
      ]),
    [allRecords, allIncidents, domesticWaste]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const incidents = useMemo(
    () => filterByYear(allIncidents, yearFilter, (i) => extractYear(i.occurredAt || i.createdAt)),
    [allIncidents, yearFilter]
  );
  const activeYearNum = yearFilter === 'SEMUA' ? currentYear() : Number(yearFilter);

  const handleExportAllData = async (format: ExportFormat) => {
    const stats = computeWorkAccident2026Stats(
      incidents,
      readWorkAccidentWorkers(activeYearNum),
      activeYearNum
    );
    await downloadExportWorkbook({
      flows: [INCIDENT_FLOW],
      title: 'Export Semua Data - Dashboard HSE',
      slug: 'dashboard-hse',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(records, { dataSheetName: 'Data Record HSE' }),
        objectsToSheet('Data Insiden', incidents.map((inc) => ({
          kode: inc.code, kategori: inc.category, keparahan: inc.severity,
          judul: inc.reportTitle || inc.title, lokasi: inc.location,
          unitPelapor: inc.unitPelapor, pelapor: inc.reporterName,
          waktuKejadian: inc.occurredAt, status: inc.overallStatus,
          tindakanSegera: inc.immediateAction, id: inc.id,
        })) as unknown as Record<string, unknown>[]),
        {
          name: 'Statistik P2K3 (Komite K3) Bulanan',
          headers: ['Bulan', 'Jumlah Pekerja', 'Luka Ringan (LR)', 'Luka Berat (LB)', 'Meninggal (M)', 'Total Korban', 'Total (%)'],
          rows: stats.monthlyRows.map((r) => [r.monthUpper, (r as { workers?: number }).workers ?? stats.totalWorkers, r.lr, r.lb, r.m, r.total, r.totalPctLabel]),
          note: `Statistik kecelakaan kerja P2K3 (Komite K3) Tahun ${stats.year}.`,
        },
        buildCountRecapSheet('Rekap Peralatan', aparUnits, [
          { label: 'APAR per Lantai', keyFn: (u) => u.lantai },
          { label: 'APAR per Media', keyFn: (u) => u.jenis },
        ], [
          ['Total APAR', aparUnits.length],
          ['Total hydrant', hydrantUnits.length],
          ['Total kotak K3', kotakK3Units.length],
          ['Total kotak P3K', kotakP3kUnits.length],
          ['Total eye wash', eyeWashUnits.length],
          ['Total entri sampah domestik', domesticWaste.length],
        ]),
      ],
    }, format);
  };

  const [now, setNow] = useState(() => new Date());
  const [sectionTab, setSectionTab] = useState<DashboardSectionTab>('all');
  const [checklistFilter, setChecklistFilter] = useState<ChecklistFilterTab>('ALL');
  const dashboardRootRef = useRef<HTMLDivElement | null>(null);
  const didMountTabRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('mouse');
  const [activeKpiTip, setActiveKpiTip] = useState<{ id: string; pinned: boolean } | null>(null);
  const [pinnedChartTip, setPinnedChartTip] = useState<{
    chartId: 'k3_bar' | 'ling_bar' | 'b3_pie' | 'incident_pie' | 'pest_bar' | 'ipal_area';
    itemKey: string;
    title: string;
    subtitle?: string;
    rows: BreakdownMetricRow[];
    footerNote?: string;
  } | null>(null);
  const focusTabListRef = useRef<HTMLDivElement | null>(null);
  const [focusPill, setFocusPill] = useState<{ left: number; width: number; top: number; height: number; ready: boolean }>({
    left: 0,
    width: 0,
    top: 4,
    height: 32,
    ready: false,
  });

  // Dismiss any pinned KPI or chart glass tooltip when tapping outside or pressing Escape
  useEffect(() => {
    if (!activeKpiTip?.pinned && !pinnedChartTip) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-dashboard-tooltip-zone="true"]')) return;
      setActiveKpiTip(null);
      setPinnedChartTip(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveKpiTip(null);
        setPinnedChartTip(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeKpiTip?.pinned, pinnedChartTip]);

  const handleKpiPointerDown = (e: React.PointerEvent) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse';
  };

  const handleKpiMouseEnter = (id: string) => {
    if (lastPointerTypeRef.current === 'touch') return;
    setActiveKpiTip((prev) => (prev?.pinned ? prev : { id, pinned: false }));
  };

  const handleKpiMouseLeave = (id: string) => {
    setActiveKpiTip((prev) => (prev && prev.id === id && !prev.pinned ? null : prev));
  };

  const handleNavKpiClick = (id: string, navigateFn: () => void) => {
    if (lastPointerTypeRef.current === 'touch' || lastPointerTypeRef.current === 'pen') {
      if (activeKpiTip?.id === id && activeKpiTip.pinned) {
        setActiveKpiTip(null);
        navigateFn();
      } else {
        setPinnedChartTip(null);
        setActiveKpiTip({ id, pinned: true });
      }
      return;
    }
    setActiveKpiTip(null);
    navigateFn();
  };

  const handleStatCardTap = (id: string) => {
    setPinnedChartTip(null);
    setActiveKpiTip((prev) => (prev?.id === id && prev.pinned ? null : { id, pinned: true }));
  };

  useLayoutEffect(() => {
    const listEl = focusTabListRef.current;
    if (!listEl) return;
    const sync = () => {
      const activeBtn = listEl.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!activeBtn) return;
      setFocusPill({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        top: activeBtn.offsetTop,
        height: activeBtn.offsetHeight,
        ready: true,
      });
    };
    sync();
    const rafId = window.requestAnimationFrame(sync);
    window.addEventListener('resize', sync);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sync);
    };
  }, [sectionTab]);
  const {
    weather,
    loading: weatherLoading,
    refreshing: weatherRefreshing,
    refresh: refreshWeather,
  } = useLiveWeather();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useLayoutEffect(() => {
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    const el = dashboardRootRef.current;
    if (!el) return;
    const cleanup = runViewEntranceAnimations(el);
    return () => {
      cleanup();
    };
  }, [sectionTab, checklistFilter]);

  const { dayDate, timeStr, greeting } = formatIndonesianDayDate(now);
  const isDark = theme === 'dark';

  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';

  const summary = useMemo(() => computeExecutiveSummary(records, incidents), [records, incidents]);
  const checklistProgress = useMemo(
    () =>
      computeChecklistInspectionProgress({
        aparUnits,
        hydrantUnits,
        kotakK3Units,
        kotakP3kUnits,
        eyeWashUnits,
        records,
      }),
    [aparUnits, hydrantUnits, kotakK3Units, kotakP3kUnits, eyeWashUnits, records]
  );
  const k3Breakdown = useMemo(
    () => computeModuleComplianceBreakdown(records, K3_MODULES_FOR_CHART),
    [records]
  );
  const lingkunganBreakdown = useMemo(
    () => computeModuleComplianceBreakdown(records, LINGKUNGAN_MODULES_FOR_CHART),
    [records]
  );
  const b3HazardStats = useMemo(() => {
    const b3List = records.filter(isB3InventoryRecord);
    const counts = new Map<string, number>();
    const uniqueUnits = new Set<string>();
    const uniqueChemicals = new Set<string>();

    b3List.forEach((rec) => {
      if (rec.location) uniqueUnits.add(rec.location.trim());
      const chemName = (rec.inventoryData?.itemName || rec.title || '').trim().toLowerCase();
      if (chemName) uniqueChemicals.add(chemName);
      const ghsList = rec.inventoryData?.ghsPictograms;
      if (ghsList && ghsList.length > 0) {
        const primary = ghsList.find((g) => g !== 'none') ?? 'none';
        const label = GHS_PICTOGRAM_META[primary]?.shortLabel ?? 'Lainnya';
        counts.set(label, (counts.get(label) ?? 0) + 1);
      } else {
        counts.set('Non-Bahaya', (counts.get('Non-Bahaya') ?? 0) + 1);
      }
    });

    const slices = Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);

    return {
      totalItems: b3List.length,
      uniqueChemicalsCount: uniqueChemicals.size,
      uniqueUnitsCount: uniqueUnits.size,
      slices,
    };
  }, [records]);
  const incidentDist = useMemo(() => computeIncidentCategoryDistribution(incidents), [incidents]);
  const workAccidentSummary = useMemo(() => {
    // Basis pekerja per bulan dari store lokal agar konsisten dengan
    // tabel statistik P2K3 (Komite K3) untuk tahun terpilih.
    const raw = computeWorkAccident2026Stats(
      incidents,
      readWorkAccidentWorkers(activeYearNum),
      activeYearNum
    );
    const safeWorkersCount = Math.max(0, raw.totalWorkers - raw.totalVictims);
    const safeWorkersPct = raw.totalWorkers > 0 ? (safeWorkersCount / raw.totalWorkers) * 100 : 100;
    const zeroAccidentMonths = raw.monthlyRows.filter((row) => row.total === 0).length;
    return {
      ...raw,
      safeWorkersCount,
      safeWorkersPct,
      safeWorkersPctLabel: formatPercentId(safeWorkersPct),
      zeroAccidentMonths,
    };
  }, [incidents, activeYearNum]);
  const pestTrend = useMemo(() => computePestControlTrend(records), [records]);
  const waterTrend = useMemo(() => computeWaterLimbahTrend(records), [records]);
  const scheduleComp = useMemo(() => computeScheduleComparison(records), [records]);
  const p2k3Reminders = useMemo(() => computeP2K3ReminderStatus(records), [records]);
  const p2k3Pending = useMemo(
    () => p2k3Reminders.filter((p) => p.reminderState !== 'Sudah di-Submit'),
    [p2k3Reminders]
  );

  const filteredChecklists = useMemo(() => {
    return checklistProgress.items.filter((item) => {
      if (checklistFilter === 'ALL') return true;
      if (checklistFilter === 'KEBAKARAN') return item.targetModuleId === 'k3_proteksi_kebakaran';
      if (checklistFilter === 'KESELAMATAN') return item.targetModuleId !== 'k3_proteksi_kebakaran';
      return item.issueCount > 0 || item.percentage < 80;
    });
  }, [checklistProgress.items, checklistFilter]);

  const checklistAttentionCount = useMemo(
    () => checklistProgress.items.filter((it) => it.issueCount > 0 || it.percentage < 80).length,
    [checklistProgress.items]
  );

  const incidentPieData = useMemo(
    () => incidentDist.filter((d) => d.value > 0),
    [incidentDist]
  );

  const latestIpalDebit = waterTrend.length > 0 ? waterTrend[waterTrend.length - 1]?.debitIpal ?? 0 : 0;

  const handleOpenMasterPreview = () => {
    const report = buildRecordsReport(
      'Laporan Eksekutif HSE Terpadu — Mayapada Hospital Kuningan (MHKN)',
      'Rekap seluruh data Tata Kelola HSE, Keselamatan Kerja, dan Lingkungan',
      records,
      user.name,
      `laporan-eksekutif-hse-mhkn-${new Date().toISOString().slice(0, 10)}`
    );
    onOpenPrintReport(report);
  };

  const showK3 = sectionTab === 'all' || sectionTab === 'k3';
  const showLingkungan = sectionTab === 'all' || sectionTab === 'lingkungan';
  const showModul = sectionTab === 'all' || sectionTab === 'modul';

  return (
    <div ref={dashboardRootRef} className="mhkn-dashboard-ambient space-y-6 pb-20 md:pb-8">
      {/* Executive Hero Command Banner — Primary Visual Focal Anchor */}
      <section className="mhkn-dash-hero relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#003468] via-[#0054A6] to-[#009652] text-white p-5 sm:p-7 shadow-[0_16px_40px_-14px_rgba(0,84,166,0.45)] ring-1 ring-white/15">
        {/* Subtle Mayapada Green & Sky Ambient Glows */}
        <div
          aria-hidden="true"
          className="mhkn-dash-orb pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[#00C46B]/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="mhkn-dash-orb mhkn-dash-orb-late pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#38BDF8]/25 blur-3xl"
        />
        {/* Subtle Architectural Grid Accent */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.09]"
          aria-hidden="true"
        >
          <defs>
            <pattern id="mhkn-hero-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mhkn-hero-grid)" />
        </svg>

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-sky-100/90">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="capitalize">{dayDate}</span>
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="font-mono tabular-nums">{timeStr} WIB</span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span>Mayapada Hospital Kuningan</span>
            </div>

            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                {greeting}, {user.name.split(' ')[0]}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onQuickReportIncident}
                className="min-h-[40px] px-4 rounded-xl bg-white text-[#003B73] hover:bg-sky-50 font-semibold text-xs inline-flex items-center gap-1.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 text-[#0054A6]" />
                <span>Lapor Insiden Cepat</span>
              </button>
              <button
                type="button"
                onClick={handleOpenMasterPreview}
                className="min-h-[40px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-xs inline-flex items-center gap-1.5 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Pratinjau &amp; Export Laporan</span>
              </button>
              <YearSelect id="dashboard-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
              <ExportAllButton onExport={handleExportAllData} />
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'documents' })}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white/95 font-medium text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Perpustakaan Dokumen</span>
              </button>
            </div>
          </div>

          {/* Brand Logos + Live Dual Radial Gauges (Real Computed HSE & Checklist Data) */}
          <div className="flex flex-col gap-4 min-w-0 pt-2 xl:pt-0 border-t xl:border-t-0 border-white/15">
            <div className="flex items-center gap-4 xl:justify-end">
              <img
                src={`${import.meta.env.BASE_URL}logo-mayapada-putih.svg`}
                alt="Mayapada Hospital"
                className="h-9 sm:h-11 w-auto shrink-0 select-none"
                draggable={false}
              />
              <span className="w-px h-8 sm:h-10 bg-white/25 shrink-0" aria-hidden="true" />
              <img
                src={`${import.meta.env.BASE_URL}logo-k3-putih.svg`}
                alt="Logo K3"
                className="h-9 sm:h-11 w-auto shrink-0 select-none"
                draggable={false}
              />
            </div>
            <div className="flex flex-wrap items-center gap-5 xl:gap-6">
            <div className="flex items-center gap-3.5">
              <CircularGauge
                value={summary.complianceRate}
                size={90}
                strokeWidth={8}
                progressColor="#34D399"
                label="HSE"
              />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-white">Kepatuhan Terpadu</p>
                <p className="text-sky-100/85 font-mono tabular-nums">
                  HSE {summary.k3ComplianceRate}% · Lingkungan {summary.lingkunganComplianceRate}%
                </p>
                <p className="text-[11px] text-sky-200/80 font-mono tabular-nums">
                  {summary.totalRecords} catatan aktif
                </p>
              </div>
            </div>

            <div className="hidden sm:block w-px h-16 bg-white/20" aria-hidden="true" />

            <div className="flex items-center gap-3.5">
              <CircularGauge
                value={checklistProgress.overallPercentage}
                size={90}
                strokeWidth={8}
                progressColor="#38BDF8"
                label="Ceklis"
              />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-white">Inspeksi Peralatan</p>
                <p className="text-sky-100/85 font-mono tabular-nums">
                  {checklistProgress.totalInspected} / {checklistProgress.totalUnits} unit
                </p>
                <p className="text-[11px] text-sky-200/80">8 kategori ceklis aktif</p>
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* Integrated Live Weather Strip */}
        <LiveWeatherCard
          weather={weather}
          loading={weatherLoading}
          refreshing={weatherRefreshing}
          onRefresh={refreshWeather}
          variant="dashboard"
        />
      </section>

      {/* P2K3 (Komite K3) Reminder Alert (Only shown when pending documents exist) */}
      {p2k3Pending.length > 0 && (
        <div className="bg-[#EFF6FC] dark:bg-[#0F2440] border border-[#B8D4EE] dark:border-sky-800/80 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#0054A6] dark:text-sky-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#003B73] dark:text-sky-100">
                Reminder Laporan Komite K3 ({p2k3Pending.length} dokumen menunggu submit)
              </p>
              <p className="text-xs text-[#0054A6]/90 dark:text-sky-200/80 mt-0.5">
                {p2k3Pending
                  .map((p) => `${p.code} (${p.reminderState}, batas ${p.dueDate})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'module', moduleId: 'k3_laporan_p2k3' })}
            className="min-h-[38px] px-3.5 rounded-lg neu-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            <span>Tinjau Komite K3</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column Interactive KPI Strip with Hover/Tap Glass Tooltips */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Kepatuhan Pilar HSE */}
        <div
          data-dashboard-tooltip-zone="true"
          className={`relative ${activeKpiTip?.id === 'kpi-k3' ? 'z-30' : 'z-0'}`}
          onPointerDown={handleKpiPointerDown}
          onMouseEnter={() => handleKpiMouseEnter('kpi-k3')}
          onMouseLeave={() => handleKpiMouseLeave('kpi-k3')}
        >
          <button
            type="button"
            onClick={() =>
              handleNavKpiClick('kpi-k3', () =>
                onNavigate({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' })
              )
            }
            className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full group bg-white dark:bg-[#111C2E] border border-[#0054A6]/25 dark:border-sky-500/25 border-t-[3px] border-t-[#0054A6] dark:border-t-sky-400 hover:border-[#0054A6]/60 dark:hover:border-sky-400/60 rounded-xl p-4 text-left cursor-pointer ${
              activeKpiTip?.id === 'kpi-k3' ? 'mhkn-kpi-elevated' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Kepatuhan Pilar HSE</span>
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/70 text-[#0054A6] dark:text-sky-400 flex items-center justify-center shrink-0">
                <Flame className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span
                className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums"
                data-kpi-count="true"
              >
                {summary.k3ComplianceRate}%
              </span>
              <span className="text-xs font-medium text-[#0054A6] dark:text-sky-400 inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>Buka HSE</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="mhkn-hbar-grow h-full rounded-full bg-gradient-to-r from-[#0054A6] to-[#0284C7]"
                style={{ width: `${Math.min(100, summary.k3ComplianceRate)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              APAR {aparUnits.length} · Hydrant {hydrantUnits.length} · Box K3 {kotakK3Units.length}
            </p>
          </button>

          {activeKpiTip?.id === 'kpi-k3' && (
            <FloatingGlassBreakdownTooltip
              title="Rincian Kepatuhan Pilar HSE"
              subtitle="Proteksi Kebakaran & Keselamatan Kerja"
              rows={[
                { label: 'Skor Kepatuhan HSE', value: `${summary.k3ComplianceRate}%`, accentColor: '#0054A6' },
                { label: 'Unit APAR Terdaftar', value: `${aparUnits.length} unit`, accentColor: '#0284C7' },
                { label: 'Hydrant & Box K3', value: `${hydrantUnits.length + kotakK3Units.length} unit`, accentColor: '#0EA5E9' },
                {
                  label: 'Progres Inspeksi Ceklis',
                  value: `${checklistProgress.totalInspected}/${checklistProgress.totalUnits}`,
                  pct: `${checklistProgress.overallPercentage}%`,
                  accentColor: '#00A651',
                },
              ]}
              footerNote={activeKpiTip.pinned ? 'Ketuk luar untuk menutup' : 'Klik kartu untuk membuka'}
              actionLabel={activeKpiTip.pinned ? 'Buka HSE' : undefined}
              onAction={
                activeKpiTip.pinned
                  ? () => {
                      setActiveKpiTip(null);
                      onNavigate({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
                    }
                  : undefined
              }
              onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
              interactive={activeKpiTip.pinned}
            />
          )}
        </div>

        {/* KPI 2: Lingkungan */}
        <div
          data-dashboard-tooltip-zone="true"
          className={`relative ${activeKpiTip?.id === 'kpi-lingkungan' ? 'z-30' : 'z-0'}`}
          onPointerDown={handleKpiPointerDown}
          onMouseEnter={() => handleKpiMouseEnter('kpi-lingkungan')}
          onMouseLeave={() => handleKpiMouseLeave('kpi-lingkungan')}
        >
          <button
            type="button"
            onClick={() =>
              handleNavKpiClick('kpi-lingkungan', () =>
                onNavigate({ kind: 'module', moduleId: 'ling_laporan_lingkungan' })
              )
            }
            className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full group bg-white dark:bg-[#111C2E] border border-[#00A651]/25 dark:border-emerald-500/25 border-t-[3px] border-t-[#00A651] dark:border-t-emerald-400 hover:border-[#00A651]/60 dark:hover:border-emerald-400/60 rounded-xl p-4 text-left cursor-pointer ${
              activeKpiTip?.id === 'kpi-lingkungan' ? 'mhkn-kpi-elevated' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Lingkungan</span>
              <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-[#00A651] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Leaf className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span
                className="font-mono text-2xl sm:text-3xl font-bold text-[#008742] dark:text-emerald-400 tabular-nums"
                data-kpi-count="true"
              >
                {summary.lingkunganComplianceRate}%
              </span>
              <span className="text-xs font-medium text-[#008742] dark:text-emerald-400 inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>Detail</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="mhkn-hbar-grow h-full rounded-full bg-gradient-to-r from-[#008742] to-[#10B981]"
                style={{ width: `${Math.min(100, summary.lingkunganComplianceRate)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Debit IPAL terakhir {latestIpalDebit} m³/hari · SKL aktif
            </p>
          </button>

          {activeKpiTip?.id === 'kpi-lingkungan' && (
            <FloatingGlassBreakdownTooltip
              title="Rincian Kepatuhan Lingkungan"
              subtitle="IPAL, Limbah Domestik & Pemantauan Mutu"
              rows={[
                { label: 'Kepatuhan Lingkungan', value: `${summary.lingkunganComplianceRate}%`, accentColor: '#00A651' },
                {
                  label: 'Debit IPAL Terakhir',
                  value: `${latestIpalDebit} m³`,
                  pct: `${Math.min(100, Math.round((latestIpalDebit / 180) * 100))}% izin`,
                  accentColor: '#0EA5E9',
                },
                { label: 'Entri Sampah TPS', value: `${domesticWaste.length} entri`, accentColor: '#0054A6' },
                { label: 'Batas Izin IPAL', value: '180 m³/hari', accentColor: '#64748B' },
              ]}
              footerNote={activeKpiTip.pinned ? 'Ketuk luar untuk menutup' : 'Klik kartu untuk membuka'}
              actionLabel={activeKpiTip.pinned ? 'Buka Lingkungan' : undefined}
              onAction={
                activeKpiTip.pinned
                  ? () => {
                      setActiveKpiTip(null);
                      onNavigate({ kind: 'module', moduleId: 'ling_laporan_lingkungan' });
                    }
                  : undefined
              }
              onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
              interactive={activeKpiTip.pinned}
            />
          )}
        </div>

        {/* KPI 3: Insiden Aktif */}
        <div
          data-dashboard-tooltip-zone="true"
          className={`relative ${activeKpiTip?.id === 'kpi-insiden' ? 'z-30' : 'z-0'}`}
          onPointerDown={handleKpiPointerDown}
          onMouseEnter={() => handleKpiMouseEnter('kpi-insiden')}
          onMouseLeave={() => handleKpiMouseLeave('kpi-insiden')}
        >
          <button
            type="button"
            onClick={() =>
              handleNavKpiClick('kpi-insiden', () =>
                onNavigate({ kind: 'module', moduleId: 'k3_pelaporan_insiden' })
              )
            }
            className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full group bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 dark:hover:border-amber-400/50 rounded-xl p-4 text-left cursor-pointer ${
              activeKpiTip?.id === 'kpi-insiden' ? 'mhkn-kpi-elevated' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Insiden Aktif (KAK &amp; PAK)</span>
              <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span
                className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums"
                data-kpi-count="true"
              >
                {summary.openIncidents}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                dari {summary.totalIncidents} total
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="mhkn-hbar-grow h-full rounded-full bg-amber-500"
                style={{
                  width: `${summary.totalIncidents > 0 ? Math.min(100, Math.round((summary.openIncidents / summary.totalIncidents) * 100)) : 0}%`,
                }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Dalam investigasi PDCA &amp; pantauan HSE
            </p>
          </button>

          {activeKpiTip?.id === 'kpi-insiden' && (
            <FloatingGlassBreakdownTooltip
              title="Rincian Insiden KAK & PAK"
              subtitle="Status Investigasi PDCA Unit HSE"
              rows={[
                {
                  label: 'Masih Aktif / Proses',
                  value: `${summary.openIncidents} kasus`,
                  pct:
                    summary.totalIncidents > 0
                      ? `${Math.round((summary.openIncidents / summary.totalIncidents) * 100)}%`
                      : '0%',
                  accentColor: '#D97706',
                },
                {
                  label: 'Selesai Ditindaklanjuti',
                  value: `${Math.max(0, summary.totalIncidents - summary.openIncidents)} kasus`,
                  pct:
                    summary.totalIncidents > 0
                      ? `${Math.round(((summary.totalIncidents - summary.openIncidents) / summary.totalIncidents) * 100)}%`
                      : '100%',
                  accentColor: '#00A651',
                },
                { label: 'Total Laporan Tercatat', value: `${summary.totalIncidents} laporan`, accentColor: '#0054A6' },
              ]}
              footerNote={activeKpiTip.pinned ? 'Ketuk luar untuk menutup' : 'Klik kartu untuk membuka'}
              actionLabel={activeKpiTip.pinned ? 'Buka Insiden' : undefined}
              onAction={
                activeKpiTip.pinned
                  ? () => {
                      setActiveKpiTip(null);
                      onNavigate({ kind: 'module', moduleId: 'k3_pelaporan_insiden' });
                    }
                  : undefined
              }
              onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
              interactive={activeKpiTip.pinned}
            />
          )}
        </div>

        {/* KPI 4: Antrean Verifikasi Unit */}
        <div
          data-dashboard-tooltip-zone="true"
          className={`relative ${activeKpiTip?.id === 'kpi-verifikasi' ? 'z-30' : 'z-0'}`}
          onPointerDown={handleKpiPointerDown}
          onMouseEnter={() => handleKpiMouseEnter('kpi-verifikasi')}
          onMouseLeave={() => handleKpiMouseLeave('kpi-verifikasi')}
        >
          <button
            type="button"
            onClick={() =>
              handleNavKpiClick('kpi-verifikasi', () =>
                onNavigate(
                  user.role === 'ADMIN' || user.role === 'VERIFIKATOR'
                    ? { kind: 'verifikator' }
                    : { kind: 'module', moduleId: 'k3_keselamatan_kerja' }
                )
              )
            }
            className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full group bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 hover:border-[#0054A6]/50 dark:hover:border-sky-500/50 rounded-xl p-4 text-left cursor-pointer ${
              activeKpiTip?.id === 'kpi-verifikasi' ? 'mhkn-kpi-elevated' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Antrean Verifikasi Unit</span>
              <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <FileCheck2 className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span
                className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums"
                data-kpi-count="true"
              >
                {summary.pendingVerifications}
              </span>
              <span className="text-xs font-medium text-[#0054A6] dark:text-sky-400 inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                <span>{user.role === 'ADMIN' || user.role === 'VERIFIKATOR' ? 'Antrean' : 'Cek Modul'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="mhkn-hbar-grow h-full rounded-full bg-indigo-500"
                style={{ width: `${summary.pendingVerifications > 0 ? Math.min(100, summary.pendingVerifications * 12) : 100}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              HC · PPI · QR · FMSGA
            </p>
          </button>

          {activeKpiTip?.id === 'kpi-verifikasi' && (
            <FloatingGlassBreakdownTooltip
              title="Rincian Antrean Verifikasi"
              subtitle="Alur Pengesahan HC · PPI · QR · FMSGA"
              rows={[
                {
                  label: 'Menunggu Verifikasi',
                  value: `${summary.pendingVerifications} item`,
                  accentColor: '#4F46E5',
                },
                {
                  label: 'Total Catatan HSE',
                  value: `${summary.totalRecords} data`,
                  accentColor: '#0054A6',
                },
                {
                  label: 'Kepatuhan Terpadu',
                  value: `${summary.complianceRate}%`,
                  accentColor: '#00A651',
                },
              ]}
              footerNote={activeKpiTip.pinned ? 'Ketuk luar untuk menutup' : 'Klik kartu untuk membuka'}
              actionLabel={
                activeKpiTip.pinned
                  ? user.role === 'ADMIN' || user.role === 'VERIFIKATOR'
                    ? 'Buka Antrean'
                    : 'Cek Modul'
                  : undefined
              }
              onAction={
                activeKpiTip.pinned
                  ? () => {
                      setActiveKpiTip(null);
                      onNavigate(
                        user.role === 'ADMIN' || user.role === 'VERIFIKATOR'
                          ? { kind: 'verifikator' }
                          : { kind: 'module', moduleId: 'k3_keselamatan_kerja' }
                      );
                    }
                  : undefined
              }
              onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
              interactive={activeKpiTip.pinned}
            />
          )}
        </div>
      </div>

      {/* Interactive Focus Tabs — Let Users Explore Data Dynamically */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div
          ref={focusTabListRef}
          className="relative inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
          role="tablist"
          aria-label="Fokus tampilan analitik dashboard"
        >
          {focusPill.ready && (
            <div
              aria-hidden="true"
              className="mhkn-segmented-pill"
              style={{
                top: focusPill.top,
                bottom: 'auto',
                height: focusPill.height,
                width: focusPill.width,
                transform: `translate3d(${focusPill.left}px, 0, 0)`,
              }}
            />
          )}
          {(
            [
              { id: 'all', label: 'Semua Ringkasan', Icon: Activity },
              { id: 'k3', label: 'HSE & Insiden', Icon: ShieldCheck },
              { id: 'lingkungan', label: 'Lingkungan', Icon: Droplets },
              { id: 'modul', label: 'Peta Modul HSE', Icon: Wrench },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = sectionTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSectionTab(id)}
                className={`relative z-[1] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#0054A6] dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Peta Modul HSE: kartu modul HSE & Lingkungan dengan kepatuhan, klik untuk membuka modul */}
      {showModul && sectionTab === 'modul' && (
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display font-bold text-slate-900 dark:text-white">Peta Modul HSE</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Kepatuhan tiap modul berdasarkan data tercatat. Ketuk kartu untuk membuka modulnya.
            </p>
          </div>
          <h4 className="text-xs font-bold text-[#0054A6] dark:text-sky-400 mt-4 mb-2">HSE — Keselamatan dan Kesehatan Kerja</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
            {k3Breakdown.map((entry) => (
              <button
                key={entry.moduleId}
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: entry.moduleId })}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 hover:border-[#0054A6]/50 cursor-pointer"
              >
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">{entry.label}</span>
                <span className="block mt-1.5 font-mono text-lg font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                  {entry.compliancePct}%
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">kepatuhan</span>
              </button>
            ))}
          </div>
          <h4 className="text-xs font-bold text-[#008742] dark:text-emerald-400 mt-5 mb-2">Lingkungan</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
            {lingkunganBreakdown.map((entry) => (
              <button
                key={entry.moduleId}
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: entry.moduleId })}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 hover:border-[#008742]/50 cursor-pointer"
              >
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">{entry.label}</span>
                <span className="block mt-1.5 font-mono text-lg font-bold text-[#008742] dark:text-emerald-400 tabular-nums">
                  {entry.compliancePct}%
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">kepatuhan</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Checklist Inspection Progress Hub with Radial Rings & Interactive Filter */}
      {showK3 && (
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="page-header gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-400 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base leading-snug text-slate-900 dark:text-white page-header-title">
                  Persentase Inspeksi Ceklis per Jenis
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total terinspeksi{' '}
                  <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
                    {checklistProgress.overallPercentage}%
                  </span>{' '}
                  ({checklistProgress.totalInspected} dari {checklistProgress.totalUnits} unit peralatan &amp; ceklis)
                </p>
              </div>
            </div>

            {/* Interactive Checklist Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 self-start lg:self-auto">
              {(
                [
                  { id: 'ALL', label: `Semua (${checklistProgress.items.length})` },
                  { id: 'KEBAKARAN', label: 'K3 Kebakaran' },
                  { id: 'KESELAMATAN', label: 'Keselamatan Kerja' },
                  { id: 'ATTENTION', label: `Perlu Perhatian (${checklistAttentionCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChecklistFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    checklistFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredChecklists.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-7 h-7 mx-auto text-[#00A651] mb-2" />
              Seluruh kategori ceklis berada dalam kondisi baik dan memenuhi target inspeksi.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {filteredChecklists.map((item) => {
                const ringColor =
                  item.percentage >= 80 ? '#00A651' : item.percentage >= 50 ? '#0054A6' : '#D97706';
                const statusLabel =
                  item.issueCount > 0
                    ? `${item.issueCount} perlu tindak lanjut`
                    : item.percentage >= 80
                      ? 'Target tercapai'
                      : 'Sedang berjalan';
                const statusTextCls =
                  item.issueCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : item.percentage >= 80
                      ? 'text-[#008742] dark:text-emerald-400'
                      : 'text-[#0054A6] dark:text-sky-400';

                const tipId = `checklist-${item.id}`;
                const remaining = Math.max(0, item.total - item.inspected);
                const isTipOpen = activeKpiTip?.id === tipId;

                return (
                  <div
                    key={item.id}
                    data-dashboard-tooltip-zone="true"
                    className={`relative ${isTipOpen ? 'z-30' : 'z-0'}`}
                    onPointerDown={handleKpiPointerDown}
                    onMouseEnter={() => handleKpiMouseEnter(tipId)}
                    onMouseLeave={() => handleKpiMouseLeave(tipId)}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleNavKpiClick(tipId, () =>
                          onNavigate({ kind: 'module', moduleId: item.targetModuleId })
                        )
                      }
                      className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full group flex items-center gap-3.5 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-[#0054A6]/50 dark:hover:border-sky-500/50 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-white dark:hover:bg-slate-800/60 text-left cursor-pointer ${
                        isTipOpen ? 'mhkn-kpi-elevated' : ''
                      }`}
                    >
                      <CircularGauge
                        value={item.percentage}
                        size={56}
                        strokeWidth={5.5}
                        trackColor={isDark ? '#1E293B' : '#E2E8F0'}
                        progressColor={ringColor}
                        textColor={isDark ? '#F8FAFC' : '#0F172A'}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0054A6] dark:group-hover:text-sky-300 truncate">
                          {item.label}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.inspected}/{item.total} {item.unitLabel}
                        </p>
                        <p className={`text-[11px] font-medium truncate mt-1 ${statusTextCls}`}>
                          {statusLabel}
                        </p>
                      </div>
                    </button>

                    {isTipOpen && (
                      <FloatingGlassBreakdownTooltip
                        title={item.label}
                        subtitle={statusLabel}
                        rows={[
                          {
                            label: 'Sudah Terinspeksi',
                            value: `${item.inspected} ${item.unitLabel}`,
                            pct: `${item.percentage}%`,
                            accentColor: ringColor,
                          },
                          {
                            label: 'Belum Terinspeksi',
                            value: `${remaining} ${item.unitLabel}`,
                            pct: `${Math.max(0, 100 - item.percentage)}%`,
                            accentColor: '#94A3B8',
                          },
                          {
                            label: 'Temuan / Tindak Lanjut',
                            value: `${item.issueCount} item`,
                            accentColor: item.issueCount > 0 ? '#D97706' : '#00A651',
                          },
                        ]}
                        actionLabel={activeKpiTip?.pinned ? 'Buka Ceklis' : undefined}
                        onAction={
                          activeKpiTip?.pinned
                            ? () => {
                                setActiveKpiTip(null);
                                onNavigate({ kind: 'module', moduleId: item.targetModuleId });
                              }
                            : undefined
                        }
                        onClose={activeKpiTip?.pinned ? () => setActiveKpiTip(null) : undefined}
                        interactive={Boolean(activeKpiTip?.pinned)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* HSE Charts Row: Compliance Pillar Bars + Incident Donut & Recent Cases */}
      {showK3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="mhkn-stagger-card min-w-0 lg:col-span-7 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Kepatuhan Operasional HSE per Pilar (%)
              </h3>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'k3_keselamatan_kerja' })}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka HSE →
              </button>
            </div>
            <div
              data-dashboard-tooltip-zone="true"
              className="relative h-[260px] w-full"
            >
              {pinnedChartTip?.chartId === 'k3_bar' && (
                <FloatingGlassBreakdownTooltip
                  title={pinnedChartTip.title}
                  subtitle={pinnedChartTip.subtitle}
                  rows={pinnedChartTip.rows}
                  footerNote={pinnedChartTip.footerNote}
                  placement="top-right"
                  onClose={() => setPinnedChartTip(null)}
                />
              )}
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={k3Breakdown} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                  <defs>
                    <linearGradient id="k3BarEmerald" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#008742" />
                    </linearGradient>
                    <linearGradient id="k3BarBlue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0EA5E9" />
                      <stop offset="100%" stopColor="#0054A6" />
                    </linearGradient>
                    <linearGradient id="k3BarAmber" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#D97706" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: chartTickColor }} axisLine={false} tickLine={false} interval={0} angle={-28} textAnchor="end" height={52} />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: chartTickColor }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                    content={<GlassChartTooltip isPercentage valueLabel="Kepatuhan" />}
                  />
                  <Bar
                    dataKey="compliancePct"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={44}
                    isAnimationActive={false}
                    onClick={(barData) => {
                      const entry = barData?.payload as (typeof k3Breakdown)[number] | undefined;
                      if (!entry) return;
                      setActiveKpiTip(null);
                      setPinnedChartTip((prev) =>
                        prev?.chartId === 'k3_bar' && prev.itemKey === entry.moduleId
                          ? null
                          : {
                              chartId: 'k3_bar',
                              itemKey: entry.moduleId,
                              title: `Pilar HSE · ${entry.label}`,
                              subtitle:
                                entry.compliancePct >= 80
                                  ? 'Target Kepatuhan Tercapai'
                                  : entry.compliancePct >= 60
                                    ? 'Dalam Pemantauan Rutin'
                                    : 'Perlu Penguatan Tindak Lanjut',
                              rows: [
                                {
                                  label: 'Kepatuhan',
                                  value: `${entry.compliancePct}%`,
                                  accentColor:
                                    entry.compliancePct >= 80
                                      ? '#00A651'
                                      : entry.compliancePct >= 60
                                        ? '#0054A6'
                                        : '#D97706',
                                },
                                {
                                  label: 'Selesai / Patuh',
                                  value: `${entry.compliant} data`,
                                  accentColor: '#10B981',
                                },
                                {
                                  label: 'Total Catatan',
                                  value: `${entry.total} data`,
                                  accentColor: '#0284C7',
                                },
                              ],
                              footerNote: 'Ketuk luar untuk menutup',
                            }
                      );
                    }}
                  >
                    {k3Breakdown.map((entry) => {
                      const isPinned =
                        pinnedChartTip?.chartId === 'k3_bar' && pinnedChartTip.itemKey === entry.moduleId;
                      const anyBarPinned = pinnedChartTip?.chartId === 'k3_bar';
                      return (
                        <Cell
                          key={entry.moduleId}
                          fill={
                            entry.compliancePct >= 80
                              ? 'url(#k3BarEmerald)'
                              : entry.compliancePct >= 60
                                ? 'url(#k3BarBlue)'
                                : 'url(#k3BarAmber)'
                          }
                          fillOpacity={anyBarPinned && !isPinned ? 0.5 : 1}
                          stroke={isPinned ? (isDark ? '#38BDF8' : '#0054A6') : 'none'}
                          strokeWidth={isPinned ? 2 : 0}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div
            data-dashboard-tooltip-zone="true"
            className="mhkn-stagger-card relative min-w-0 lg:col-span-5 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col"
          >
            {pinnedChartTip?.chartId === 'incident_pie' && (
              <FloatingGlassBreakdownTooltip
                title={pinnedChartTip.title}
                subtitle={pinnedChartTip.subtitle}
                rows={pinnedChartTip.rows}
                footerNote={pinnedChartTip.footerNote}
                placement="top-right"
                onClose={() => setPinnedChartTip(null)}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Distribusi Insiden KAK &amp; PAK
              </h3>
              <button
                type="button"
                onClick={onQuickReportIncident}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Lapor Cepat
              </button>
            </div>

            {/* Donut Visualization + Interactive Legend */}
            <div className="grid grid-cols-1 min-[480px]:grid-cols-12 items-center gap-2 py-1">
              <div className="min-[480px]:col-span-5 h-[145px] relative">
                <div className="w-full h-full mhkn-donut-spin">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={incidentPieData.length > 0 ? incidentPieData : [{ name: 'Nihil', value: 1 }]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="58%"
                      outerRadius="82%"
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                      onClick={(sliceData, idx) => {
                        if (incidentPieData.length === 0) return;
                        const name = String(sliceData?.name || '');
                        const value = Number(sliceData?.value || 0);
                        const sharePct =
                          summary.totalIncidents > 0
                            ? `${((value / summary.totalIncidents) * 100).toLocaleString('id-ID', {
                                maximumFractionDigits: 1,
                              })}%`
                            : '0%';
                        const color = INCIDENT_PIE_COLORS[idx % INCIDENT_PIE_COLORS.length];
                        setActiveKpiTip(null);
                        setPinnedChartTip((prev) =>
                          prev?.chartId === 'incident_pie' && prev.itemKey === name
                            ? null
                            : {
                                chartId: 'incident_pie',
                                itemKey: name,
                                title: name,
                                subtitle: 'Distribusi Kategori Insiden',
                                rows: [
                                  {
                                    label: 'Jumlah Laporan',
                                    value: `${value} laporan`,
                                    pct: sharePct,
                                    accentColor: color,
                                  },
                                  {
                                    label: 'Total Semua Insiden',
                                    value: `${summary.totalIncidents} laporan`,
                                    accentColor: '#0054A6',
                                  },
                                ],
                                footerNote: 'Ketuk luar untuk menutup',
                              }
                        );
                      }}
                    >
                      {(incidentPieData.length > 0 ? incidentPieData : [{ name: 'Nihil', value: 1 }]).map(
                        (entry, idx) => {
                          const isPinned =
                            pinnedChartTip?.chartId === 'incident_pie' &&
                            pinnedChartTip.itemKey === entry.name;
                          const anyPiePinned = pinnedChartTip?.chartId === 'incident_pie';
                          return (
                            <Cell
                              key={entry.name}
                              fill={
                                incidentPieData.length > 0
                                  ? INCIDENT_PIE_COLORS[idx % INCIDENT_PIE_COLORS.length]
                                  : isDark
                                    ? '#1E293B'
                                    : '#E2E8F0'
                              }
                              fillOpacity={anyPiePinned && !isPinned ? 0.45 : 1}
                              stroke={isPinned ? (isDark ? '#38BDF8' : '#0054A6') : 'none'}
                              strokeWidth={isPinned ? 2 : 0}
                            />
                          );
                        }
                      )}
                    </Pie>
                    <Tooltip
                      content={
                        <GlassChartTooltip
                          total={summary.totalIncidents}
                          unit="laporan"
                        />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
                </div>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums leading-none"
                    data-kpi-count="true"
                  >
                    {summary.totalIncidents}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">laporan</span>
                </div>
              </div>

              <div className="min-[480px]:col-span-7 space-y-1">
                {incidentDist.map((entry, idx) => {
                  const color = INCIDENT_PIE_COLORS[idx % INCIDENT_PIE_COLORS.length];
                  const sharePct =
                    summary.totalIncidents > 0
                      ? `${((entry.value / summary.totalIncidents) * 100).toLocaleString('id-ID', {
                          maximumFractionDigits: 1,
                        })}%`
                      : '0%';
                  const isPinned =
                    pinnedChartTip?.chartId === 'incident_pie' && pinnedChartTip.itemKey === entry.name;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => {
                        setActiveKpiTip(null);
                        setPinnedChartTip((prev) =>
                          prev?.chartId === 'incident_pie' && prev.itemKey === entry.name
                            ? null
                            : {
                                chartId: 'incident_pie',
                                itemKey: entry.name,
                                title: entry.name,
                                subtitle: 'Distribusi Kategori Insiden',
                                rows: [
                                  {
                                    label: 'Jumlah Laporan',
                                    value: `${entry.value} laporan`,
                                    pct: sharePct,
                                    accentColor: color,
                                  },
                                  {
                                    label: 'Total Semua Insiden',
                                    value: `${summary.totalIncidents} laporan`,
                                    accentColor: '#0054A6',
                                  },
                                ],
                                footerNote: 'Ketuk luar untuk menutup',
                              }
                        );
                      }}
                      className={`w-full flex items-center justify-between gap-2 text-xs px-1.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        isPinned
                          ? 'bg-[#0054A6]/10 dark:bg-sky-500/15 ring-1 ring-[#0054A6]/30 dark:ring-sky-400/35'
                          : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-300">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="leading-snug break-words">{entry.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {entry.value}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Latest Incoming Incident Preview */}
            <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kasus Terbaru (2026)
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ kind: 'module', moduleId: 'k3_pelaporan_insiden' })}
                  className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Lihat Semua ({incidents.length})
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {incidents.slice(0, 3).map((inc) => {
                  const sevCode = resolveAccidentSeverityCode(inc);
                  const sevMeta = SEVERITY_CODE_META[sevCode];
                  return (
                    <button
                      key={inc.id}
                      type="button"
                      onClick={() => onNavigate({ kind: 'module', moduleId: 'k3_pelaporan_insiden' })}
                      className="w-full text-left py-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p title={`${resolveWorkerName(inc)} — ${inc.unitPelapor}`} className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {resolveWorkerName(inc)} — {inc.unitPelapor}
                        </p>
                        <p title={`${inc.code} · ${inc.injuredBodyPart || inc.location} · ${inc.overallStatus}`} className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {inc.code} · {inc.injuredBodyPart || inc.location} · {inc.overallStatus}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0 ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                      >
                        {sevCode}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Executive Work Accident Highlight (Detailed P2K3 (Komite K3) stats live at the top of Pelaporan Insiden) */}
      {showK3 && (
        <section
          aria-label="Ringkasan Eksekutif Kecelakaan Kerja 2026"
          className="mhkn-stagger-card bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0054A6] dark:text-sky-400">
                Ringkasan Eksekutif · P2K3 (Komite K3) {workAccidentSummary.year}
              </p>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mt-0.5">
                Indikator Utama Keselamatan &amp; Kecelakaan Kerja
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Metrik inti keselamatan pekerja. Statistik bulanan, kalender risiko &amp; rincian korban tersedia lengkap di modul Pelaporan Insiden.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenPrintReport(buildWorkAccidentStats2026Report(incidents, user.name))
                }
                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                <span>Cetak P2K3 (Komite K3)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'k3_pelaporan_insiden' })}
                className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Buka Statistik Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* P2K3 (Komite K3) Stat 1: Pekerja Tanpa Cedera */}
            <div
              data-dashboard-tooltip-zone="true"
              className={`relative ${activeKpiTip?.id === 'p2k3-safe' ? 'z-30' : 'z-0'}`}
              onPointerDown={handleKpiPointerDown}
              onMouseEnter={() => handleKpiMouseEnter('p2k3-safe')}
              onMouseLeave={() => handleKpiMouseLeave('p2k3-safe')}
            >
              <button
                type="button"
                onClick={() => handleStatCardTap('p2k3-safe')}
                className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full text-left rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 flex items-center gap-3 cursor-pointer ${
                  activeKpiTip?.id === 'p2k3-safe' ? 'mhkn-kpi-elevated' : ''
                }`}
              >
                <CircularGauge
                  value={Math.round(workAccidentSummary.safeWorkersPct)}
                  size={56}
                  strokeWidth={5.5}
                  trackColor={isDark ? 'rgba(16,185,129,0.2)' : 'rgba(16,185,129,0.18)'}
                  progressColor="#00A651"
                  textColor={isDark ? '#34D399' : '#047857'}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    Pekerja Tanpa Cedera
                  </p>
                  <p
                    className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5"
                    data-kpi-count="true"
                  >
                    {workAccidentSummary.safeWorkersPctLabel}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    dari {workAccidentSummary.totalWorkers.toLocaleString('id-ID')} pekerja
                  </p>
                </div>
              </button>

              {activeKpiTip?.id === 'p2k3-safe' && (
                <FloatingGlassBreakdownTooltip
                  title="Rasio Keselamatan Pekerja"
                  subtitle={`Periode P2K3 (Komite K3) ${workAccidentSummary.year}`}
                  rows={[
                    {
                      label: 'Pekerja Tanpa Cedera',
                      value: `${workAccidentSummary.safeWorkersCount.toLocaleString('id-ID')} org`,
                      pct: workAccidentSummary.safeWorkersPctLabel,
                      accentColor: '#00A651',
                    },
                    {
                      label: 'Total Pekerja MHKN',
                      value: `${workAccidentSummary.totalWorkers.toLocaleString('id-ID')} org`,
                      accentColor: '#0054A6',
                    },
                    {
                      label: 'Pekerja Terdampak',
                      value: `${workAccidentSummary.totalVictims} org`,
                      pct: workAccidentSummary.totalPctLabel,
                      accentColor: '#D97706',
                    },
                  ]}
                  onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
                  interactive={activeKpiTip.pinned}
                />
              )}
            </div>

            {/* P2K3 (Komite K3) Stat 2: Total Korban & Keparahan */}
            <div
              data-dashboard-tooltip-zone="true"
              className={`relative ${activeKpiTip?.id === 'p2k3-victims' ? 'z-30' : 'z-0'}`}
              onPointerDown={handleKpiPointerDown}
              onMouseEnter={() => handleKpiMouseEnter('p2k3-victims')}
              onMouseLeave={() => handleKpiMouseLeave('p2k3-victims')}
            >
              <button
                type="button"
                onClick={() => handleStatCardTap('p2k3-victims')}
                className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full h-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 cursor-pointer ${
                  activeKpiTip?.id === 'p2k3-victims' ? 'mhkn-kpi-elevated' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Total Korban &amp; Keparahan
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums"
                    data-kpi-count="true"
                  >
                    {workAccidentSummary.totalVictims}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    kasus ({workAccidentSummary.totalPctLabel})
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11px] font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                    LR {workAccidentSummary.lrCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-orange-100/80 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 font-semibold">
                    LB {workAccidentSummary.lbCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-red-100/80 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-semibold">
                    M {workAccidentSummary.mCount}
                  </span>
                </div>
              </button>

              {activeKpiTip?.id === 'p2k3-victims' && (
                <FloatingGlassBreakdownTooltip
                  title="Rincian Keparahan Korban"
                  subtitle={`Total ${workAccidentSummary.totalVictims} kasus (${workAccidentSummary.totalPctLabel})`}
                  rows={[
                    {
                      label: 'Luka Ringan (LR)',
                      value: `${workAccidentSummary.lrCount} kasus`,
                      pct:
                        workAccidentSummary.totalVictims > 0
                          ? `${Math.round((workAccidentSummary.lrCount / workAccidentSummary.totalVictims) * 100)}%`
                          : '0%',
                      accentColor: '#F59E0B',
                    },
                    {
                      label: 'Luka Berat (LB)',
                      value: `${workAccidentSummary.lbCount} kasus`,
                      pct:
                        workAccidentSummary.totalVictims > 0
                          ? `${Math.round((workAccidentSummary.lbCount / workAccidentSummary.totalVictims) * 100)}%`
                          : '0%',
                      accentColor: '#EA580C',
                    },
                    {
                      label: 'Meninggal (M)',
                      value: `${workAccidentSummary.mCount} kasus`,
                      pct:
                        workAccidentSummary.totalVictims > 0
                          ? `${Math.round((workAccidentSummary.mCount / workAccidentSummary.totalVictims) * 100)}%`
                          : '0%',
                      accentColor: '#DC2626',
                    },
                  ]}
                  onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
                  interactive={activeKpiTip.pinned}
                />
              )}
            </div>

            {/* P2K3 (Komite K3) Stat 3: Bulan Zero Accident */}
            <div
              data-dashboard-tooltip-zone="true"
              className={`relative ${activeKpiTip?.id === 'p2k3-zero' ? 'z-30' : 'z-0'}`}
              onPointerDown={handleKpiPointerDown}
              onMouseEnter={() => handleKpiMouseEnter('p2k3-zero')}
              onMouseLeave={() => handleKpiMouseLeave('p2k3-zero')}
            >
              <button
                type="button"
                onClick={() => handleStatCardTap('p2k3-zero')}
                className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full h-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 cursor-pointer ${
                  activeKpiTip?.id === 'p2k3-zero' ? 'mhkn-kpi-elevated' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Bulan Zero Accident
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums"
                    data-kpi-count="true"
                  >
                    {workAccidentSummary.zeroAccidentMonths}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">/ 12 bulan</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Total jam kerja hilang:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-200">
                    {workAccidentSummary.totalLostTimeHours}
                  </strong>{' '}
                  jam
                </p>
              </button>

              {activeKpiTip?.id === 'p2k3-zero' && (
                <FloatingGlassBreakdownTooltip
                  title="Capaian Zero Accident"
                  subtitle={`Tahun ${workAccidentSummary.year}`}
                  rows={[
                    {
                      label: 'Bulan Nihil Insiden',
                      value: `${workAccidentSummary.zeroAccidentMonths} / 12 bln`,
                      pct: `${Math.round((workAccidentSummary.zeroAccidentMonths / 12) * 100)}%`,
                      accentColor: '#0054A6',
                    },
                    {
                      label: 'Bulan Dengan Insiden',
                      value: `${12 - workAccidentSummary.zeroAccidentMonths} bln`,
                      accentColor: '#D97706',
                    },
                    {
                      label: 'Jam Kerja Hilang',
                      value: `${workAccidentSummary.totalLostTimeHours} jam`,
                      accentColor: '#0EA5E9',
                    },
                  ]}
                  onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
                  interactive={activeKpiTip.pinned}
                />
              )}
            </div>

            {/* P2K3 (Komite K3) Stat 4: Progres Investigasi HSE */}
            <div
              data-dashboard-tooltip-zone="true"
              className={`relative ${activeKpiTip?.id === 'p2k3-progress' ? 'z-30' : 'z-0'}`}
              onPointerDown={handleKpiPointerDown}
              onMouseEnter={() => handleKpiMouseEnter('p2k3-progress')}
              onMouseLeave={() => handleKpiMouseLeave('p2k3-progress')}
            >
              <button
                type="button"
                onClick={() => handleStatCardTap('p2k3-progress')}
                className={`mhkn-stagger-card mhkn-tactile-card mhkn-kpi-interactive w-full h-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 cursor-pointer ${
                  activeKpiTip?.id === 'p2k3-progress' ? 'mhkn-kpi-elevated' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Progres Investigasi HSE
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums"
                    data-kpi-count="true"
                  >
                    {Math.max(0, summary.totalIncidents - summary.openIncidents)}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / {summary.totalIncidents} selesai
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {summary.openIncidents > 0
                    ? `${summary.openIncidents} laporan masih dalam proses`
                    : 'Seluruh laporan selesai ditindaklanjuti'}
                </p>
              </button>

              {activeKpiTip?.id === 'p2k3-progress' && (
                <FloatingGlassBreakdownTooltip
                  title="Penyelesaian Investigasi HSE"
                  subtitle="Status Tindak Lanjut PDCA"
                  rows={[
                    {
                      label: 'Investigasi Selesai',
                      value: `${Math.max(0, summary.totalIncidents - summary.openIncidents)} kasus`,
                      pct:
                        summary.totalIncidents > 0
                          ? `${Math.round(((summary.totalIncidents - summary.openIncidents) / summary.totalIncidents) * 100)}%`
                          : '100%',
                      accentColor: '#00A651',
                    },
                    {
                      label: 'Masih Dalam Proses',
                      value: `${summary.openIncidents} kasus`,
                      pct:
                        summary.totalIncidents > 0
                          ? `${Math.round((summary.openIncidents / summary.totalIncidents) * 100)}%`
                          : '0%',
                      accentColor: '#D97706',
                    },
                  ]}
                  onClose={activeKpiTip.pinned ? () => setActiveKpiTip(null) : undefined}
                  interactive={activeKpiTip.pinned}
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* Lingkungan Pillar Compliance BarChart + B3 GHS Hazard Distribution Donut */}
      {showLingkungan && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Lingkungan Pillar Compliance Bar Chart */}
          <div className="lg:col-span-7 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Kepatuhan Operasional Lingkungan per Pilar (%)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Persentase kepatuhan data aktif pada 8 modul kesehatan lingkungan · klik batang untuk detail
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_laporan_lingkungan' })}
                className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Pelaporan →
              </button>
            </div>

            <div data-dashboard-tooltip-zone="true" className="relative h-[250px] w-full">
              {pinnedChartTip?.chartId === 'ling_bar' && (
                <FloatingGlassBreakdownTooltip
                  title={pinnedChartTip.title}
                  subtitle={pinnedChartTip.subtitle}
                  rows={pinnedChartTip.rows}
                  footerNote={pinnedChartTip.footerNote}
                  placement="top-right"
                  onClose={() => setPinnedChartTip(null)}
                />
              )}
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={lingkunganBreakdown}
                  margin={{ top: 8, right: 10, left: -16, bottom: 4 }}
                  onClick={(state) => {
                    const activeLabel = state?.activeLabel;
                    if (!activeLabel) return;
                    const item = lingkunganBreakdown.find((b) => b.label === String(activeLabel));
                    if (!item) return;
                    setActiveKpiTip(null);
                    setPinnedChartTip((prev) =>
                      prev?.chartId === 'ling_bar' && prev.itemKey === item.moduleId
                        ? null
                        : {
                            chartId: 'ling_bar',
                            itemKey: item.moduleId,
                            title: `Pilar Lingkungan · ${item.label}`,
                            subtitle: `Kepatuhan ${item.compliancePct}% (${item.total} catatan)`,
                            rows: [
                              {
                                label: 'Sesuai / Terverifikasi',
                                value: `${item.compliant} catatan`,
                                pct: `${item.compliancePct}%`,
                                accentColor: '#00A651',
                              },
                              {
                                label: 'Total Data Modul',
                                value: `${item.total} catatan`,
                                accentColor: '#0054A6',
                              },
                            ],
                            footerNote: 'Ketuk luar untuk menutup',
                          }
                    );
                  }}
                >
                  <defs>
                    <linearGradient id="lingBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00A651" />
                      <stop offset="100%" stopColor="#0054A6" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: chartTickColor }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-28}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: chartTickColor }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,166,81,0.06)' }}
                    content={<GlassChartTooltip isPercentage valueLabel="Kepatuhan" />}
                  />
                  <Bar
                    dataKey="compliancePct"
                    name="Kepatuhan"
                    fill="url(#lingBarGrad)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* B3 Chemical Hazard Distribution Donut Chart */}
          <div className="lg:col-span-5 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Sebaran Bahan B3 per Sifat Bahaya
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {b3HazardStats.uniqueChemicalsCount} jenis bahan di {b3HazardStats.uniqueUnitsCount} unit RS
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_inventaris' })}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Peta B3 →
              </button>
            </div>

            <div data-dashboard-tooltip-zone="true" className="relative flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              {pinnedChartTip?.chartId === 'b3_pie' && (
                <FloatingGlassBreakdownTooltip
                  title={pinnedChartTip.title}
                  subtitle={pinnedChartTip.subtitle}
                  rows={pinnedChartTip.rows}
                  footerNote={pinnedChartTip.footerNote}
                  placement="top-right"
                  onClose={() => setPinnedChartTip(null)}
                />
              )}

              <div className="sm:col-span-6 h-[190px] relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={b3HazardStats.slices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="55%"
                      outerRadius="80%"
                      paddingAngle={2}
                      isAnimationActive={false}
                      onClick={(entry) => {
                        if (!entry?.name) return;
                        const sharePct =
                          b3HazardStats.totalItems > 0
                            ? `${Math.round((Number(entry.value) / b3HazardStats.totalItems) * 100)}%`
                            : '0%';
                        setActiveKpiTip(null);
                        setPinnedChartTip((prev) =>
                          prev?.chartId === 'b3_pie' && prev.itemKey === String(entry.name)
                            ? null
                            : {
                                chartId: 'b3_pie',
                                itemKey: String(entry.name),
                                title: `Bahaya GHS · ${entry.name}`,
                                subtitle: 'Distribusi Inventaris B3 MHKN',
                                rows: [
                                  {
                                    label: 'Jumlah Item B3',
                                    value: `${entry.value} titik`,
                                    pct: sharePct,
                                    accentColor: '#0054A6',
                                  },
                                  {
                                    label: 'Total Inventaris B3',
                                    value: `${b3HazardStats.totalItems} titik`,
                                    accentColor: '#00A651',
                                  },
                                ],
                                footerNote: 'Ketuk luar untuk menutup',
                              }
                        );
                      }}
                    >
                      {b3HazardStats.slices.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={B3_GHS_PIE_COLORS[idx % B3_GHS_PIE_COLORS.length]}
                          cursor="pointer"
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<GlassChartTooltip unit="titik" total={b3HazardStats.totalItems} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-none">
                    {b3HazardStats.totalItems}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    Titik B3
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-1.5">
                {b3HazardStats.slices.map((entry, idx) => {
                  const color = B3_GHS_PIE_COLORS[idx % B3_GHS_PIE_COLORS.length];
                  const sharePct =
                    b3HazardStats.totalItems > 0
                      ? Math.round((entry.value / b3HazardStats.totalItems) * 100)
                      : 0;
                  return (
                    <div
                      key={entry.name}
                      className="flex items-center justify-between gap-2 text-xs px-1.5 py-0.5 rounded"
                    >
                      <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-300">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="leading-snug break-words">{entry.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {entry.value}{' '}
                        <span className="text-[10px] font-normal text-slate-400">({sharePct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Domestic Waste Monthly Efficiency Card + Recharts Monthly Volume Trend */}
      {showLingkungan && (
        <DomesticWasteDashboardSection
          theme={theme}
          domesticWaste={domesticWaste}
          onNavigate={onNavigate}
        />
      )}

      {/* Lingkungan Analytics Row */}
      {showLingkungan && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Pemantauan Pest Control
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Komplain unit harian vs temuan petugas &amp; target
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_pest_control' })}
                className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Analisis →
              </button>
            </div>
            <div data-dashboard-tooltip-zone="true" className="relative h-[225px] w-full">
              {pinnedChartTip?.chartId === 'pest_bar' && (
                <FloatingGlassBreakdownTooltip
                  title={pinnedChartTip.title}
                  subtitle={pinnedChartTip.subtitle}
                  rows={pinnedChartTip.rows}
                  footerNote={pinnedChartTip.footerNote}
                  placement="top-right"
                  onClose={() => setPinnedChartTip(null)}
                />
              )}
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={pestTrend}
                  margin={{ top: 8, right: 10, left: -16, bottom: 0 }}
                  onClick={(state) => {
                    const activeLabel = state?.activeLabel;
                    if (!activeLabel) return;
                    const pt = pestTrend.find((p) => p.period === String(activeLabel));
                    if (!pt) return;
                    setActiveKpiTip(null);
                    setPinnedChartTip((prev) =>
                      prev?.chartId === 'pest_bar' && prev.itemKey === pt.period
                        ? null
                        : {
                            chartId: 'pest_bar',
                            itemKey: pt.period,
                            title: `Pest Control · ${pt.period}`,
                            subtitle: 'Perbandingan Komplain vs Temuan',
                            rows: [
                              { label: 'Komplain Unit', value: `${pt.komplain} kasus`, accentColor: '#0054A6' },
                              { label: 'Temuan Petugas', value: `${pt.temuan} kasus`, accentColor: '#00A651' },
                              { label: 'Batas Target', value: `${pt.target} kasus`, accentColor: '#F59E0B' },
                            ],
                            footerNote: 'Ketuk luar untuk menutup',
                          }
                    );
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                    content={<GlassChartTooltip unit="kasus" />}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="komplain" name="Komplain Unit" fill="#0054A6" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  <Bar dataKey="temuan" name="Temuan Petugas" fill="#00A651" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Batas Target"
                    stroke="#F59E0B"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Debit Air Limbah (IPAL)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Volume harian (m³/hari) vs izin 180 m³
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_air_limbah' })}
                className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Detail →
              </button>
            </div>
            <div data-dashboard-tooltip-zone="true" className="relative h-[225px] w-full">
              {pinnedChartTip?.chartId === 'ipal_area' && (
                <FloatingGlassBreakdownTooltip
                  title={pinnedChartTip.title}
                  subtitle={pinnedChartTip.subtitle}
                  rows={pinnedChartTip.rows}
                  footerNote={pinnedChartTip.footerNote}
                  placement="top-right"
                  onClose={() => setPinnedChartTip(null)}
                />
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={waterTrend}
                  margin={{ top: 8, right: 10, left: -16, bottom: 0 }}
                  onClick={(state) => {
                    const activeLabel = state?.activeLabel;
                    if (!activeLabel) return;
                    const pt = waterTrend.find((w) => w.date === String(activeLabel));
                    if (!pt) return;
                    const capPct = `${Math.round((pt.debitIpal / 180) * 100)}%`;
                    setActiveKpiTip(null);
                    setPinnedChartTip((prev) =>
                      prev?.chartId === 'ipal_area' && prev.itemKey === pt.date
                        ? null
                        : {
                            chartId: 'ipal_area',
                            itemKey: pt.date,
                            title: `Debit IPAL · ${pt.date}`,
                            subtitle: 'Pemantauan Volume Air Limbah',
                            rows: [
                              {
                                label: 'Debit Harian',
                                value: `${pt.debitIpal} m³`,
                                pct: capPct,
                                accentColor: '#00A651',
                              },
                              {
                                label: 'Batas Izin Maks',
                                value: '180 m³',
                                accentColor: '#0054A6',
                              },
                            ],
                            footerNote: 'Ketuk luar untuk menutup',
                          }
                    );
                  }}
                >
                  <defs>
                    <linearGradient id="ipalAreaGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00A651" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#00A651" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 200]} tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <Tooltip content={<GlassChartTooltip unit="m³" total={180} />} />
                  <Area
                    type="monotone"
                    dataKey="debitIpal"
                    name="Debit IPAL (m³)"
                    stroke="#00A651"
                    fill="url(#ipalAreaGradient)"
                    strokeWidth={2.5}
                    activeDot={{ r: 5, fill: '#00A651', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-3 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Pengukuran Lingk. Kerja
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_pengukuran_kerja' })}
                  className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Jadwal →
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Rencana vs Realisasi titik pengukuran laboratorium
              </p>

              <div className="space-y-3">
                {scheduleComp.map((item) => {
                  const tipId = `sched-${item.code}`;
                  const isTipOpen = activeKpiTip?.id === tipId;
                  return (
                    <div
                      key={item.code}
                      data-dashboard-tooltip-zone="true"
                      className={`relative ${isTipOpen ? 'z-30' : 'z-0'}`}
                      onPointerDown={handleKpiPointerDown}
                      onMouseEnter={() => handleKpiMouseEnter(tipId)}
                      onMouseLeave={() => handleKpiMouseLeave(tipId)}
                    >
                      <button
                        type="button"
                        onClick={() => handleStatCardTap(tipId)}
                        className={`mhkn-kpi-interactive w-full text-left p-2 -mx-2 rounded-lg border border-transparent hover:bg-slate-50/90 dark:hover:bg-slate-800/60 cursor-pointer ${
                          isTipOpen ? 'mhkn-kpi-elevated bg-white/90 dark:bg-slate-800/80' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{item.code}</span>
                          <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                            {item.realisasi}/{item.rencana} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#0054A6] to-[#00A651] rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, item.pct)}%` }}
                          />
                        </div>
                      </button>

                      {isTipOpen && (
                        <FloatingGlassBreakdownTooltip
                          title={`Pengukuran · ${item.code}`}
                          subtitle="Realisasi vs Rencana Lab"
                          rows={[
                            {
                              label: 'Realisasi Titik',
                              value: `${item.realisasi} titik`,
                              pct: `${item.pct}%`,
                              accentColor: '#00A651',
                            },
                            {
                              label: 'Target Rencana',
                              value: `${item.rencana} titik`,
                              accentColor: '#0054A6',
                            },
                            {
                              label: 'Sisa Jadwal',
                              value: `${Math.max(0, item.rencana - item.realisasi)} titik`,
                              accentColor: '#94A3B8',
                            },
                          ]}
                          onClose={activeKpiTip?.pinned ? () => setActiveKpiTip(null) : undefined}
                          interactive={Boolean(activeKpiTip?.pinned)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
                SKL &amp; SIMPEL KLHK
              </span>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_laporan_lingkungan' })}
                className="font-semibold text-[#00A651] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Terarsip Lengkap
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
