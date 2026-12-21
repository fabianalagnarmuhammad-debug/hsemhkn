import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileDown,
  Filter,
  Flame,
  GitBranch,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  PEST_HOTSPOT_THRESHOLD,
  PEST_HOSPITAL_UNITS,
  PEST_MONTHLY_TARGET_MAX,
  PEST_RCA_FACTOR_CATEGORIES,
  PEST_RCA_SUBCATEGORY,
  PEST_TYPES,
  buildPestMonthlyBreakdown,
  buildPestTypeBreakdown,
  buildPestUnitBreakdown,
  createDefaultRcaCorrectiveAction,
  filterPestSourceRecords,
  formatPestMonthLabel,
  getPestCaseCount,
  isPestComplaintRecord,
  isPestFindingRecord,
  isPestRcaRecord,
  type PestMonitoringFilter,
} from '../data/pestControlConfig';
import type {
  HseRecord,
  PestRcaCorrectiveAction,
  PestRcaFactorCategory,
  PestRcaFactorEntry,
  PestType,
  RecordStatus,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildPestMonitoringTrendReport,
  buildPestRcaArchiveReport,
  buildSinglePestRcaReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import type { PestRcaPrefill } from './PestControlSourceSections';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

const PEST_CHART_COLORS = [
  '#0054A6',
  '#00A651',
  '#0284C7',
  '#D97706',
  '#DC2626',
  '#0D9488',
  '#475569',
  '#64748B',
];

function riskBadgeClass(risk: RiskLevel | undefined, isDark: boolean): string {
  if (risk === 'Kritis' || risk === 'Tinggi') {
    return isDark
      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-red-50 text-red-700 border border-red-200';
  }
  if (risk === 'Sedang') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
    : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
}

function statusBadgeClass(status: string, isDark: boolean): string {
  if (status === 'Selesai' || status === 'Sesuai') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (status === 'Perlu Tindak Lanjut' || status === 'Terlambat' || status === 'Belum Dimulai') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border border-sky-200';
}

function truncateLabel(text: string, maxLen = 24): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

// ============================================================================
// 1. GRAFIK PEMANTAUAN TERINTEGRASI (KOMPLAIN UNIT HARIAN + TEMUAN PETUGAS)
// ============================================================================

export interface PestMonitoringChartsHandle {
  openExportReport: () => void;
}

interface PestMonitoringChartsProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onStartRcaForPrefill: (prefill: PestRcaPrefill) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const PestMonitoringChartsSection = forwardRef<
  PestMonitoringChartsHandle,
  PestMonitoringChartsProps
>(function PestMonitoringChartsSection(
  { user, theme, records, onStartRcaForPrefill, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';

  const [monthKey, setMonthKey] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [pestFilter, setPestFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'COMPLAINT' | 'FINDING'>('ALL');

  const filter: PestMonitoringFilter = useMemo(
    () => ({
      monthKey,
      unit: unitFilter,
      pestType: pestFilter,
      source: sourceFilter,
    }),
    [monthKey, unitFilter, pestFilter, sourceFilter]
  );

  const hasActiveFilter =
    monthKey !== 'ALL' ||
    unitFilter !== 'ALL' ||
    pestFilter !== 'ALL' ||
    sourceFilter !== 'ALL';

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    for (const r of records) {
      if (isPestComplaintRecord(r) || isPestFindingRecord(r)) {
        const mk = r.date.slice(0, 7);
        if (mk.length === 7) months.add(mk);
      }
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const availableUnits = useMemo(() => {
    const units = new Set<string>();
    for (const r of records) {
      if (isPestComplaintRecord(r) || isPestFindingRecord(r)) {
        if (r.location) units.add(r.location);
      }
    }
    return Array.from(units).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredSourceRecords = useMemo(
    () => filterPestSourceRecords(records, filter),
    [records, filter]
  );
  const monthlyData = useMemo(
    () => buildPestMonthlyBreakdown(records, filter),
    [records, filter]
  );
  const unitData = useMemo(
    () => buildPestUnitBreakdown(records, filter),
    [records, filter]
  );
  const typeData = useMemo(
    () => buildPestTypeBreakdown(records, filter),
    [records, filter]
  );

  const summary = useMemo(() => {
    let totalKomplain = 0;
    let totalTemuan = 0;
    for (const rec of filteredSourceRecords) {
      const cnt = getPestCaseCount(rec);
      if (isPestComplaintRecord(rec)) totalKomplain += cnt;
      else if (isPestFindingRecord(rec)) totalTemuan += cnt;
    }
    const hotspots = unitData.filter((u) => u.isHotspot);
    const hotspotsCoveredByRca = hotspots.filter((u) => u.hasRca).length;
    const latestMonth = monthlyData[monthlyData.length - 1];
    const firstMonth = monthlyData[0];
    const deltaPct =
      firstMonth && latestMonth && firstMonth.total > 0 && monthlyData.length >= 2
        ? Math.round(((latestMonth.total - firstMonth.total) / firstMonth.total) * 100)
        : 0;

    return {
      totalAll: totalKomplain + totalTemuan,
      totalKomplain,
      totalTemuan,
      hotspotCount: hotspots.length,
      hotspotsCoveredByRca,
      deltaPct,
      periodLabel:
        monthKey !== 'ALL'
          ? formatPestMonthLabel(monthKey, true)
          : monthlyData.length > 1
            ? `${formatPestMonthLabel(monthlyData[0].monthKey, true)} – ${formatPestMonthLabel(monthlyData[monthlyData.length - 1].monthKey, true)}`
            : monthlyData.length === 1
              ? formatPestMonthLabel(monthlyData[0].monthKey, true)
              : 'Semua Periode',
    };
  }, [filteredSourceRecords, unitData, monthlyData, monthKey]);

  const topUnitsChartData = useMemo(
    () =>
      unitData.slice(0, 8).map((u) => ({
        ...u,
        shortUnit: truncateLabel(u.unit, 26),
      })),
    [unitData]
  );

  const handleExportReport = () => {
    onOpenPrintReport(buildPestMonitoringTrendReport(records, user.name, filter));
  };

  useImperativeHandle(ref, () => ({
    openExportReport: handleExportReport,
  }));

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subtleSurface = isDark
    ? 'bg-slate-800/60 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';
  const selectClass = `h-9 px-3 rounded-lg border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-100 focus:border-[#00A651]'
      : 'bg-white border-slate-300 text-slate-900 focus:border-[#0054A6]'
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

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            <h3 className="text-sm font-bold">
              Filter Grafik Pemantauan Terintegrasi
            </h3>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              Periode: {summary.periodLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setMonthKey('ALL');
                  setUnitFilter('ALL');
                  setPestFilter('ALL');
                  setSourceFilter('ALL');
                }}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            )}
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Evaluasi Tren
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Periode Bulan
            </label>
            <select
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className={`w-full ${selectClass}`}
            >
              <option value="ALL">Semua Periode</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatPestMonthLabel(mk, true)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Unit / Area RS
            </label>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className={`w-full ${selectClass}`}
            >
              <option value="ALL">Semua Unit / Area</option>
              {availableUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Jenis Hama / Vektor
            </label>
            <select
              value={pestFilter}
              onChange={(e) => setPestFilter(e.target.value)}
              className={`w-full ${selectClass}`}
            >
              <option value="ALL">Semua Jenis Hama</option>
              {PEST_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Sumber Data
            </label>
            <select
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as 'ALL' | 'COMPLAINT' | 'FINDING')
              }
              className={`w-full ${selectClass}`}
            >
              <option value="ALL">Gabungan (Komplain + Temuan)</option>
              <option value="COMPLAINT">Rekap Komplain Unit Harian</option>
              <option value="FINDING">Temuan Petugas HSE / Vendor</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Kejadian Terintegrasi</span>
            <BarChart3 className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.totalAll}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              kasus/titik
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Dari {filteredSourceRecords.length} laporan sumber aktif
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Komplain Unit Harian</span>
            <TrendingDown className="w-4 h-4 text-[#0054A6]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.totalKomplain}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              kasus
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Target maks. {PEST_MONTHLY_TARGET_MAX} komplain/bulan
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Temuan Petugas HSE/Vendor</span>
            <ClipboardCheck className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-[#00A651]">
              {summary.totalTemuan}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              titik temuan
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Hasil inspeksi proaktif lapangan
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Area Hotspot (&ge; {PEST_HOTSPOT_THRESHOLD} Kasus)</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {summary.hotspotCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              area prioritas
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Cakupan RCA: {summary.hotspotsCoveredByRca}/{summary.hotspotCount} hotspot ter-RCA
          </div>
        </div>
      </div>

      {/* Chart 1: Monthly Trend */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <h3 className="text-base font-bold">
            Tren Kejadian Pest Control per Periode Waktu
          </h3>
          {monthlyData.length >= 2 && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                summary.deltaPct <= 0
                  ? isDark
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : isDark
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              Tren Periode: {summary.deltaPct > 0 ? `+${summary.deltaPct}%` : `${summary.deltaPct}%`}
            </span>
          )}
        </div>

        {monthlyData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500">
            Belum ada data tren.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlyData}
                margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="period" tick={{ fill: tickFill, fontSize: 12 }} />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 12 }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine
                  y={PEST_MONTHLY_TARGET_MAX}
                  stroke="#DC2626"
                  strokeDasharray="5 5"
                  label={{
                    value: `Target Maks (${PEST_MONTHLY_TARGET_MAX})`,
                    position: 'insideTopRight',
                    fill: '#DC2626',
                    fontSize: 11,
                  }}
                />
                <Bar
                  dataKey="komplain"
                  name="Komplain Unit Harian"
                  fill="#0054A6"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="temuan"
                  name="Temuan Petugas"
                  fill="#00A651"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total Kejadian"
                  stroke="#D97706"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#D97706' }}
                  activeDot={{ r: 6 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Chart 2 & Chart 3: Unit Breakdown + Pest Type Composition */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Per Unit Horizontal Bar Chart */}
        <div className={`lg:col-span-7 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="mb-4">
            <h3 className="text-base font-bold">
              Distribusi Kejadian per Unit / Area (Top 8)
            </h3>
          </div>
          {topUnitsChartData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500">
              Tidak ada data unit pada filter saat ini.
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topUnitsChartData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: tickFill, fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortUnit"
                    width={120}
                    tick={{ fill: tickFill, fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.unit ?? ''
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="komplain"
                    stackId="a"
                    name="Komplain Unit"
                    fill="#0054A6"
                    radius={[0, 0, 0, 0]}
                    barSize={18}
                  />
                  <Bar
                    dataKey="temuan"
                    stackId="a"
                    name="Temuan Petugas"
                    fill="#00A651"
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Per Pest Type Donut Chart + Breakdown */}
        <div className={`lg:col-span-5 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="mb-4">
            <h3 className="text-base font-bold">
              Komposisi Jenis Hama / Vektor
            </h3>
          </div>
          {typeData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500">
              Tidak ada data jenis hama pada filter saat ini.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={typeData}
                      dataKey="total"
                      nameKey="pestType"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {typeData.map((entry, idx) => (
                        <Cell
                          key={entry.pestType}
                          fill={PEST_CHART_COLORS[idx % PEST_CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5">
                {typeData.map((item, idx) => (
                  <div
                    key={item.pestType}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs ${subtleSurface}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor:
                            PEST_CHART_COLORS[idx % PEST_CHART_COLORS.length],
                        }}
                      />
                      <span className="font-semibold truncate">{item.pestType}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        K:{item.komplain} · T:{item.temuan}
                      </span>
                      <span className="font-bold">
                        {item.total} ({item.sharePct}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hotspot Area Table & One-Click RCA Trigger */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Pemetaan Area Rawan (Hotspot) &amp; Integrasi Analisis RCA
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Area dengan total &ge; {PEST_HOTSPOT_THRESHOLD} kasus otomatis ditandai sebagai Hotspot untuk segera dilakukan Analisis RCA &amp; tindakan perbaikan (CAPA).
            </p>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {unitData.length} Unit Terpantau
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Unit / Area Rumah Sakit</th>
                <th className="px-4 py-3 font-semibold">Hama Dominan</th>
                <th className="px-4 py-3 font-semibold text-center">Komplain</th>
                <th className="px-4 py-3 font-semibold text-center">Temuan</th>
                <th className="px-4 py-3 font-semibold text-center">Total Kasus</th>
                <th className="px-4 py-3 font-semibold">Status RCA</th>
                <th className="px-4 py-3 font-semibold text-right">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {unitData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Belum ada data unit untuk dievaluasi.
                  </td>
                </tr>
              ) : (
                unitData.map((row) => (
                  <tr
                    key={row.unit}
                    className={
                      isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold">{row.unit}</div>
                      {row.isHotspot && (
                        <span
                          className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            isDark
                              ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                          Hotspot Prioritas Tinggi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium">{row.dominantPest}</td>
                    <td className="px-4 py-3 text-center font-semibold tabular-nums text-[#0054A6] dark:text-sky-400">
                      {row.komplain}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold tabular-nums text-[#00A651]">
                      {row.temuan}
                    </td>
                    <td className="px-4 py-3 text-center font-extrabold tabular-nums">
                      {row.total}
                    </td>
                    <td className="px-4 py-3">
                      {row.hasRca ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            isDark
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Terdokumentasi ({row.latestRcaCode})
                        </span>
                      ) : row.isHotspot ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            isDark
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Perlu Analisis RCA
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Pemantauan Rutin
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onStartRcaForPrefill({
                            unit: row.unit,
                            dominantPest: row.dominantPest,
                            evaluationPeriod: summary.periodLabel,
                            relatedCasesCount: row.total,
                            problemHint: `Tren akumulasi ${row.total} kasus (${row.komplain} komplain unit & ${row.temuan} temuan petugas) dengan hama dominan ${row.dominantPest} di ${row.unit} pada periode ${summary.periodLabel}.`,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          row.isHotspot && !row.hasRca
                            ? 'bg-[#00A651] hover:bg-[#008742] text-white'
                            : isDark
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                        }`}
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        Buat Analisis RCA
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// 2. ANALISIS RCA (ROOT CAUSE ANALYSIS) & RENCANA TINDAKAN PERBAIKAN (CAPA)
// ============================================================================

export interface PestRcaHandle {
  openCreateModal: (prefill?: PestRcaPrefill) => void;
  openExportReport: () => void;
  openRecordById: (id: string) => void;
}

interface PestRcaSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const PestRcaSection = forwardRef<PestRcaHandle, PestRcaSectionProps>(
  function PestRcaSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const rcaRecords = useMemo(
      () =>
        records
          .filter(isPestRcaRecord)
          .sort((a, b) => b.date.localeCompare(a.date)),
      [records]
    );

    const unitStatsAll = useMemo(() => buildPestUnitBreakdown(records), [records]);

    const unitOptions = useMemo(() => {
      const set = new Set<string>(PEST_HOSPITAL_UNITS);
      for (const u of unitStatsAll) set.add(u.unit);
      return Array.from(set);
    }, [unitStatsAll]);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [createOpen, setCreateOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [prefillBanner, setPrefillBanner] = useState<string>('');

    // Form state
    const today = new Date().toISOString().slice(0, 10);
    const [rcaDate, setRcaDate] = useState(today);
    const [evaluationPeriod, setEvaluationPeriod] = useState(
      formatPestMonthLabel(today.slice(0, 7), true)
    );
    const [targetUnit, setTargetUnit] = useState<string>(PEST_HOSPITAL_UNITS[0]);
    const [dominantPest, setDominantPest] = useState<PestType>('Semut');
    const [relatedCasesCount, setRelatedCasesCount] = useState<number>(4);
    const [riskLevel, setRiskLevel] = useState<RiskLevel>('Tinggi');
    const [rcaStatus, setRcaStatus] = useState<RecordStatus>('Dalam Proses');
    const [pic, setPic] = useState<string>(user.name);
    const [problemStatement, setProblemStatement] = useState<string>('');
    const [selectedFactors, setSelectedFactors] = useState<
      Record<PestRcaFactorCategory, { enabled: boolean; detail: string }>
    >({
      'Lingkungan & Struktural': { enabled: true, detail: '' },
      'Sanitasi & Housekeeping': { enabled: true, detail: '' },
      'Perilaku & Kepatuhan Unit': { enabled: false, detail: '' },
      'Material & Logistik Masuk': { enabled: false, detail: '' },
      'Efektivitas Treatment / Vendor': { enabled: false, detail: '' },
    });
    const [whyChain, setWhyChain] = useState<string[]>(['', '', '']);
    const [rootCauseConclusion, setRootCauseConclusion] = useState<string>('');
    const [correctiveActions, setCorrectiveActions] = useState<
      PestRcaCorrectiveAction[]
    >([createDefaultRcaCorrectiveAction(1)]);
    const [effectivenessNote, setEffectivenessNote] = useState<string>('');
    const [formError, setFormError] = useState<string>('');
    const [submitting, setSubmitting] = useState(false);

    // Verification state
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const openModalWithOptionalPrefill = (prefill?: PestRcaPrefill) => {
      const nowDate = new Date().toISOString().slice(0, 10);
      setRcaDate(nowDate);
      setPic(user.name);
      setFormError('');

      if (prefill) {
        setPrefillBanner(
          `Terhubung otomatis dari data pemantauan unit "${prefill.unit}" (${prefill.relatedCasesCount} kasus — hama dominan: ${prefill.dominantPest}).`
        );
        setTargetUnit(prefill.unit);
        setDominantPest(prefill.dominantPest);
        setEvaluationPeriod(
          prefill.evaluationPeriod || formatPestMonthLabel(nowDate.slice(0, 7), true)
        );
        setRelatedCasesCount(Math.max(1, prefill.relatedCasesCount));
        setRiskLevel(prefill.relatedCasesCount >= PEST_HOTSPOT_THRESHOLD ? 'Tinggi' : 'Sedang');
        setProblemStatement(
          prefill.problemHint ||
            `Terjadi akumulasi ${prefill.relatedCasesCount} kasus ${prefill.dominantPest} di ${prefill.unit} pada periode ${prefill.evaluationPeriod}.`
        );
      } else {
        setPrefillBanner('');
        const topHotspot = unitStatsAll[0];
        const defaultUnit = topHotspot?.unit || PEST_HOSPITAL_UNITS[0];
        setTargetUnit(defaultUnit);
        setDominantPest(topHotspot?.dominantPest || 'Semut');
        setEvaluationPeriod(formatPestMonthLabel(nowDate.slice(0, 7), true));
        setRelatedCasesCount(topHotspot?.total || 1);
        setRiskLevel(
          (topHotspot?.total ?? 0) >= PEST_HOTSPOT_THRESHOLD ? 'Tinggi' : 'Sedang'
        );
        setProblemStatement('');
      }

      setRcaStatus('Dalam Proses');
      setSelectedFactors({
        'Lingkungan & Struktural': { enabled: true, detail: '' },
        'Sanitasi & Housekeeping': { enabled: true, detail: '' },
        'Perilaku & Kepatuhan Unit': { enabled: false, detail: '' },
        'Material & Logistik Masuk': { enabled: false, detail: '' },
        'Efektivitas Treatment / Vendor': { enabled: false, detail: '' },
      });
      setWhyChain(['', '', '']);
      setRootCauseConclusion('');
      setCorrectiveActions([createDefaultRcaCorrectiveAction(1)]);
      setEffectivenessNote('');
      setCreateOpen(true);
    };

    const handleUnitChangeInForm = (newUnit: string) => {
      setTargetUnit(newUnit);
      const match = unitStatsAll.find(
        (u) => u.unit.toLowerCase() === newUnit.toLowerCase()
      );
      if (match) {
        setRelatedCasesCount(match.total);
        setDominantPest(match.dominantPest);
        setRiskLevel(match.isHotspot ? 'Tinggi' : 'Sedang');
      }
    };

    const handleExportArchive = () => {
      onOpenPrintReport(buildPestRcaArchiveReport(records, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openModalWithOptionalPrefill,
      openExportReport: handleExportArchive,
      openRecordById: (id: string) => {
        const found = rcaRecords.find((r) => r.id === id);
        if (found) setInspectRecord(found);
      },
    }));

    const filteredRcas = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return rcaRecords.filter((rec) => {
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!q) return true;
        const hay = [
          rec.code,
          rec.location,
          rec.title,
          rec.pic,
          rec.pestData?.dominantPest ?? '',
          rec.pestData?.rootCauseConclusion ?? rec.rcaSummary ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }, [rcaRecords, searchQuery, statusFilter]);

    // Saringan Tahun+Bulan tampilan berdasarkan tanggal RCA (rec.date);
    // ekspor rekap tetap memakai seluruh records seperti sebelumnya.
    const ym = useYearMonthFilter(filteredRcas, (r) => r.date);
    const visibleRcas = ym.filtered;

    const kpis = useMemo(() => {
      let doneRca = 0;
      let inProgressRca = 0;
      let totalCapa = 0;
      let doneCapa = 0;
      for (const r of rcaRecords) {
        if (r.status === 'Selesai' || r.status === 'Sesuai') doneRca++;
        else inProgressRca++;
        const actions = r.pestData?.correctiveActions ?? [];
        totalCapa += actions.length;
        doneCapa += actions.filter((a) => a.status === 'Selesai').length;
      }
      return {
        total: rcaRecords.length,
        doneRca,
        inProgressRca,
        totalCapa,
        doneCapa,
      };
    }, [rcaRecords]);

    const handleSubmitRca = async (e: FormEvent) => {
      e.preventDefault();
      setFormError('');

      if (!problemStatement.trim()) {
        setFormError('Pernyataan masalah wajib diisi.');
        return;
      }
      if (!rootCauseConclusion.trim()) {
        setFormError('Kesimpulan akar masalah utama wajib diisi.');
        return;
      }

      const contributingFactors: PestRcaFactorEntry[] = PEST_RCA_FACTOR_CATEGORIES.filter(
        (cat) => selectedFactors[cat]?.enabled && selectedFactors[cat]?.detail.trim()
      ).map((cat) => ({
        category: cat,
        detail: selectedFactors[cat].detail.trim(),
      }));

      if (contributingFactors.length === 0) {
        setFormError(
          'Minimal pilih dan isi uraian 1 faktor penyebab kemunculan hama.'
        );
        return;
      }

      const cleanActions = correctiveActions
        .filter((a) => a.action.trim().length > 0)
        .map((a) => ({
          ...a,
          action: a.action.trim(),
          pic: a.pic.trim() || 'FMSGA / Unit Terkait',
        }));

      if (cleanActions.length === 0) {
        setFormError('Minimal tambahkan 1 rencana tindakan perbaikan (CAPA).');
        return;
      }

      const cleanWhys = whyChain
        .map((w, i) => {
          const t = w.trim();
          if (!t) return '';
          return /^why\s*\d+/i.test(t) ? t : `Why ${i + 1}: ${t}`;
        })
        .filter(Boolean);

      setSubmitting(true);
      try {
        await onCreateRecord({
          moduleId: 'ling_pest_control',
          subCategory: PEST_RCA_SUBCATEGORY,
          title: `Analisis RCA ${dominantPest} — ${targetUnit}`,
          reportTitle: `Laporan Analisis RCA Pest Control — ${targetUnit}`,
          location: targetUnit,
          date: rcaDate,
          status: rcaStatus,
          riskLevel,
          pic: pic.trim() || user.name,
          assigneeUnit: 'FMSGA',
          rcaSummary: rootCauseConclusion.trim(),
          notes: effectivenessNote.trim() || problemStatement.trim(),
          pestData: {
            kind: 'pest_rca',
            evaluationPeriod: evaluationPeriod.trim() || formatPestMonthLabel(rcaDate.slice(0, 7), true),
            targetUnit,
            dominantPest,
            relatedCasesCount: Math.max(1, Number(relatedCasesCount) || 1),
            problemStatement: problemStatement.trim(),
            contributingFactors,
            whyChain: cleanWhys,
            rootCauseConclusion: rootCauseConclusion.trim(),
            correctiveActions: cleanActions,
            effectivenessNote: effectivenessNote.trim() || undefined,
          },
        });
        setCreateOpen(false);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Gagal menyimpan analisis RCA.'
        );
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (newStatus: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          newStatus,
          verifyNote.trim() || `Verifikasi RCA Pest Control (${newStatus})`
        );
        setVerifyNote('');
        setInspectRecord(null);
      } finally {
        setVerifying(false);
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
    const textareaClass = `w-full p-3 rounded-lg border text-xs outline-none transition-colors ${
      isDark
        ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
        : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
    }`;

    const activeInspect = inspectRecord
      ? rcaRecords.find((r) => r.id === inspectRecord.id) ?? inspectRecord
      : null;

    return (
      <div className="space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Dokumen RCA
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
              {kpis.total}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Arsip kajian akar masalah
            </div>
          </div>

          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              RCA Selesai &amp; Efektif
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
              {kpis.doneRca}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Mitigasi terverifikasi
            </div>
          </div>

          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              RCA Dalam Proses
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {kpis.inProgressRca}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Dalam pemantauan CAPA
            </div>
          </div>

          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Realisasi Rencana Perbaikan (CAPA)
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
              {kpis.doneCapa}/{kpis.totalCapa}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tindakan korektif tuntas
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}
        >
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari unit, jenis hama, kode RCA, akar masalah..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`h-9 px-3 rounded-lg border text-xs outline-none ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="ALL">Semua Status RCA</option>
              <option value="Dalam Proses">Dalam Proses</option>
              <option value="Selesai">Selesai</option>
              <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
            </select>
            <YearMonthFilter
              idPrefix="pest-rca"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={ym.shownCount}
              countNoun="dokumen"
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
              Export Rekap RCA
            </button>
            <button
              type="button"
              onClick={() => openModalWithOptionalPrefill()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Analisis RCA
            </button>
          </div>
        </div>

        {/* RCA Table */}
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
                  <th className="px-4 py-3 font-semibold">Kode &amp; Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Unit Prioritas &amp; Periode</th>
                  <th className="px-4 py-3 font-semibold">Hama Dominan &amp; Kasus</th>
                  <th className="px-4 py-3 font-semibold">Akar Masalah &amp; Progres CAPA</th>
                  <th className="px-4 py-3 font-semibold">Risiko &amp; Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className={
                  isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
                }
              >
                {visibleRcas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Belum ada dokumen Analisis RCA.
                    </td>
                  </tr>
                ) : (
                  visibleRcas.map((rec) => {
                    const pd = rec.pestData;
                    const actions = pd?.correctiveActions ?? [];
                    const doneActions = actions.filter(
                      (a) => a.status === 'Selesai'
                    ).length;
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
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {rec.date}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">
                            {pd?.targetUnit || rec.location}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Periode: {pd?.evaluationPeriod || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold">
                            {pd?.dominantPest || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {pd?.relatedCasesCount ?? 0} kasus terkait ·{' '}
                            {pd?.contributingFactors?.length ?? 0} faktor
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-md">
                          <p className="line-clamp-2 text-slate-700 dark:text-slate-300">
                            {pd?.rootCauseConclusion || rec.rcaSummary || '-'}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px]">
                            <span className="font-semibold text-[#0054A6] dark:text-sky-400">
                              CAPA: {doneActions}/{actions.length} Selesai
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500">PIC: {rec.pic}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                                rec.status,
                                isDark
                              )}`}
                            >
                              {rec.status}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${riskBadgeClass(
                                rec.riskLevel,
                                isDark
                              )}`}
                            >
                              Risiko {rec.riskLevel}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectRecord(rec)}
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
                                  buildSinglePestRcaReport(rec, user.name)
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

        {/* Create RCA Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div
              className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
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
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-[#00A651]" />
                    Formulir Analisis RCA (Root Cause Analysis) Pest Control
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Dokumentasikan akar masalah, faktor penyebab kemunculan hama, dan rencana tindakan perbaikan (CAPA).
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
                onSubmit={handleSubmitRca}
                className="flex-1 overflow-y-auto p-6 space-y-5 text-xs"
              >
                {prefillBanner && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs ${
                      isDark
                        ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                        : 'bg-sky-50 border-sky-200 text-[#0054A6]'
                    }`}
                  >
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{prefillBanner}</span>
                  </div>
                )}

                {formError && (
                  <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30 px-3.5 py-2.5 text-red-700 dark:text-red-300 font-medium">
                    {formError}
                  </div>
                )}

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Tanggal Analisis</label>
                    <input
                      type="date"
                      value={rcaDate}
                      onChange={(e) => setRcaDate(e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Periode Evaluasi</label>
                    <input
                      type="text"
                      value={evaluationPeriod}
                      onChange={(e) => setEvaluationPeriod(e.target.value)}
                      placeholder="Contoh: Oktober – November 2026"
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">
                      Unit / Area Prioritas
                    </label>
                    <select
                      value={targetUnit}
                      onChange={(e) => handleUnitChangeInForm(e.target.value)}
                      className={inputClass}
                    >
                      {unitOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Jenis Hama Dominan
                    </label>
                    <select
                      value={dominantPest}
                      onChange={(e) => setDominantPest(e.target.value as PestType)}
                      className={inputClass}
                    >
                      {PEST_TYPES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Total Kasus Terkait
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={relatedCasesCount}
                      onChange={(e) =>
                        setRelatedCasesCount(Math.max(1, Number(e.target.value) || 1))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Tingkat Risiko</label>
                    <select
                      value={riskLevel}
                      onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                      className={inputClass}
                    >
                      <option value="Rendah">Rendah</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Tinggi">Tinggi</option>
                      <option value="Kritis">Kritis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Status RCA</label>
                    <select
                      value={rcaStatus}
                      onChange={(e) => setRcaStatus(e.target.value as RecordStatus)}
                      className={inputClass}
                    >
                      <option value="Dalam Proses">Dalam Proses</option>
                      <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">
                      Pernyataan Masalah (Problem Statement) *
                    </label>
                    <textarea
                      rows={2}
                      value={problemStatement}
                      onChange={(e) => setProblemStatement(e.target.value)}
                      placeholder="Uraikan tren lonjakan hama, area spesifik, dan dampaknya terhadap operasional RS..."
                      required
                      className={textareaClass}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      PIC / Lead Analisis RCA
                    </label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      placeholder="Nama petugas HSE / Lingkungan"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Faktor Penyebab Kemunculan Hama */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-[#0054A6] dark:text-sky-400">
                      1. Faktor Penyebab Kemunculan Hama (Fishbone / Contributing Factors) *
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Centang kategori penyebab yang relevan dan tuliskan temuan faktual di lapangan.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {PEST_RCA_FACTOR_CATEGORIES.map((category) => {
                      const entry = selectedFactors[category];
                      return (
                        <div
                          key={category}
                          className={`rounded-lg border p-3 ${
                            isDark
                              ? 'bg-slate-900/70 border-slate-700'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <label className="flex items-center gap-2 font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={entry.enabled}
                              onChange={(e) =>
                                setSelectedFactors((prev) => ({
                                  ...prev,
                                  [category]: {
                                    ...prev[category],
                                    enabled: e.target.checked,
                                  },
                                }))
                              }
                              className="rounded border-slate-300 text-[#0054A6] focus:ring-[#0054A6]"
                            />
                            <span>{category}</span>
                          </label>
                          {entry.enabled && (
                            <input
                              type="text"
                              value={entry.detail}
                              onChange={(e) =>
                                setSelectedFactors((prev) => ({
                                  ...prev,
                                  [category]: {
                                    ...prev[category],
                                    detail: e.target.value,
                                  },
                                }))
                              }
                              placeholder={`Uraikan temuan faktor ${category}...`}
                              className={`${inputClass} mt-2`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 5-Why Root Cause Analysis */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wide text-[#0054A6] dark:text-sky-400">
                        2. Penelusuran Akar Masalah (Metode 5-Why)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Telusuri penyebab bertingkat hingga menemukan akar permasalahan utama.
                      </p>
                    </div>
                    {whyChain.length < 5 && (
                      <button
                        type="button"
                        onClick={() => setWhyChain((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Tambah Why
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {whyChain.map((why, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-14 shrink-0 font-bold text-slate-500">
                          Why {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={why}
                          onChange={(e) =>
                            setWhyChain((prev) =>
                              prev.map((item, i) => (i === idx ? e.target.value : item))
                            )
                          }
                          placeholder={
                            idx === 0
                              ? 'Mengapa hama muncul berulang di area ini?'
                              : 'Mengapa kondisi tersebut dapat terjadi?'
                          }
                          className={inputClass}
                        />
                        {whyChain.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setWhyChain((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 text-slate-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      Kesimpulan Akar Masalah Utama (Root Cause) *
                    </label>
                    <textarea
                      rows={2}
                      value={rootCauseConclusion}
                      onChange={(e) => setRootCauseConclusion(e.target.value)}
                      placeholder="Tuliskan kesimpulan akar masalah yang menjadi dasar rencana perbaikan..."
                      required
                      className={textareaClass}
                    />
                  </div>
                </div>

                {/* Corrective Actions (CAPA) */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wide text-[#00A651]">
                        3. Rencana Tindakan Perbaikan (Corrective Action / CAPA) *
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Tetapkan langkah perbaikan, penanggung jawab (PIC), target tanggal, dan status pelaksanaan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCorrectiveActions((prev) => [
                          ...prev,
                          createDefaultRcaCorrectiveAction(prev.length + 1),
                        ])
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Tambah Tindakan
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {correctiveActions.map((act, idx) => (
                      <div
                        key={act.id}
                        className={`rounded-lg border p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end ${
                          isDark
                            ? 'bg-slate-900/70 border-slate-700'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="md:col-span-5">
                          <label className="block text-[11px] font-semibold mb-1">
                            Tindakan Perbaikan #{idx + 1}
                          </label>
                          <input
                            type="text"
                            value={act.action}
                            onChange={(e) =>
                              setCorrectiveActions((prev) =>
                                prev.map((item) =>
                                  item.id === act.id
                                    ? { ...item, action: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder="Contoh: Sealing celah nat keramik / pasang kasa drainase"
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold mb-1">
                            PIC / Unit
                          </label>
                          <input
                            type="text"
                            value={act.pic}
                            onChange={(e) =>
                              setCorrectiveActions((prev) =>
                                prev.map((item) =>
                                  item.id === act.id
                                    ? { ...item, pic: e.target.value }
                                    : item
                                )
                              )
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">
                            Target Selesai
                          </label>
                          <input
                            type="date"
                            value={act.targetDate}
                            onChange={(e) =>
                              setCorrectiveActions((prev) =>
                                prev.map((item) =>
                                  item.id === act.id
                                    ? { ...item, targetDate: e.target.value }
                                    : item
                                )
                              )
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-2 flex items-center gap-1.5">
                          <div className="flex-1">
                            <label className="block text-[11px] font-semibold mb-1">
                              Status
                            </label>
                            <select
                              value={act.status}
                              onChange={(e) =>
                                setCorrectiveActions((prev) =>
                                  prev.map((item) =>
                                    item.id === act.id
                                      ? {
                                          ...item,
                                          status: e.target
                                            .value as PestRcaCorrectiveAction['status'],
                                        }
                                      : item
                                  )
                                )
                              }
                              className={inputClass}
                            >
                              <option value="Belum Dimulai">Belum Dimulai</option>
                              <option value="Dalam Proses">Dalam Proses</option>
                              <option value="Selesai">Selesai</option>
                            </select>
                          </div>
                          {correctiveActions.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCorrectiveActions((prev) =>
                                  prev.filter((item) => item.id !== act.id)
                                )
                              }
                              className="p-2 mt-4 text-slate-400 hover:text-red-500 cursor-pointer"
                              title="Hapus baris tindakan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    Catatan Verifikasi Efektivitas (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={effectivenessNote}
                    onChange={(e) => setEffectivenessNote(e.target.value)}
                    placeholder="Catat hasil monitoring pasca tindakan perbaikan atau rencana evaluasi ulang..."
                    className={textareaClass}
                  />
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
                    {submitting ? 'Menyimpan...' : 'Simpan Dokumen RCA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail RCA Modal */}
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
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase text-slate-500">
                      Unit Prioritas
                    </div>
                    <div className="font-bold mt-0.5">
                      {activeInspect.pestData?.targetUnit || activeInspect.location}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase text-slate-500">
                      Periode Evaluasi
                    </div>
                    <div className="font-bold mt-0.5">
                      {activeInspect.pestData?.evaluationPeriod || '-'}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase text-slate-500">
                      Hama Dominan
                    </div>
                    <div className="font-bold mt-0.5">
                      {activeInspect.pestData?.dominantPest || '-'} (
                      {activeInspect.pestData?.relatedCasesCount ?? 0} kasus)
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase text-slate-500">
                      PIC &amp; Tanggal
                    </div>
                    <div className="font-bold mt-0.5">
                      {activeInspect.pic} · {activeInspect.date}
                    </div>
                  </div>
                </div>

                {/* Problem Statement */}
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Pernyataan Masalah
                  </div>
                  <p className="leading-relaxed">
                    {activeInspect.pestData?.problemStatement ||
                      activeInspect.notes ||
                      '-'}
                  </p>
                </div>

                {/* Contributing Factors */}
                {(activeInspect.pestData?.contributingFactors?.length ?? 0) > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase text-[#0054A6] dark:text-sky-400">
                      Faktor Penyebab Kemunculan Hama
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeInspect.pestData?.contributingFactors?.map((f, idx) => (
                        <div
                          key={`${f.category}-${idx}`}
                          className={`rounded-xl border p-3 ${subtleSurface}`}
                        >
                          <div className="font-bold text-[#0054A6] dark:text-sky-400">
                            {f.category}
                          </div>
                          <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                            {f.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5-Why Chain & Conclusion */}
                <div className={`rounded-xl border p-3.5 space-y-2 ${subtleSurface}`}>
                  <div className="text-[11px] font-bold uppercase text-[#0054A6] dark:text-sky-400">
                    Analisis Akar Masalah (5-Why &amp; Kesimpulan)
                  </div>
                  {(activeInspect.pestData?.whyChain?.length ?? 0) > 0 && (
                    <ol className="space-y-1.5 list-none">
                      {activeInspect.pestData?.whyChain?.map((w, idx) => (
                        <li
                          key={idx}
                          className="pl-2.5 border-l-2 border-[#0054A6] dark:border-sky-500 text-slate-700 dark:text-slate-300"
                        >
                          {w}
                        </li>
                      ))}
                    </ol>
                  )}
                  <div
                    className={`mt-2 rounded-lg p-3 border font-medium ${
                      isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <span className="font-bold text-[#00A651]">
                      Akar Masalah Utama:{' '}
                    </span>
                    {activeInspect.pestData?.rootCauseConclusion ||
                      activeInspect.rcaSummary ||
                      '-'}
                  </div>
                </div>

                {/* Corrective Actions Table */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase text-[#00A651]">
                    Rencana Tindakan Perbaikan (Corrective Action / CAPA)
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left border-collapse text-xs">
                      <thead>
                        <tr
                          className={
                            isDark
                              ? 'bg-slate-800 text-slate-300'
                              : 'bg-slate-100 text-slate-700'
                          }
                        >
                          <th className="px-3 py-2 font-semibold">No</th>
                          <th className="px-3 py-2 font-semibold">Tindakan Perbaikan</th>
                          <th className="px-3 py-2 font-semibold">PIC / Unit</th>
                          <th className="px-3 py-2 font-semibold">Target</th>
                          <th className="px-3 py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {(activeInspect.pestData?.correctiveActions ?? []).map(
                          (act, idx) => (
                            <tr key={act.id}>
                              <td className="px-3 py-2 font-semibold">{idx + 1}</td>
                              <td className="px-3 py-2">{act.action}</td>
                              <td className="px-3 py-2 whitespace-nowrap">{act.pic}</td>
                              <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                                {act.targetDate}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(
                                    act.status,
                                    isDark
                                  )}`}
                                >
                                  {act.status}
                                </span>
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {activeInspect.pestData?.effectivenessNote && (
                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                      Evaluasi Efektivitas
                    </div>
                    <p>{activeInspect.pestData.effectivenessNote}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(
                        buildSinglePestRcaReport(activeInspect, user.name)
                      )
                    }
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                    Export Formulir RCA (PDF / Word)
                  </button>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Dokumen RCA</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi efektivitas CAPA..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Selesai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Perlu Tindak Lanjut
                      </button>
                    </div>
                  </div>
                )}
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
  }
);
