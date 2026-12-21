import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileDown,
  FileText,
  Paperclip,
  Plus,
  Search,
  ShieldAlert,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  WORK_ENV_EXECUTOR_TYPES,
  WORK_ENV_FACTORS,
  WORK_ENV_LAB_EXECUTORS,
  WORK_ENV_MONTHS,
  WORK_ENV_NAB_STATUSES,
  WORK_ENV_PARAMETERS_BY_FACTOR,
  WORK_ENV_PLAN_SUBCATEGORY,
  WORK_ENV_REALIZATION_SUBCATEGORY,
  WORK_ENV_UNITS,
  buildWorkEnvFactorBreakdown,
  buildWorkEnvPlanComparisons,
  computeWorkEnvSummary,
  evaluateRealizationTimeliness,
  getMonthLabel,
  isWorkEnvPlanRecord,
  isWorkEnvRealizationRecord,
  type PlanComparisonItem,
  type ScheduleTimelinessState,
} from '../data/workEnvironmentConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WorkEnvFactor,
  WorkEnvNabStatus,
} from '../types/hse';
import {
  buildSingleWorkEnvRealizationReport,
  buildWorkEnvPlanReport,
  buildWorkEnvRealizationReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface WorkEnvSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
  openRecordById: (id: string) => void;
}

export interface WorkEnvRealizationHandle {
  openCreateModal: (prefillPlanId?: string) => void;
  openExportReport: () => void;
  openRecordById: (id: string) => void;
}

const MAX_DOC_BYTES = 5 * 1024 * 1024;

function readWorkEnvAttachment(
  file: File,
  onLoaded: (att: ReportAttachment) => void,
  onError: (msg: string) => void
) {
  if (file.size > MAX_DOC_BYTES) {
    onError('Ukuran dokumen laporan maksimal 5 MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    onLoaded({
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      sizeBytes: file.size,
      dataUrl: String(reader.result || ''),
      uploadedAt: new Date().toISOString(),
    });
  };
  reader.onerror = () => onError('Gagal membaca file laporan hasil uji.');
  reader.readAsDataURL(file);
}

function factorBadgeClass(factor: WorkEnvFactor, isDark: boolean): string {
  switch (factor) {
    case 'Fisik':
      return isDark
        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
        : 'bg-sky-50 text-[#0054A6] border border-sky-200';
    case 'Kimia':
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
        : 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Biologi':
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
        : 'bg-emerald-50 text-[#00A651] border border-emerald-200';
    case 'Ergonomi':
      return isDark
        ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
        : 'bg-teal-50 text-teal-800 border border-teal-200';
  }
}

function timelinessBadgeClass(
  state: ScheduleTimelinessState,
  isDark: boolean
): string {
  if (state === 'Tepat Waktu' || state === 'Lebih Awal') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (state === 'Mundur dari Target') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  if (state === 'Belum Terlaksana (Lewat Target)') {
    return isDark
      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-red-50 text-red-700 border border-red-200';
  }
  return isDark
    ? 'bg-slate-800 text-slate-300 border border-slate-700'
    : 'bg-slate-100 text-slate-700 border border-slate-200';
}

function nabBadgeClass(
  nab: WorkEnvNabStatus | 'Belum Diukur',
  isDark: boolean
): string {
  if (nab === 'Memenuhi NAB') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (nab === 'Sebagian Melebihi NAB') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-800 border border-amber-200';
  }
  if (nab === 'Melebihi NAB') {
    return isDark
      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-red-50 text-red-700 border border-red-200';
  }
  return isDark
    ? 'bg-slate-800 text-slate-400 border border-slate-700'
    : 'bg-slate-100 text-slate-500 border border-slate-200';
}

function statusBadgeClass(status: RecordStatus, isDark: boolean): string {
  if (status === 'Sesuai' || status === 'Selesai') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (status === 'Perlu Tindak Lanjut' || status === 'Terlambat') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border border-sky-200';
}

// ============================================================================
// 1. RENCANA JADWAL PELAKSANAAN (KALENDER 12 BULAN + TABEL PERENCANAAN)
// ============================================================================

interface WorkEnvPlanSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onStartRealizationForPlan: (planId: string) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const WorkEnvPlanSection = forwardRef<
  WorkEnvSectionHandle,
  WorkEnvPlanSectionProps
>(function WorkEnvPlanSection(
  {
    user,
    theme,
    records,
    onCreateRecord,
    onDeleteRecord,
    onStartRealizationForPlan,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';

  const comparisons = useMemo(
    () => buildWorkEnvPlanComparisons(records),
    [records]
  );
  const summary = useMemo(() => computeWorkEnvSummary(records), [records]);

  const [viewMode, setViewMode] = useState<'both' | 'calendar' | 'table'>('both');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [factorFilter, setFactorFilter] = useState<WorkEnvFactor | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<PlanComparisonItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Create form state
  const [targetYear, setTargetYear] = useState<number>(2026);
  const [targetMonth, setTargetMonth] = useState<number>(
    new Date().getMonth() + 1
  );
  const [targetDate, setTargetDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [factor, setFactor] = useState<WorkEnvFactor>('Fisik');
  const [selectedParams, setSelectedParams] = useState<string[]>([
    WORK_ENV_PARAMETERS_BY_FACTOR.Fisik[0],
    WORK_ENV_PARAMETERS_BY_FACTOR.Fisik[1],
  ]);
  const [customParam, setCustomParam] = useState('');
  const [location, setLocation] = useState<string>(WORK_ENV_UNITS[0]);
  const [plannedPoints, setPlannedPoints] = useState<string>('12');
  const [executorType, setExecutorType] =
    useState<(typeof WORK_ENV_EXECUTOR_TYPES)[number]>('Lab Terakreditasi KAN');
  const [executorLab, setExecutorLab] = useState<string>(
    WORK_ENV_LAB_EXECUTORS[0]
  );
  const [pic, setPic] = useState<string>(user.name);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    const now = new Date();
    const m = now.getMonth() + 1;
    setTargetYear(now.getFullYear());
    setTargetMonth(m);
    setTargetDate(now.toISOString().slice(0, 10));
    setFactor('Fisik');
    setSelectedParams([
      WORK_ENV_PARAMETERS_BY_FACTOR.Fisik[0],
      WORK_ENV_PARAMETERS_BY_FACTOR.Fisik[1],
    ]);
    setCustomParam('');
    setLocation(WORK_ENV_UNITS[0]);
    setPlannedPoints('12');
    setExecutorType('Lab Terakreditasi KAN');
    setExecutorLab(WORK_ENV_LAB_EXECUTORS[0]);
    setPic(user.name);
    setNotes('');
    setFormError('');
  };

  const handleOpenCreate = () => {
    resetForm();
    setCreateOpen(true);
  };

  const handleExport = () => {
    onOpenPrintReport(buildWorkEnvPlanReport(records, user.name));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectItem?.plan.id === deleteTarget.id) setInspectItem(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: handleOpenCreate,
    openExportReport: handleExport,
    openRecordById: (id: string) => {
      const found = comparisons.find((c) => c.plan.id === id);
      if (found) setInspectItem(found);
    },
  }));

  const toggleParam = (param: string) => {
    setSelectedParams((prev) =>
      prev.includes(param) ? prev.filter((p) => p !== param) : [...prev, param]
    );
  };

  const handleFactorChange = (nextFactor: WorkEnvFactor) => {
    setFactor(nextFactor);
    setSelectedParams(WORK_ENV_PARAMETERS_BY_FACTOR[nextFactor].slice(0, 2));
  };

  const handleMonthSelect = (m: number) => {
    setTargetMonth(m);
    const paddedMonth = String(m).padStart(2, '0');
    setTargetDate(`${targetYear}-${paddedMonth}-20`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const finalParams = [
      ...selectedParams,
      ...(customParam.trim() ? [customParam.trim()] : []),
    ];
    if (finalParams.length === 0) {
      setFormError('Pilih minimal 1 jenis parameter pengukuran.');
      return;
    }
    const pts = Number(plannedPoints);
    if (!Number.isFinite(pts) || pts <= 0) {
      setFormError('Jumlah titik pengukuran rencana harus lebih dari 0.');
      return;
    }
    if (!executorLab.trim()) {
      setFormError('Pihak pelaksana / laboratorium penguji wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_pengukuran_kerja',
        subCategory: WORK_ENV_PLAN_SUBCATEGORY,
        title: `Rencana Pengukuran Faktor ${factor} — ${location}`,
        reportTitle: `Rencana Jadwal Pengukuran Faktor ${factor} (${getMonthLabel(targetMonth)} ${targetYear})`,
        location,
        date: targetDate,
        dueDate: targetDate,
        status: 'Dalam Proses',
        riskLevel: factor === 'Kimia' || factor === 'Biologi' ? 'Sedang' : 'Rendah',
        pic: pic.trim() || user.name,
        assigneeUnit: factor === 'Biologi' ? 'PPI' : 'FMSGA',
        numericValue: pts,
        numericUnit: 'Titik',
        notes:
          notes.trim() ||
          `Rencana pengukuran faktor ${factor} (${finalParams.join(', ')}) di ${location} oleh ${executorLab.trim()}.`,
        workEnvData: {
          kind: 'work_env_plan',
          factor,
          parameters: finalParams,
          targetYear,
          targetMonth,
          targetDate,
          plannedPoints: pts,
          executorLab: executorLab.trim(),
          executorType,
        },
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan rencana jadwal pelaksanaan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([2026]);
    for (const c of comparisons) yrs.add(c.targetYear);
    return Array.from(yrs).sort((a, b) => b - a);
  }, [comparisons]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return comparisons.filter((item) => {
      if (item.targetYear !== selectedYear) return false;
      if (selectedMonth !== 'ALL' && item.targetMonth !== selectedMonth) {
        return false;
      }
      if (factorFilter !== 'ALL' && item.factor !== factorFilter) return false;
      if (!q) return true;
      return [
        item.plan.code,
        item.plan.title,
        item.plan.location,
        item.factor,
        item.plan.workEnvData?.executorLab ?? '',
        ...(item.plan.workEnvData?.parameters ?? []),
        item.plan.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [comparisons, selectedYear, selectedMonth, factorFilter, searchQuery]);

  const calendarItemsByMonth = useMemo(() => {
    const map = new Map<number, PlanComparisonItem[]>();
    for (const m of WORK_ENV_MONTHS) map.set(m.num, []);
    for (const item of comparisons) {
      if (item.targetYear !== selectedYear) continue;
      if (factorFilter !== 'ALL' && item.factor !== factorFilter) continue;
      const list = map.get(item.targetMonth) ?? [];
      list.push(item);
      map.set(item.targetMonth, list);
    }
    return map;
  }, [comparisons, selectedYear, factorFilter]);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subtleSurface = isDark
    ? 'bg-slate-800/60 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';
  const inputClass = `w-full h-9 px-3 rounded-lg border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
  }`;

  const activeInspect = inspectItem
    ? comparisons.find((c) => c.plan.id === inspectItem.plan.id) ?? inspectItem
    : null;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Jadwal Direncanakan
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.totalPlans}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.totalPlannedPoints} total titik sampling target
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jadwal Sudah Terealisasi
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            {summary.completedPlans}/{summary.totalPlans}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Capaian titik: {summary.overallAchievementPct}% ({summary.totalRealizedPoints} titik)
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Dalam Proses / Terjadwal
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
            {summary.pendingPlans}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Menunggu jadwal atau penyelesaian titik
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Lewat Target Belum Realisasi
          </div>
          <div
            className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
              summary.overduePlans > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[#00A651]'
            }`}
          >
            {summary.overduePlans}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Ketepatan jadwal realisasi: {summary.onTimePct}%
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari unit, parameter, lab penguji..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Tahun {yr}
              </option>
            ))}
          </select>
          <select
            value={factorFilter}
            onChange={(e) =>
              setFactorFilter(e.target.value as WorkEnvFactor | 'ALL')
            }
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Faktor (Fisik/Kimia/Biologi/Ergonomi)</option>
            {WORK_ENV_FACTORS.map((f) => (
              <option key={f} value={f}>
                Faktor {f}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex flex-wrap max-w-full rounded-lg border p-0.5 text-xs ${
              isDark
                ? 'border-slate-700 bg-slate-800/80'
                : 'border-slate-200 bg-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('both')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                viewMode === 'both'
                  ? 'bg-[#0054A6] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Kalender + Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-[#0054A6] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Kalender
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#0054A6] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tabel
            </button>
          </div>

          <button
            type="button"
            onClick={handleExport}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Rencana
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Rencana Jadwal
          </button>
        </div>
      </div>

      {/* 12-Month Interactive Planning Calendar */}
      {(viewMode === 'both' || viewMode === 'calendar') && (
        <div className={`rounded-2xl border p-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                Kalender Rencana Pengukuran Lingkungan Kerja ({selectedYear})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Klik bulan untuk memfilter tabel perencanaan di bawah, atau klik jadwal untuk melihat detail &amp; mencatat realisasi.
              </p>
            </div>
            {selectedMonth !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedMonth('ALL')}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Tampilkan Semua Bulan (Jan–Des)
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
            {WORK_ENV_MONTHS.map((m) => {
              const items = calendarItemsByMonth.get(m.num) ?? [];
              const isSelected = selectedMonth === m.num;
              return (
                <div
                  key={m.num}
                  onClick={() =>
                    setSelectedMonth(isSelected ? 'ALL' : m.num)
                  }
                  className={`rounded-xl border p-3 transition-all cursor-pointer min-h-[104px] flex flex-col justify-between ${
                    isSelected
                      ? isDark
                        ? 'bg-[#0054A6]/20 border-[#0054A6] ring-1 ring-[#0054A6]/50'
                        : 'bg-sky-50/80 border-[#0054A6] ring-1 ring-[#0054A6]/20'
                      : isDark
                        ? 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-50/70 border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{m.label}</span>
                    {items.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#0054A6] text-white text-[10px] font-bold tabular-nums">
                        {items.length}
                      </span>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <div className="text-[10px] text-slate-400 italic mt-2">
                      Tidak ada jadwal
                    </div>
                  ) : (
                    <div className="space-y-1.5 mt-2">
                      {items.map((it) => (
                        <button
                          key={it.plan.id}
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setInspectItem(it);
                          }}
                          className={`w-full text-left px-2 py-1 rounded-lg border text-[10px] leading-tight cursor-pointer transition-colors ${
                            it.isCompleted
                              ? isDark
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : it.timeliness === 'Belum Terlaksana (Lewat Target)'
                                ? isDark
                                  ? 'bg-red-500/15 border-red-500/30 text-red-200'
                                  : 'bg-red-50 border-red-200 text-red-900'
                                : isDark
                                  ? 'bg-slate-800 border-slate-700 text-slate-200'
                                  : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="font-bold flex items-center justify-between gap-1">
                            <span>{it.factor}</span>
                            <span className="tabular-nums">
                              {it.achievementPct}%
                            </span>
                          </div>
                          <div className="truncate text-[9px] opacity-80">
                            {it.plan.location}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Planning Table */}
      {(viewMode === 'both' || viewMode === 'table') && (
        <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div
            className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2 ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div className="text-sm font-bold">
              Tabel Rencana Jadwal Pelaksanaan ({filteredItems.length} Jadwal
              {selectedMonth !== 'ALL' ? ` · ${getMonthLabel(selectedMonth)}` : ''})
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse text-xs">
              <thead>
                <tr
                  className={
                    isDark
                      ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                      : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                  }
                >
                  <th className="px-4 py-3 font-semibold">Kode &amp; Target Waktu</th>
                  <th className="px-4 py-3 font-semibold">Faktor &amp; Parameter Diukur</th>
                  <th className="px-4 py-3 font-semibold">Lokasi / Unit RS</th>
                  <th className="px-4 py-3 font-semibold">Pelaksana / Lab Penguji</th>
                  <th className="px-4 py-3 font-semibold">Progres Realisasi</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className={
                  isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
                }
              >
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Belum ada jadwal pengukuran.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const pd = item.plan.workEnvData;
                    return (
                      <tr
                        key={item.plan.id}
                        className={
                          isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                        }
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                            {item.plan.code}
                          </div>
                          <div className="font-semibold mt-0.5">
                            {getMonthLabel(item.targetMonth)} {item.targetYear}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Target: {item.targetDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${factorBadgeClass(
                              item.factor,
                              isDark
                            )}`}
                          >
                            Faktor {item.factor}
                          </span>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                            {(pd?.parameters ?? []).join(', ') || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{item.plan.location}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            Rencana: {item.plannedPoints} Titik · PIC: {item.plan.pic}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-[220px]">
                          <div className="font-semibold leading-snug">
                            {pd?.executorLab || '-'}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {pd?.executorType || 'Lab Terakreditasi KAN'}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums mb-1">
                            <span>
                              {item.realizedPoints}/{item.plannedPoints} Titik
                            </span>
                            <span>{item.achievementPct}%</span>
                          </div>
                          <div className="w-28 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mb-1">
                            <div
                              className={`h-full rounded-full ${
                                item.achievementPct >= 100
                                  ? 'bg-[#00A651]'
                                  : item.achievementPct > 0
                                    ? 'bg-[#0054A6]'
                                    : 'bg-slate-400'
                              }`}
                              style={{ width: `${item.achievementPct}%` }}
                            />
                          </div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${timelinessBadgeClass(
                              item.timeliness,
                              isDark
                            )}`}
                          >
                            {item.timeliness}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectItem(item)}
                              className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onStartRealizationForPlan(item.plan.id)
                              }
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Catat Realisasi
                            </button>
                            {onDeleteRecord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(item.plan);
                                }}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Plan Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <h3 className="text-base font-bold">
                  Input Rencana Jadwal Pelaksanaan Pengukuran
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Rencanakan target waktu, faktor &amp; parameter ukur, unit rumah sakit, serta laboratorium penguji.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-4 text-xs"
            >
              {formError && (
                <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30 px-3.5 py-2.5 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tahun *</label>
                  <input
                    type="number"
                    min={2024}
                    max={2035}
                    value={targetYear}
                    onChange={(e) => setTargetYear(Number(e.target.value))}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Target Bulan Pelaksanaan *
                  </label>
                  <select
                    value={targetMonth}
                    onChange={(e) => handleMonthSelect(Number(e.target.value))}
                    className={inputClass}
                  >
                    {WORK_ENV_MONTHS.map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Tanggal Target *
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => {
                      setTargetDate(e.target.value);
                      const m = Number(e.target.value.slice(5, 7));
                      const y = Number(e.target.value.slice(0, 4));
                      if (m >= 1 && m <= 12) setTargetMonth(m);
                      if (y >= 2024) setTargetYear(y);
                    }}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Factor Selector */}
              <div>
                <label className="block font-semibold mb-1.5">
                  Faktor Lingkungan Kerja *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WORK_ENV_FACTORS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => handleFactorChange(f)}
                      className={`h-9 rounded-lg border font-bold cursor-pointer transition-colors ${
                        factor === f
                          ? 'bg-[#0054A6] border-[#0054A6] text-white'
                          : isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Faktor {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Parameter Checkboxes */}
              <div className={`rounded-xl border p-3.5 space-y-2 ${subtleSurface}`}>
                <div className="font-semibold">
                  Jenis Parameter yang Diukur (Faktor {factor}) *
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {WORK_ENV_PARAMETERS_BY_FACTOR[factor].map((param) => {
                    const checked = selectedParams.includes(param);
                    return (
                      <label
                        key={param}
                        className="flex items-center gap-2 cursor-pointer py-1"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParam(param)}
                          className="rounded border-slate-300 text-[#0054A6]"
                        />
                        <span>{param}</span>
                      </label>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={customParam}
                  onChange={(e) => setCustomParam(e.target.value)}
                  placeholder="Tambah parameter spesifik lainnya (opsional)..."
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Lokasi / Unit Rumah Sakit *
                  </label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                  >
                    {WORK_ENV_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Jumlah Titik Rencana *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={plannedPoints}
                    onChange={(e) => setPlannedPoints(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Kategori Pelaksana
                  </label>
                  <select
                    value={executorType}
                    onChange={(e) =>
                      setExecutorType(
                        e.target.value as (typeof WORK_ENV_EXECUTOR_TYPES)[number]
                      )
                    }
                    className={inputClass}
                  >
                    {WORK_ENV_EXECUTOR_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Pihak Pelaksana / Laboratorium Penguji *
                  </label>
                  <input
                    list="work-env-lab-options"
                    value={executorLab}
                    onChange={(e) => setExecutorLab(e.target.value)}
                    required
                    className={inputClass}
                  />
                  <datalist id="work-env-lab-options">
                    {WORK_ENV_LAB_EXECUTORS.map((lab) => (
                      <option key={lab} value={lab} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">PIC / Penanggung Jawab</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Catatan Perencanaan</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Keterangan ruang kritis, koordinasi unit, atau persiapan sampling..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Menyimpan...' : 'Simpan Rencana Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Plan Modal */}
      {activeInspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                    {activeInspect.plan.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${factorBadgeClass(
                      activeInspect.factor,
                      isDark
                    )}`}
                  >
                    Faktor {activeInspect.factor}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-0.5">
                  {activeInspect.plan.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">
                    Target Waktu
                  </div>
                  <div className="font-bold mt-0.5">
                    {getMonthLabel(activeInspect.targetMonth)} {activeInspect.targetYear}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {activeInspect.targetDate}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">
                    Rencana vs Realisasi
                  </div>
                  <div className="font-bold mt-0.5 tabular-nums text-[#0054A6] dark:text-sky-400">
                    {activeInspect.realizedPoints}/{activeInspect.plannedPoints} Titik ({activeInspect.achievementPct}%)
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">
                    Ketepatan Jadwal
                  </div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.timeliness}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">
                    Hasil NAB
                  </div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.nabStatus}
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border p-3.5 space-y-2 ${subtleSurface}`}>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Lokasi / Unit Rumah Sakit
                  </span>
                  <span className="font-semibold">{activeInspect.plan.location}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Pihak Pelaksana / Laboratorium Penguji
                  </span>
                  <span className="font-semibold">
                    {activeInspect.plan.workEnvData?.executorLab || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Parameter yang Diukur
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(activeInspect.plan.workEnvData?.parameters ?? []).map((p) => (
                      <span
                        key={p}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          isDark
                            ? 'bg-slate-800 text-slate-200 border border-slate-700'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {activeInspect.plan.notes && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase font-bold text-slate-500 mb-1">
                    Catatan Perencanaan
                  </div>
                  <p>{activeInspect.plan.notes}</p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const id = activeInspect.plan.id;
                    setInspectItem(null);
                    onStartRealizationForPlan(id);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  Catat Realisasi untuk Jadwal Ini
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
        itemDetail={
          deleteTarget ? `${deleteTarget.code} · ${deleteTarget.date}` : undefined
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});

// ============================================================================
// 2. REALISASI JADWAL PELAKSANAAN (PERBANDINGAN RENCANA VS REALISASI + ARSIP)
// ============================================================================

interface WorkEnvRealizationSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    note: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const WorkEnvRealizationSection = forwardRef<
  WorkEnvRealizationHandle,
  WorkEnvRealizationSectionProps
>(function WorkEnvRealizationSection(
  {
    user,
    theme,
    records,
    onCreateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const canUpdateStatus =
    user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const plans = useMemo(
    () => records.filter(isWorkEnvPlanRecord),
    [records]
  );
  const realizations = useMemo(
    () =>
      records
        .filter(isWorkEnvRealizationRecord)
        .sort((a, b) =>
          (b.workEnvData?.actualDate || b.date).localeCompare(
            a.workEnvData?.actualDate || a.date
          )
        ),
    [records]
  );
  const summary = useMemo(() => computeWorkEnvSummary(records), [records]);
  const factorBreakdown = useMemo(
    () => buildWorkEnvFactorBreakdown(records),
    [records]
  );

  const planById = useMemo(
    () => new Map(plans.map((p) => [p.id, p])),
    [plans]
  );
  const planByCode = useMemo(
    () => new Map(plans.map((p) => [p.code, p])),
    [plans]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [factorFilter, setFactorFilter] = useState<WorkEnvFactor | 'ALL'>('ALL');
  const [nabFilter, setNabFilter] = useState<WorkEnvNabStatus | 'ALL'>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [prefillBanner, setPrefillBanner] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form state
  const [linkedPlanId, setLinkedPlanId] = useState<string>('');
  const [factor, setFactor] = useState<WorkEnvFactor>('Fisik');
  const [selectedParams, setSelectedParams] = useState<string[]>([]);
  const [location, setLocation] = useState<string>(WORK_ENV_UNITS[0]);
  const [targetDate, setTargetDate] = useState<string>('');
  const [plannedPoints, setPlannedPoints] = useState<string>('12');
  const [actualDate, setActualDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [realizedPoints, setRealizedPoints] = useState<string>('12');
  const [executorLab, setExecutorLab] = useState<string>(
    WORK_ENV_LAB_EXECUTORS[0]
  );
  const [reportNumber, setReportNumber] = useState('');
  const [nabStatus, setNabStatus] = useState<WorkEnvNabStatus>('Memenuhi NAB');
  const [recordStatus, setRecordStatus] = useState<RecordStatus>('Selesai');
  const [pic, setPic] = useState<string>(user.name);
  const [measuredSummary, setMeasuredSummary] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>();
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Status update / verify state in detail modal
  const [statusUpdateValue, setStatusUpdateValue] =
    useState<RecordStatus>('Selesai');
  const [statusUpdateNote, setStatusUpdateNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const applyPlanSelection = (planId: string, showBanner = false) => {
    setLinkedPlanId(planId);
    const plan = planById.get(planId);
    if (!plan) {
      setPrefillBanner('');
      return;
    }
    const pd = plan.workEnvData;
    const f = pd?.factor ?? 'Fisik';
    setFactor(f);
    setSelectedParams(
      pd?.parameters?.length
        ? pd.parameters
        : WORK_ENV_PARAMETERS_BY_FACTOR[f].slice(0, 2)
    );
    setLocation(plan.location);
    setTargetDate(pd?.targetDate || plan.dueDate || plan.date);
    setPlannedPoints(String(pd?.plannedPoints ?? plan.numericValue ?? 12));
    setRealizedPoints(String(pd?.plannedPoints ?? plan.numericValue ?? 12));
    setExecutorLab(pd?.executorLab || WORK_ENV_LAB_EXECUTORS[0]);
    if (showBanner) {
      setPrefillBanner(
        `Terhubung ke Rencana ${plan.code} (${getMonthLabel(pd?.targetMonth ?? 1)} ${pd?.targetYear ?? 2026} · ${plan.location}).`
      );
    }
  };

  const openModal = (prefillPlanId?: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setActualDate(today);
    setReportNumber('');
    setNabStatus('Memenuhi NAB');
    setRecordStatus('Selesai');
    setPic(user.name);
    setMeasuredSummary('');
    setRecommendation('');
    setAttachment(undefined);
    setFormError('');

    if (prefillPlanId && planById.has(prefillPlanId)) {
      applyPlanSelection(prefillPlanId, true);
    } else if (plans.length > 0) {
      applyPlanSelection(plans[0].id, false);
      setPrefillBanner('');
    } else {
      setLinkedPlanId('');
      setFactor('Fisik');
      setSelectedParams(WORK_ENV_PARAMETERS_BY_FACTOR.Fisik.slice(0, 2));
      setLocation(WORK_ENV_UNITS[0]);
      setTargetDate(today);
      setPlannedPoints('12');
      setRealizedPoints('12');
      setExecutorLab(WORK_ENV_LAB_EXECUTORS[0]);
      setPrefillBanner('');
    }
    setCreateOpen(true);
  };

  const handleExportArchive = () => {
    onOpenPrintReport(buildWorkEnvRealizationReport(records, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: openModal,
    openExportReport: handleExportArchive,
    openRecordById: (id: string) => {
      const found = realizations.find((r) => r.id === id);
      if (found) {
        setStatusUpdateValue(found.status);
        setStatusUpdateNote('');
        setInspectRecord(found);
      }
    },
  }));

  const livePlannedNum = Math.max(0, Number(plannedPoints) || 0);
  const liveRealizedNum = Math.max(0, Number(realizedPoints) || 0);
  const liveAchievementPct =
    livePlannedNum > 0
      ? Math.min(100, Math.round((liveRealizedNum / livePlannedNum) * 100))
      : 100;
  const liveTimeliness = evaluateRealizationTimeliness(
    actualDate,
    targetDate || undefined
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    readWorkEnvAttachment(file, setAttachment, setFormError);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!actualDate) {
      setFormError('Tanggal aktual pelaksanaan wajib diisi.');
      return;
    }
    if (liveRealizedNum <= 0) {
      setFormError('Jumlah titik pengukuran terealisasi harus lebih dari 0.');
      return;
    }

    const linkedPlan = linkedPlanId ? planById.get(linkedPlanId) : undefined;
    const effectiveStatus: RecordStatus =
      nabStatus !== 'Memenuhi NAB'
        ? 'Perlu Tindak Lanjut'
        : liveAchievementPct < 100
          ? 'Dalam Proses'
          : recordStatus;

    const targetMonthNum = targetDate
      ? Number(targetDate.slice(5, 7)) || Number(actualDate.slice(5, 7))
      : Number(actualDate.slice(5, 7));
    const targetYearNum = targetDate
      ? Number(targetDate.slice(0, 4)) || Number(actualDate.slice(0, 4))
      : Number(actualDate.slice(0, 4));

    setSubmitting(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_pengukuran_kerja',
        subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
        title: `Realisasi Pengukuran Faktor ${factor} — ${location} (${liveRealizedNum}/${livePlannedNum || liveRealizedNum} Titik)`,
        reportTitle: `Laporan Hasil Pengukuran Faktor ${factor} (${reportNumber.trim() || actualDate})`,
        location,
        date: actualDate,
        status: effectiveStatus,
        riskLevel:
          nabStatus === 'Melebihi NAB'
            ? 'Tinggi'
            : nabStatus === 'Sebagian Melebihi NAB'
              ? 'Sedang'
              : 'Rendah',
        pic: pic.trim() || user.name,
        assigneeUnit: factor === 'Biologi' ? 'PPI' : 'FMSGA',
        numericValue: liveRealizedNum,
        numericTarget: livePlannedNum || liveRealizedNum,
        numericUnit: 'Titik',
        secondaryValue: liveAchievementPct,
        secondaryLabel: 'Capaian (%)',
        documentRef: reportNumber.trim() || undefined,
        notes:
          measuredSummary.trim() ||
          `Realisasi pengukuran faktor ${factor} (${liveRealizedNum}/${livePlannedNum || liveRealizedNum} titik, ${liveAchievementPct}%). Status jadwal: ${liveTimeliness.label}. Evaluasi NAB: ${nabStatus}.`,
        attachment,
        workEnvData: {
          kind: 'work_env_realization',
          factor,
          parameters:
            selectedParams.length > 0
              ? selectedParams
              : WORK_ENV_PARAMETERS_BY_FACTOR[factor].slice(0, 2),
          targetYear: linkedPlan?.workEnvData?.targetYear ?? targetYearNum,
          targetMonth: linkedPlan?.workEnvData?.targetMonth ?? targetMonthNum,
          targetDate: targetDate || linkedPlan?.workEnvData?.targetDate,
          plannedPoints: livePlannedNum || liveRealizedNum,
          executorLab: executorLab.trim() || WORK_ENV_LAB_EXECUTORS[0],
          executorType:
            linkedPlan?.workEnvData?.executorType ?? 'Lab Terakreditasi KAN',
          linkedPlanId: linkedPlan?.id,
          linkedPlanCode: linkedPlan?.code,
          actualDate,
          realizedPoints: liveRealizedNum,
          reportNumber: reportNumber.trim() || undefined,
          nabStatus,
          measuredSummary: measuredSummary.trim() || undefined,
          recommendation: recommendation.trim() || undefined,
        },
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan realisasi pengukuran.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!inspectRecord) return;
    setUpdatingStatus(true);
    try {
      await onVerifyRecord(
        inspectRecord.id,
        statusUpdateValue,
        statusUpdateNote.trim() ||
          `Pembaruan status realisasi pengukuran (${statusUpdateValue})`
      );
      setStatusUpdateNote('');
      setInspectRecord(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredRealizations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return realizations.filter((rec) => {
      const wd = rec.workEnvData;
      if (factorFilter !== 'ALL' && (wd?.factor ?? 'Fisik') !== factorFilter) {
        return false;
      }
      if (
        nabFilter !== 'ALL' &&
        (wd?.nabStatus ?? 'Memenuhi NAB') !== nabFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.location,
        wd?.linkedPlanCode ?? '',
        wd?.reportNumber ?? '',
        wd?.executorLab ?? '',
        wd?.factor ?? '',
        rec.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [realizations, searchQuery, factorFilter, nabFilter]);

  // Saringan Tahun+Bulan tampilan berdasarkan tanggal aktual pengukuran;
  // ekspor tetap memakai seluruh records seperti sebelumnya.
  const ym = useYearMonthFilter(
    filteredRealizations,
    (rec) => rec.workEnvData?.actualDate || rec.date
  );
  const visibleRealizations = ym.filtered;

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subtleSurface = isDark
    ? 'bg-slate-800/60 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';
  const inputClass = `w-full h-9 px-3 rounded-lg border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
  }`;
  const gridStroke = isDark ? '#334155' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#cbd5e1',
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#f1f5f9' : '#0f172a',
  };

  const activeInspect = inspectRecord
    ? realizations.find((r) => r.id === inspectRecord.id) ?? inspectRecord
    : null;

  return (
    <div className="space-y-5">
      {/* Comparison KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Capaian Rencana vs Realisasi
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.overallAchievementPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.totalRealizedPoints} dari {summary.totalPlannedPoints} titik rencana
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ketepatan Waktu Jadwal
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            {summary.onTimePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.onTimeCount} realisasi tepat waktu / lebih awal
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kepatuhan Hasil NAB
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            {summary.nabCompliancePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.nabCompliantRealizations}/{summary.totalRealizations} arsip memenuhi NAB
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Arsip Realisasi &amp; LHU
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
            {summary.totalRealizations}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Laporan hasil pengukuran terdokumentasi
          </div>
        </div>
      </div>

      {/* Plan vs Realization Comparison Visual by Factor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-7 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="mb-4">
            <h3 className="text-base font-bold">
              Perbandingan Rencana vs Realisasi per Faktor Lingkungan Kerja
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Jumlah titik sampling direncanakan dibandingkan dengan titik terealisasi untuk Faktor Fisik, Kimia, Biologi, dan Ergonomi.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={factorBreakdown}
                margin={{ top: 8, right: 16, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="factor" tick={{ fill: tickFill, fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={44} />
                <YAxis tick={{ fill: tickFill, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="plannedPoints"
                  name="Rencana Titik"
                  fill="#0284C7"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="realizedPoints"
                  name="Realisasi Titik"
                  fill="#00A651"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`lg:col-span-5 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="mb-3">
            <h3 className="text-base font-bold">
              Indikator Kesesuaian per Faktor
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Persentase ketercapaian realisasi terhadap rencana jadwal tiap faktor.
            </p>
          </div>
          <div className="space-y-2.5">
            {factorBreakdown.map((fb) => (
              <div
                key={fb.factor}
                className={`rounded-xl border p-3 text-xs ${subtleSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">Faktor {fb.factor}</span>
                  <span className="font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
                    {fb.achievementPct}% ({fb.realizedPoints}/{fb.plannedPoints} titik)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      fb.achievementPct >= 100
                        ? 'bg-[#00A651]'
                        : 'bg-[#0054A6]'
                    }`}
                    style={{ width: `${fb.achievementPct}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-500 flex justify-between">
                  <span>
                    {fb.completedPlanCount}/{fb.planCount} jadwal tuntas
                  </span>
                  <span>{fb.nabCompliantCount} memenuhi NAB</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode realisasi, no. LHU, unit..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <select
            value={factorFilter}
            onChange={(e) =>
              setFactorFilter(e.target.value as WorkEnvFactor | 'ALL')
            }
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Faktor</option>
            {WORK_ENV_FACTORS.map((f) => (
              <option key={f} value={f}>
                Faktor {f}
              </option>
            ))}
          </select>
          <select
            value={nabFilter}
            onChange={(e) =>
              setNabFilter(e.target.value as WorkEnvNabStatus | 'ALL')
            }
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Status NAB</option>
            {WORK_ENV_NAB_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <YearMonthFilter
            idPrefix="workenv-realization"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="realisasi"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportArchive}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Realisasi
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat &amp; Unggah Realisasi
          </button>
        </div>
      </div>

      {/* Realization Archive Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Kode &amp; Tanggal Aktual</th>
                <th className="px-4 py-3 font-semibold">Faktor, Unit &amp; Rencana Terkait</th>
                <th className="px-4 py-3 font-semibold">Rencana vs Realisasi</th>
                <th className="px-4 py-3 font-semibold">Kesesuaian Jadwal &amp; NAB</th>
                <th className="px-4 py-3 font-semibold">Laporan Hasil Uji &amp; Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {visibleRealizations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Belum ada realisasi pengukuran.
                  </td>
                </tr>
              ) : (
                visibleRealizations.map((rec) => {
                  const wd = rec.workEnvData;
                  const linkedPlan = wd?.linkedPlanId
                    ? planById.get(wd.linkedPlanId)
                    : wd?.linkedPlanCode
                      ? planByCode.get(wd.linkedPlanCode)
                      : undefined;
                  const plannedPts =
                    wd?.plannedPoints ??
                    linkedPlan?.workEnvData?.plannedPoints ??
                    rec.numericTarget ??
                    rec.numericValue ??
                    0;
                  const realizedPts = wd?.realizedPoints ?? rec.numericValue ?? 0;
                  const pct =
                    plannedPts > 0
                      ? Math.min(100, Math.round((realizedPts / plannedPts) * 100))
                      : 100;
                  const actualIso = wd?.actualDate || rec.date;
                  const targetIso =
                    wd?.targetDate ||
                    linkedPlan?.workEnvData?.targetDate ||
                    linkedPlan?.dueDate;
                  const timeliness = evaluateRealizationTimeliness(
                    actualIso,
                    targetIso,
                    wd?.targetYear,
                    wd?.targetMonth
                  );
                  const nab = wd?.nabStatus ?? 'Memenuhi NAB';

                  return (
                    <tr
                      key={rec.id}
                      className={
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="font-semibold mt-0.5">{actualIso}</div>
                        {targetIso && (
                          <div className="text-[10px] text-slate-500">
                            Target: {targetIso}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${factorBadgeClass(
                              wd?.factor ?? 'Fisik',
                              isDark
                            )}`}
                          >
                            Faktor {wd?.factor ?? 'Fisik'}
                          </span>
                          {wd?.linkedPlanCode && (
                            <span className="font-mono text-[10px] text-slate-500">
                              Ref: {wd.linkedPlanCode}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold">{rec.location}</div>
                        <div className="text-[11px] text-slate-500">
                          {wd?.executorLab || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-bold tabular-nums">
                          {realizedPts}/{plannedPts} Titik ({pct}%)
                        </div>
                        <div className="w-28 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-[#00A651]' : 'bg-[#0054A6]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${timelinessBadgeClass(
                              timeliness.state,
                              isDark
                            )}`}
                          >
                            <Clock className="w-3 h-3" />
                            {timeliness.label}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${nabBadgeClass(
                              nab,
                              isDark
                            )}`}
                          >
                            {nab === 'Memenuhi NAB' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            {nab}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px] font-semibold flex items-center gap-1.5">
                          <span>{wd?.reportNumber || rec.documentRef || '-'}</span>
                          {rec.attachment && (
                            <span className="inline-flex items-center gap-0.5 text-[#0054A6] dark:text-sky-400">
                              <Paperclip className="w-3 h-3" />
                              File
                            </span>
                          )}
                        </div>
                        <div className="mt-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(
                              rec.status,
                              isDark
                            )}`}
                          >
                            {rec.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setStatusUpdateValue(rec.status);
                              setStatusUpdateNote('');
                              setInspectRecord(rec);
                            }}
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleWorkEnvRealizationReport(
                                  rec,
                                  linkedPlan,
                                  user.name
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            Export
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Realization Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <h3 className="text-base font-bold">
                  Pencatatan &amp; Unggah Realisasi Jadwal Pelaksanaan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Catat tanggal aktual pelaksanaan, unggah laporan hasil uji (PDF/gambar), dan bandingkan kesesuaian terhadap rencana.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-4 text-xs"
            >
              {prefillBanner && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 ${
                    isDark
                      ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                      : 'bg-sky-50 border-sky-200 text-[#0054A6]'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" />
                  <span>{prefillBanner}</span>
                </div>
              )}

              {formError && (
                <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30 px-3.5 py-2.5 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              {/* Link to Existing Plan */}
              <div>
                <label className="block font-semibold mb-1">
                  Hubungkan ke Rencana Jadwal Pelaksanaan
                </label>
                <select
                  value={linkedPlanId}
                  onChange={(e) => applyPlanSelection(e.target.value, false)}
                  className={inputClass}
                >
                  <option value="">-- Pencatatan Mandiri (Tanpa Link Rencana) --</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · Faktor {p.workEnvData?.factor ?? 'Fisik'} ·{' '}
                      {getMonthLabel(p.workEnvData?.targetMonth ?? 1)}{' '}
                      {p.workEnvData?.targetYear ?? 2026} — {p.location} (
                      {p.workEnvData?.plannedPoints ?? p.numericValue ?? 0} Titik)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Tanggal Aktual Pelaksanaan *
                  </label>
                  <input
                    type="date"
                    value={actualDate}
                    onChange={(e) => setActualDate(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Tanggal Target Rencana
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Faktor Lingkungan Kerja *
                  </label>
                  <select
                    value={factor}
                    onChange={(e) => setFactor(e.target.value as WorkEnvFactor)}
                    className={inputClass}
                  >
                    {WORK_ENV_FACTORS.map((f) => (
                      <option key={f} value={f}>
                        Faktor {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Lokasi / Unit Rumah Sakit *
                  </label>
                  <input
                    list="work-env-units-real"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                    className={inputClass}
                  />
                  <datalist id="work-env-units-real">
                    {WORK_ENV_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Titik Rencana
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={plannedPoints}
                    onChange={(e) => setPlannedPoints(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Titik Terealisasi *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={realizedPoints}
                    onChange={(e) => setRealizedPoints(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Live Comparison Preview Strip */}
              <div
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 ${subtleSurface}`}
              >
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Indikator Kesesuaian Otomatis (Rencana vs Realisasi)
                  </div>
                  <div className="font-bold mt-0.5 tabular-nums">
                    Capaian Titik: {liveRealizedNum}/{livePlannedNum || liveRealizedNum} ({liveAchievementPct}%)
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${timelinessBadgeClass(
                    liveTimeliness.state,
                    isDark
                  )}`}
                >
                  {liveTimeliness.label}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Hasil Kesesuaian NAB *
                  </label>
                  <select
                    value={nabStatus}
                    onChange={(e) =>
                      setNabStatus(e.target.value as WorkEnvNabStatus)
                    }
                    className={inputClass}
                  >
                    {WORK_ENV_NAB_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Status Pelaksanaan
                  </label>
                  <select
                    value={recordStatus}
                    onChange={(e) =>
                      setRecordStatus(e.target.value as RecordStatus)
                    }
                    className={inputClass}
                  >
                    <option value="Selesai">Selesai</option>
                    <option value="Sesuai">Sesuai</option>
                    <option value="Dalam Proses">Dalam Proses</option>
                    <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Nomor Laporan / LHU
                  </label>
                  <input
                    type="text"
                    value={reportNumber}
                    onChange={(e) => setReportNumber(e.target.value)}
                    placeholder="LHU/UP/2026/12-005"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Laboratorium / Pihak Pelaksana *
                  </label>
                  <input
                    list="work-env-lab-real"
                    value={executorLab}
                    onChange={(e) => setExecutorLab(e.target.value)}
                    required
                    className={inputClass}
                  />
                  <datalist id="work-env-lab-real">
                    {WORK_ENV_LAB_EXECUTORS.map((lab) => (
                      <option key={lab} value={lab} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold mb-1">PIC / Evaluator</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-3">
                  <div>
                    <label className="block font-semibold mb-1">
                      Ringkasan Hasil Pengukuran &amp; Evaluasi NAB
                    </label>
                    <textarea
                      rows={2}
                      value={measuredSummary}
                      onChange={(e) => setMeasuredSummary(e.target.value)}
                      placeholder="Contoh: Pencahayaan 320 Lux, kebisingan 44 dBA, angka kuman udara 12 CFU/m³ (memenuhi NAB)..."
                      className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Rekomendasi / Tindak Lanjut Perbaikan
                    </label>
                    <textarea
                      rows={2}
                      value={recommendation}
                      onChange={(e) => setRecommendation(e.target.value)}
                      placeholder="Saran pengendalian teknis/administratif atau jadwal uji ulang bila ada deviasi NAB..."
                      className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    Unggah Dokumen Laporan Hasil Uji (PDF / Gambar)
                  </label>
                  <label
                    className={`flex flex-col items-center justify-center gap-1.5 h-32 px-3 rounded-xl border border-dashed cursor-pointer text-center ${
                      isDark
                        ? 'border-slate-700 hover:border-sky-500 text-slate-300'
                        : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                    }`}
                  >
                    <Upload className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {attachment
                        ? attachment.fileName
                        : 'Pilih file laporan hasil uji (maks. 5 MB)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Menyimpan...' : 'Simpan Realisasi Pengukuran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail & Status Update Modal */}
      {activeInspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                    {activeInspect.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${factorBadgeClass(
                      activeInspect.workEnvData?.factor ?? 'Fisik',
                      isDark
                    )}`}
                  >
                    Faktor {activeInspect.workEnvData?.factor ?? 'Fisik'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(
                      activeInspect.status,
                      isDark
                    )}`}
                  >
                    {activeInspect.status}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-0.5">
                  {activeInspect.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {(() => {
                const wd = activeInspect.workEnvData;
                const linkedPlan = wd?.linkedPlanId
                  ? planById.get(wd.linkedPlanId)
                  : wd?.linkedPlanCode
                    ? planByCode.get(wd.linkedPlanCode)
                    : undefined;
                const plannedPts =
                  wd?.plannedPoints ??
                  linkedPlan?.workEnvData?.plannedPoints ??
                  activeInspect.numericTarget ??
                  activeInspect.numericValue ??
                  0;
                const realizedPts =
                  wd?.realizedPoints ?? activeInspect.numericValue ?? 0;
                const pct =
                  plannedPts > 0
                    ? Math.min(100, Math.round((realizedPts / plannedPts) * 100))
                    : 100;
                const timeliness = evaluateRealizationTimeliness(
                  wd?.actualDate || activeInspect.date,
                  wd?.targetDate || linkedPlan?.workEnvData?.targetDate,
                  wd?.targetYear,
                  wd?.targetMonth
                );

                return (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                        <div className="text-[10px] uppercase text-slate-500">
                          Tanggal Aktual
                        </div>
                        <div className="font-bold mt-0.5">
                          {wd?.actualDate || activeInspect.date}
                        </div>
                        {wd?.targetDate && (
                          <div className="text-[10px] text-slate-500">
                            Target: {wd.targetDate}
                          </div>
                        )}
                      </div>
                      <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                        <div className="text-[10px] uppercase text-slate-500">
                          Capaian Titik
                        </div>
                        <div className="font-bold mt-0.5 tabular-nums text-[#0054A6] dark:text-sky-400">
                          {realizedPts}/{plannedPts} ({pct}%)
                        </div>
                      </div>
                      <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                        <div className="text-[10px] uppercase text-slate-500">
                          Ketepatan Jadwal
                        </div>
                        <div className="font-bold mt-0.5">{timeliness.label}</div>
                      </div>
                      <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                        <div className="text-[10px] uppercase text-slate-500">
                          Status NAB
                        </div>
                        <div className="font-bold mt-0.5">
                          {wd?.nabStatus ?? 'Memenuhi NAB'}
                        </div>
                      </div>
                    </div>

                    <div className={`rounded-xl border p-3.5 space-y-2 ${subtleSurface}`}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Lokasi / Unit
                          </span>
                          <span className="font-semibold">
                            {activeInspect.location}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Laboratorium &amp; No. Laporan
                          </span>
                          <span className="font-semibold">
                            {wd?.executorLab || '-'} ·{' '}
                            {wd?.reportNumber || activeInspect.documentRef || '-'}
                          </span>
                        </div>
                      </div>
                      {(wd?.parameters ?? []).length > 0 && (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                            Parameter Terukur
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(wd?.parameters ?? []).map((p) => (
                              <span
                                key={p}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                  isDark
                                    ? 'bg-slate-800 text-slate-200 border border-slate-700'
                                    : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {(wd?.measuredSummary || activeInspect.notes) && (
                      <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                        <div className="font-bold uppercase text-[10px] text-slate-500 mb-1">
                          Ringkasan Hasil Pengukuran
                        </div>
                        <p className="leading-relaxed">
                          {wd?.measuredSummary || activeInspect.notes}
                        </p>
                      </div>
                    )}

                    {wd?.recommendation && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-3.5">
                        <div className="font-bold uppercase text-[10px] text-amber-800 dark:text-amber-300 mb-1">
                          Rekomendasi &amp; Tindak Lanjut
                        </div>
                        <p>{wd.recommendation}</p>
                      </div>
                    )}

                    {activeInspect.attachment?.dataUrl && (
                      <div
                        className={`rounded-xl border p-3.5 ${subtleSurface} space-y-2`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold flex items-center gap-1.5 text-[11px] uppercase text-slate-500">
                            <FileText className="w-3.5 h-3.5" />
                            Dokumen Laporan Hasil Uji (
                            {activeInspect.attachment.fileName})
                          </div>
                          <a
                            href={activeInspect.attachment.dataUrl}
                            download={activeInspect.attachment.fileName}
                            className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 font-semibold hover:underline"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            Unduh Dokumen
                          </a>
                        </div>
                        {activeInspect.attachment.mimeType.startsWith('image/') && (
                          <img
                            src={activeInspect.attachment.dataUrl}
                            alt={activeInspect.attachment.fileName}
                            className="max-h-56 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                          />
                        )}
                        {activeInspect.attachment.mimeType === 'application/pdf' && (
                          <iframe
                            title={activeInspect.attachment.fileName}
                            src={activeInspect.attachment.dataUrl}
                            className="w-full h-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                          />
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(
                            buildSingleWorkEnvRealizationReport(
                              activeInspect,
                              linkedPlan,
                              user.name
                            )
                          )
                        }
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                      >
                        <FileDown className="w-4 h-4" />
                        Export Lembar Realisasi (PDF / Word)
                      </button>
                    </div>

                    {canUpdateStatus && (
                      <div
                        className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}
                      >
                        <div className="font-semibold">
                          Pembaruan Status &amp; Verifikasi Realisasi
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={statusUpdateValue}
                            onChange={(e) =>
                              setStatusUpdateValue(e.target.value as RecordStatus)
                            }
                            className={inputClass}
                          >
                            <option value="Selesai">Selesai</option>
                            <option value="Sesuai">Sesuai</option>
                            <option value="Dalam Proses">Dalam Proses</option>
                            <option value="Perlu Tindak Lanjut">
                              Perlu Tindak Lanjut
                            </option>
                          </select>
                          <input
                            type="text"
                            value={statusUpdateNote}
                            onChange={(e) => setStatusUpdateNote(e.target.value)}
                            placeholder="Catatan pembaruan status / verifikasi..."
                            className={`${inputClass} sm:col-span-2`}
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={updatingStatus}
                            onClick={handleUpdateStatus}
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {updatingStatus
                              ? 'Menyimpan...'
                              : 'Simpan Pembaruan Status'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {deleteError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
        itemDetail={
          deleteTarget ? `${deleteTarget.code} · ${deleteTarget.date}` : undefined
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});
