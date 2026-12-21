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
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileDown,
  FileText,
  FlaskConical,
  Paperclip,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  IPAL_PERMIT_MAX_DEBIT_M3,
  WATER_LAB_CATEGORIES,
  WATER_LAB_MEASUREMENT_SUBCATEGORY,
  WATER_LAB_PARAMETER_TEMPLATES,
  WATER_LAB_REGULATION_REF,
  buildCleanWaterSystemBreakdown,
  buildWastewaterChartSeries,
  buildWaterUnifiedMonitoringRows,
  computeWaterOperationalSummary,
  evaluateLabParameter,
  isWaterLabMeasurementRecord,
  summarizeLabMeasurement,
} from '../data/waterManagementConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WaterEquipmentCondition,
  WaterLabMeasurementCategory,
  WaterLabParameterResult,
} from '../types/hse';
import {
  buildSingleWaterLabReport,
  buildWaterLabMeasurementArchiveReport,
  buildWaterMonitoringBalanceReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface WaterLabPrefill {
  category: WaterLabMeasurementCategory;
  samplingPoint: string;
}

const MAX_LHU_BYTES = 5 * 1024 * 1024;

function readLabAttachment(
  file: File,
  onLoaded: (att: ReportAttachment) => void,
  onError: (msg: string) => void
) {
  if (file.size > MAX_LHU_BYTES) {
    onError('Ukuran dokumen LHU maksimal 5 MB.');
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
  reader.onerror = () => onError('Gagal membaca file hasil uji laboratorium.');
  reader.readAsDataURL(file);
}

function stabilityBadgeClass(cond: WaterEquipmentCondition, isDark: boolean): string {
  if (cond === 'Gangguan / Perbaikan') {
    return isDark
      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-red-50 text-red-700 border border-red-200';
  }
  if (cond === 'Perlu Perhatian / Backwash') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
    : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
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
// 1. PEMANTAUAN TERPADU (TREN DEBIT, KESTABILAN SISTEM & TABEL KEPATUHAN HARIAN)
// ============================================================================

export interface WaterMonitoringHandle {
  openExportReport: () => void;
}

interface WaterMonitoringSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onInspectSourceRecord?: (
    recordId: string,
    sourceKind: 'wastewater_debit' | 'clean_water_ro'
  ) => void;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onStartLabMeasurement: (prefill: WaterLabPrefill) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const WaterMonitoringSection = forwardRef<
  WaterMonitoringHandle,
  WaterMonitoringSectionProps
>(function WaterMonitoringSection(
  {
    user,
    theme,
    records,
    onInspectSourceRecord,
    onDeleteRecord,
    onStartLabMeasurement,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';

  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'wastewater_debit' | 'clean_water_ro'>('ALL');
  const [complianceFilter, setComplianceFilter] = useState<'ALL' | 'COMPLIANT' | 'DEVIATION'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const summary = useMemo(() => computeWaterOperationalSummary(records), [records]);
  const wastewaterSeries = useMemo(() => buildWastewaterChartSeries(records), [records]);
  const cleanSystemBreakdown = useMemo(
    () => buildCleanWaterSystemBreakdown(records),
    [records]
  );
  const monitoringRows = useMemo(
    () => buildWaterUnifiedMonitoringRows(records),
    [records]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monitoringRows.filter((row) => {
      if (sourceFilter !== 'ALL' && row.sourceKind !== sourceFilter) return false;
      if (complianceFilter === 'COMPLIANT' && !row.compliant) return false;
      if (complianceFilter === 'DEVIATION' && row.compliant) return false;
      if (!q) return true;
      return [
        row.code,
        row.date,
        row.sourceLabel,
        row.systemOrPoint,
        row.location,
        row.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [monitoringRows, sourceFilter, complianceFilter, searchQuery]);

  // Saringan Tahun+Bulan untuk tabel rekapitulasi pemantauan air
  // (KPI, grafik, dan ekspor tetap memakai records seperti semula).
  const ym = useYearMonthFilter(filteredRows, (row) => row.date);

  const optimalCount = useMemo(
    () =>
      monitoringRows.filter((r) => r.stabilityStatus === 'Normal / Optimal').length,
    [monitoringRows]
  );
  const compliantTotal = useMemo(
    () => monitoringRows.filter((r) => r.compliant).length,
    [monitoringRows]
  );
  const complianceRatePct =
    monitoringRows.length > 0
      ? Math.round((compliantTotal / monitoringRows.length) * 100)
      : 100;

  const handleExport = () => {
    onOpenPrintReport(buildWaterMonitoringBalanceReport(records, user.name));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  useImperativeHandle(ref, () => ({
    openExportReport: handleExport,
  }));

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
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
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Rerata Debit Outlet IPAL
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.avgOutletM3} m³
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Utilisasi {summary.avgUtilizationPct}% dari izin {IPAL_PERMIT_MAX_DEBIT_M3} m³/hari
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Air Bersih &amp; Produksi RO
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
            {summary.totalCleanWaterUsageM3} m³
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Permeate RO: {summary.totalRoPermeateM3} m³ (Recovery {summary.avgRoRecoveryPct}%)
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kestabilan Sistem Pengolahan
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            {optimalCount}/{monitoringRows.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Log beroperasi Normal / Optimal
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kepatuhan Operasional Harian
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            <CheckCircle2 className="w-5 h-5" />
            {complianceRatePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {compliantTotal} dari {monitoringRows.length} log patuh baku mutu
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* IPAL Trend */}
        <div className={`lg:col-span-7 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold">
                Tren Debit Inlet vs Outlet IPAL &amp; pH Efluen
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rekapitulasi otomatis dari sub-bagian Rekap Debit Air Limbah terhadap batas izin {IPAL_PERMIT_MAX_DEBIT_M3} m³/hari.
              </p>
            </div>
          </div>

          {wastewaterSeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Belum ada data debit IPAL untuk ditampilkan.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={wastewaterSeries}
                  margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="shortDate" tick={{ fill: tickFill, fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    domain={[0, 210]}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[5, 10]}
                    tick={{ fill: tickFill, fontSize: 11 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    y={IPAL_PERMIT_MAX_DEBIT_M3}
                    stroke="#DC2626"
                    strokeDasharray="5 5"
                    label={{
                      value: `Batas ${IPAL_PERMIT_MAX_DEBIT_M3} m³`,
                      position: 'insideTopRight',
                      fill: '#DC2626',
                      fontSize: 10,
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="inletM3"
                    name="Inlet IPAL (m³)"
                    fill="#0284C7"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="outletM3"
                    name="Outlet IPAL (m³)"
                    fill="#0054A6"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="phOutlet"
                    name="pH Outlet"
                    stroke="#00A651"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#00A651' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Clean Water & RO Volume Breakdown */}
        <div className={`lg:col-span-5 min-w-0 overflow-hidden rounded-2xl border p-5 ${cardSurface}`}>
          <div className="mb-4">
            <h3 className="text-base font-bold">
              Distribusi Volume Air Bersih &amp; RO
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Akumulasi volume (m³) sumber air bersih dan permeate instalasi RO.
            </p>
          </div>
          {cleanSystemBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Belum ada data Air Bersih &amp; RO.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cleanSystemBreakdown}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 6, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis type="number" tick={{ fill: tickFill, fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="shortLabel"
                    width={118}
                    tick={{ fill: tickFill, fontSize: 11 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="totalVolumeM3"
                    name="Volume / Feed (m³)"
                    fill="#0054A6"
                    radius={[0, 5, 5, 0]}
                    barSize={14}
                  />
                  <Bar
                    dataKey="permeateM3"
                    name="Permeate RO (m³)"
                    fill="#00A651"
                    radius={[0, 5, 5, 0]}
                    barSize={14}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Unified Monitoring Recap Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div>
            <h3 className="text-base font-bold">
              Tabel Rekapitulasi Pemantauan Operasional Air Terpusat
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Menggabungkan seluruh pencatatan Rekap Debit Air Limbah dan Air Bersih &amp; RO beserta status kestabilan sistem dan kepatuhan harian.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Pemantauan
          </button>
        </div>

        {/* Table Filter Controls */}
        <div
          className={`px-5 py-3 border-b flex flex-wrap items-center gap-2.5 ${
            isDark
              ? 'border-slate-800 bg-slate-900/60'
              : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, lokasi, sistem, PIC..."
              className={`w-full h-8 pl-8 pr-3 rounded-lg border text-xs outline-none ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(
                e.target.value as 'ALL' | 'wastewater_debit' | 'clean_water_ro'
              )
            }
            className={`h-8 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Sumber Data</option>
            <option value="wastewater_debit">Rekap Debit Air Limbah (IPAL)</option>
            <option value="clean_water_ro">Air Bersih &amp; RO</option>
          </select>
          <select
            value={complianceFilter}
            onChange={(e) =>
              setComplianceFilter(
                e.target.value as 'ALL' | 'COMPLIANT' | 'DEVIATION'
              )
            }
            className={`h-8 px-2.5 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Kepatuhan</option>
            <option value="COMPLIANT">Memenuhi Baku Mutu</option>
            <option value="DEVIATION">Perlu Evaluasi / Deviasi</option>
          </select>
          <YearMonthFilter
            idPrefix="pemantauan-air"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="data"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Tanggal &amp; Kode</th>
                <th className="px-4 py-3 font-semibold">Sumber &amp; Sistem</th>
                <th className="px-4 py-3 font-semibold">Volume / Debit</th>
                <th className="px-4 py-3 font-semibold">Parameter Operasional</th>
                <th className="px-4 py-3 font-semibold">Kestabilan Sistem</th>
                <th className="px-4 py-3 font-semibold">Kepatuhan Harian</th>
                <th className="px-4 py-3 font-semibold text-right">Lanjut Pengukuran</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada data pemantauan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((row) => (
                  <tr
                    key={row.recordId}
                    className={
                      isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                        {row.code}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {row.date} · {row.pic}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${
                          row.sourceKind === 'wastewater_debit'
                            ? isDark
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-sky-50 text-[#0054A6]'
                            : isDark
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-emerald-50 text-[#00A651]'
                        }`}
                      >
                        {row.sourceLabel}
                      </span>
                      <div className="font-semibold">{row.systemOrPoint}</div>
                      <div className="text-[11px] text-slate-500">{row.location}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {row.volumeSummary}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                      {row.qualitySummary}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${stabilityBadgeClass(
                          row.stabilityStatus,
                          isDark
                        )}`}
                      >
                        {row.stabilityStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          row.compliant
                            ? isDark
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isDark
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {row.compliant ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {row.complianceLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onInspectSourceRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onInspectSourceRecord(row.recordId, row.sourceKind)
                            }
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onStartLabMeasurement({
                              category: row.recommendedLabCategory,
                              samplingPoint: row.location,
                            })
                          }
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                        >
                          <FlaskConical className="w-3.5 h-3.5" />
                          Catat Uji Lab
                        </button>
                        {onDeleteRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = records.find(
                                (r) => r.id === row.recordId
                              );
                              if (target) {
                                setDeleteError(null);
                                setDeleteTarget(target);
                              }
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
// 2. PENGUKURAN & UJI LABORATORIUM KUALITAS AIR (EVALUASI BAKU MUTU)
// ============================================================================

export interface WaterLabMeasurementHandle {
  openCreateModal: (prefill?: WaterLabPrefill) => void;
  openExportReport: () => void;
  openRecordById: (id: string) => void;
}

interface WaterLabMeasurementSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const WaterLabMeasurementSection = forwardRef<
  WaterLabMeasurementHandle,
  WaterLabMeasurementSectionProps
>(function WaterLabMeasurementSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const labRecords = useMemo(
    () =>
      records
        .filter(isWaterLabMeasurementRecord)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [records]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [benchmarkCategory, setBenchmarkCategory] =
    useState<WaterLabMeasurementCategory>(
      'Air Limbah Outlet IPAL (PermenLHK P.68/2016)'
    );
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [prefillBanner, setPrefillBanner] = useState('');

  // Form state
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<WaterLabMeasurementCategory>(
    'Air Limbah Outlet IPAL (PermenLHK P.68/2016)'
  );
  const [samplingPoint, setSamplingPoint] = useState(
    'Bak Outlet IPAL (MHKN-IPAL-OUT-01)'
  );
  const [labName, setLabName] = useState(
    'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)'
  );
  const [certificateNumber, setCertificateNumber] = useState('');
  const [pic, setPic] = useState(user.name);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [evaluationConclusion, setEvaluationConclusion] = useState('');
  const [correctiveActionPlan, setCorrectiveActionPlan] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>();
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openModalWithOptionalPrefill = (prefill?: WaterLabPrefill) => {
    const nowDate = new Date().toISOString().slice(0, 10);
    setDate(nowDate);
    setPic(user.name);
    setCertificateNumber('');
    setParamValues({});
    setEvaluationConclusion('');
    setCorrectiveActionPlan('');
    setAttachment(undefined);
    setFormError('');

    if (prefill) {
      setCategory(prefill.category);
      setSamplingPoint(prefill.samplingPoint);
      setPrefillBanner(
        `Terhubung dari data Pemantauan (${prefill.samplingPoint}) — standar acuan ${prefill.category}.`
      );
    } else {
      setCategory('Air Limbah Outlet IPAL (PermenLHK P.68/2016)');
      setSamplingPoint('Bak Outlet IPAL (MHKN-IPAL-OUT-01)');
      setPrefillBanner('');
    }
    setCreateOpen(true);
  };

  const handleExportArchive = () => {
    onOpenPrintReport(buildWaterLabMeasurementArchiveReport(labRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: openModalWithOptionalPrefill,
    openExportReport: handleExportArchive,
    openRecordById: (id: string) => {
      const found = labRecords.find((r) => r.id === id);
      if (found) setInspectRecord(found);
    },
  }));

  const activeTemplateSpecs = WATER_LAB_PARAMETER_TEMPLATES[category];

  const liveEvaluatedParams: WaterLabParameterResult[] = useMemo(() => {
    return activeTemplateSpecs.map((spec) => {
      const raw = paramValues[spec.key];
      const parsed = raw !== undefined && raw.trim() !== '' ? Number(raw) : null;
      return evaluateLabParameter(
        spec,
        parsed !== null && Number.isFinite(parsed) ? parsed : null
      );
    });
  }, [activeTemplateSpecs, paramValues]);

  const liveLabSummary = useMemo(
    () => summarizeLabMeasurement(liveEvaluatedParams),
    [liveEvaluatedParams]
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    readLabAttachment(file, setAttachment, setFormError);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!samplingPoint.trim()) {
      setFormError('Titik sampling wajib diisi.');
      return;
    }
    if (!labName.trim()) {
      setFormError('Nama laboratorium penguji wajib diisi.');
      return;
    }
    if (liveLabSummary.measuredCount === 0) {
      setFormError('Minimal masukkan nilai hasil ukur untuk 1 parameter kualitas air.');
      return;
    }

    const effectiveStatus: RecordStatus = liveLabSummary.overallPass
      ? 'Sesuai'
      : 'Perlu Tindak Lanjut';

    const autoConclusion =
      evaluationConclusion.trim() ||
      (liveLabSummary.overallPass
        ? `Seluruh ${liveLabSummary.measuredCount} parameter teruji memenuhi standar baku mutu (${liveLabSummary.compliancePct}%).`
        : `Terdapat ${liveLabSummary.exceededCount} dari ${liveLabSummary.measuredCount} parameter melebihi standar baku mutu yang berlaku.`);

    setSubmitting(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_air_limbah',
        subCategory: WATER_LAB_MEASUREMENT_SUBCATEGORY,
        title: `Hasil Uji Lab ${category.split(' (')[0]} — ${samplingPoint.trim()}`,
        reportTitle: `Laporan Hasil Uji Lab Kualitas Air (${certificateNumber.trim() || date})`,
        location: samplingPoint.trim(),
        date,
        status: effectiveStatus,
        riskLevel: liveLabSummary.overallPass ? 'Rendah' : 'Tinggi',
        pic: pic.trim() || user.name,
        assigneeUnit: 'FMSGA',
        numericValue: liveLabSummary.compliancePct,
        numericTarget: 100,
        numericUnit: '%',
        secondaryValue: liveLabSummary.compliantCount,
        secondaryLabel: 'Parameter Memenuhi',
        documentRef: certificateNumber.trim() || undefined,
        notes: autoConclusion,
        attachment,
        waterData: {
          kind: 'water_lab_measurement',
          measurementCategory: category,
          labName: labName.trim(),
          certificateNumber: certificateNumber.trim() || `LHU-${date}`,
          samplingPoint: samplingPoint.trim(),
          regulationRef: WATER_LAB_REGULATION_REF[category],
          labParameters: liveEvaluatedParams,
          evaluationConclusion: autoConclusion,
          correctiveActionPlan: correctiveActionPlan.trim() || undefined,
        },
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan hasil uji laboratorium.'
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
        verifyNote.trim() || `Verifikasi hasil uji lab kualitas air (${newStatus})`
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

  const kpis = useMemo(() => {
    let passCount = 0;
    let exceedReportCount = 0;
    let totalParamsMeasured = 0;
    let totalParamsPass = 0;
    for (const r of labRecords) {
      const s = summarizeLabMeasurement(r.waterData?.labParameters ?? []);
      if (s.overallPass) passCount++;
      else exceedReportCount++;
      totalParamsMeasured += s.measuredCount;
      totalParamsPass += s.compliantCount;
    }
    return {
      total: labRecords.length,
      passCount,
      exceedReportCount,
      totalParamsMeasured,
      totalParamsPass,
    };
  }, [labRecords]);

  const filteredLabRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return labRecords.filter((rec) => {
      if (
        categoryFilter !== 'ALL' &&
        (rec.waterData?.measurementCategory ?? '') !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        rec.code,
        rec.date,
        rec.location,
        rec.waterData?.labName ?? '',
        rec.waterData?.certificateNumber ?? '',
        rec.waterData?.measurementCategory ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [labRecords, searchQuery, categoryFilter]);

  // Saringan Tahun+Bulan untuk tabel hasil uji laboratorium (ekspor
  // arsip tetap memakai labRecords seperti semula).
  const ym = useYearMonthFilter(filteredLabRecords, (rec) => rec.date || rec.createdAt);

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

  const activeInspect = inspectRecord
    ? labRecords.find((r) => r.id === inspectRecord.id) ?? inspectRecord
    : null;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Laporan Hasil Uji (LHU)
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
            {kpis.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Arsip pengujian laboratorium KAN
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            LHU Memenuhi Baku Mutu
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#00A651]">
            {kpis.passCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            100% parameter sesuai regulasi
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            LHU Melebihi Baku Mutu
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
            {kpis.exceedReportCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Memerlukan koreksi / uji ulang
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Parameter Uji Memenuhi
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
            {kpis.totalParamsPass}/{kpis.totalParamsMeasured}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            pH, Suhu, BOD, COD, TSS, Amonia, TDS/RO
          </div>
        </div>
      </div>

      {/* Inline Standard vs Measured Comparison Panel */}
      {(() => {
        const latestForBenchmark =
          labRecords.find(
            (r) => r.waterData?.measurementCategory === benchmarkCategory
          ) ?? null;
        const benchmarkParams =
          latestForBenchmark?.waterData?.labParameters ??
          WATER_LAB_PARAMETER_TEMPLATES[benchmarkCategory].map((spec) =>
            evaluateLabParameter(spec, null)
          );
        const benchmarkSummary = summarizeLabMeasurement(benchmarkParams);

        return (
          <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex flex-wrap items-start justify-between gap-3 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                  Perbandingan Hasil Pengukuran Terkini vs Standar Baku Mutu
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Evaluasi langsung parameter kualitas air terhadap regulasi baku mutu yang berlaku ({WATER_LAB_REGULATION_REF[benchmarkCategory]}).
                </p>
              </div>
              {latestForBenchmark && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono font-semibold ${
                      isDark
                        ? 'bg-slate-800 text-sky-300'
                        : 'bg-sky-50 text-[#0054A6]'
                    }`}
                  >
                    LHU Terbaru: {latestForBenchmark.waterData?.certificateNumber || latestForBenchmark.code} ({latestForBenchmark.date})
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold ${
                      benchmarkSummary.overallPass
                        ? 'bg-[#00A651] text-white'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {benchmarkSummary.compliancePct}% Memenuhi ({benchmarkSummary.compliantCount}/{benchmarkSummary.measuredCount})
                  </span>
                </div>
              )}
            </div>

            {/* 3 Downward-Wrapping Standard Category Switcher */}
            <div
              className={`px-5 py-3 border-b grid grid-cols-1 md:grid-cols-3 gap-2 ${
                isDark
                  ? 'border-slate-800 bg-slate-900/60'
                  : 'border-slate-100 bg-slate-50/70'
              }`}
            >
              {WATER_LAB_CATEGORIES.map((cat) => {
                const isSelected = benchmarkCategory === cat;
                const matchRec = labRecords.find(
                  (r) => r.waterData?.measurementCategory === cat
                );
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBenchmarkCategory(cat)}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                      isSelected
                        ? isDark
                          ? 'bg-[#0054A6]/25 border-[#0054A6] text-white font-bold'
                          : 'bg-[#0054A6] border-[#0054A6] text-white font-bold shadow-xs'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="leading-snug">{cat}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        isSelected
                          ? 'text-sky-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {matchRec
                        ? `Terakhir diuji: ${matchRec.date} · ${matchRec.waterData?.samplingPoint || matchRec.location}`
                        : 'Belum ada data uji lab'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {benchmarkParams.map((p) => {
                let ratioPct = 0;
                if (p.measuredValue !== null) {
                  if (p.maxAllowed !== undefined && p.maxAllowed > 0) {
                    ratioPct = Math.min(
                      100,
                      Math.round((p.measuredValue / p.maxAllowed) * 100)
                    );
                  } else if (p.maxAllowed === 0) {
                    ratioPct = p.measuredValue === 0 ? 10 : 100;
                  } else {
                    ratioPct = 50;
                  }
                }
                const isExceed = p.status === 'Melebihi Baku Mutu';
                const isPass = p.status === 'Memenuhi';
                return (
                  <div
                    key={p.key}
                    className={`rounded-xl border p-3 text-xs ${
                      isExceed
                        ? isDark
                          ? 'bg-red-500/10 border-red-500/40'
                          : 'bg-red-50/70 border-red-200'
                        : subtleSurface
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold leading-snug">{p.label}</span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          isPass
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : isExceed
                              ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}
                      >
                        {isPass
                          ? 'Memenuhi'
                          : isExceed
                            ? 'Melebihi'
                            : 'Belum Diuji'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
                      <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {p.measuredValue !== null ? p.measuredValue : '-'}
                        {p.unit && p.unit !== '-' ? (
                          <span className="text-[11px] font-normal text-slate-500 ml-1">
                            {p.unit}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Baku: {p.standardLabel}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isExceed
                            ? 'bg-red-500'
                            : isPass
                              ? 'bg-[#00A651]'
                              : 'bg-slate-400'
                        }`}
                        style={{ width: `${ratioPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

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
              placeholder="Cari no. LHU, lab penguji, titik sampling..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Kategori Uji Lab</option>
            {WATER_LAB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <YearMonthFilter
            idPrefix="uji-lab-air"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="data"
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
            Export Rekap Uji Lab
          </button>
          <button
            type="button"
            onClick={() => openModalWithOptionalPrefill()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input &amp; Unggah Hasil Uji Lab
          </button>
        </div>
      </div>

      {/* Lab Measurement Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Kode &amp; Tanggal Uji</th>
                <th className="px-4 py-3 font-semibold">Kategori &amp; Titik Sampling</th>
                <th className="px-4 py-3 font-semibold">Laboratorium &amp; No. LHU</th>
                <th className="px-4 py-3 font-semibold">Ringkasan Parameter Utama</th>
                <th className="px-4 py-3 font-semibold">Evaluasi Baku Mutu</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Belum ada hasil uji laboratorium.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const wd = rec.waterData;
                  const params = wd?.labParameters ?? [];
                  const sum = summarizeLabMeasurement(params);
                  const previewParams = params
                    .filter((p) => p.measuredValue !== null)
                    .slice(0, 4)
                    .map((p) => `${p.label.split(' ')[0]} ${p.measuredValue}${p.unit !== '-' ? ` ${p.unit}` : ''}`)
                    .join(' · ');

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
                          {wd?.measurementCategory || '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {wd?.samplingPoint || rec.location}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{wd?.labName || '-'}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span>No. LHU: {wd?.certificateNumber || rec.documentRef || '-'}</span>
                          {rec.attachment && (
                            <span className="inline-flex items-center gap-0.5 text-[#0054A6] dark:text-sky-400 font-semibold">
                              <Paperclip className="w-3 h-3" />
                              File
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-slate-700 dark:text-slate-300 tabular-nums">
                          {previewParams || '-'}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {sum.measuredCount} parameter dievaluasi · PIC: {rec.pic}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              sum.overallPass
                                ? isDark
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isDark
                                  ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {sum.overallPass ? (
                              <FileCheck2 className="w-3 h-3" />
                            ) : (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            {sum.compliancePct}% ({sum.compliantCount}/{sum.measuredCount})
                          </span>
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
                                buildSingleWaterLabReport(rec, user.name)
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

      {/* Create Lab Measurement Modal */}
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
                  <FlaskConical className="w-4 h-4 text-[#00A651]" />
                  Input &amp; Evaluasi Hasil Uji Laboratorium Kualitas Air
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Catat parameter hasil uji lab, unggah sertifikat LHU, dan bandingkan otomatis terhadap standar baku mutu yang berlaku.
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
              className="flex-1 overflow-y-auto p-6 space-y-5 text-xs"
            >
              {prefillBanner && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 ${
                    isDark
                      ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                      : 'bg-sky-50 border-sky-200 text-[#0054A6]'
                  }`}
                >
                  <FlaskConical className="w-4 h-4 shrink-0" />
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
                  <label className="block font-semibold mb-1">Tanggal Uji / LHU *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Kategori Sampel &amp; Standar Baku Mutu *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as WaterLabMeasurementCategory);
                      setParamValues({});
                    }}
                    className={inputClass}
                  >
                    {WATER_LAB_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nomor Sertifikat LHU</label>
                  <input
                    type="text"
                    value={certificateNumber}
                    onChange={(e) => setCertificateNumber(e.target.value)}
                    placeholder="LHU/UP/2026/12-001"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Titik Sampling *</label>
                  <input
                    type="text"
                    value={samplingPoint}
                    onChange={(e) => setSamplingPoint(e.target.value)}
                    required
                    placeholder="Contoh: Bak Outlet IPAL (MHKN-IPAL-OUT-01)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Laboratorium Penguji *</label>
                  <input
                    type="text"
                    value={labName}
                    onChange={(e) => setLabName(e.target.value)}
                    required
                    className={inputClass}
                  />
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

              {/* Regulation Banner & Live Compliance Score */}
              <div
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 ${subtleSurface}`}
              >
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Acuan Regulasi Baku Mutu
                  </div>
                  <div className="font-semibold mt-0.5">
                    {WATER_LAB_REGULATION_REF[category]}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                      liveLabSummary.measuredCount === 0
                        ? isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-slate-200 text-slate-600'
                        : liveLabSummary.overallPass
                          ? 'bg-[#00A651] text-white'
                          : 'bg-red-600 text-white'
                    }`}
                  >
                    {liveLabSummary.measuredCount === 0
                      ? 'Belum Diisi'
                      : `${liveLabSummary.compliancePct}% Memenuhi (${liveLabSummary.compliantCount}/${liveLabSummary.measuredCount})`}
                  </span>
                </div>
              </div>

              {/* Interactive Parameter Comparison Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                  <thead>
                    <tr
                      className={
                        isDark
                          ? 'bg-slate-800 text-slate-300'
                          : 'bg-slate-100 text-slate-700'
                      }
                    >
                      <th className="px-3.5 py-2.5 font-semibold">Parameter Kualitas Air</th>
                      <th className="px-3.5 py-2.5 font-semibold">Standar Baku Mutu</th>
                      <th className="px-3.5 py-2.5 font-semibold w-40">Hasil Pengukuran</th>
                      <th className="px-3.5 py-2.5 font-semibold">Satuan</th>
                      <th className="px-3.5 py-2.5 font-semibold">Evaluasi Otomatis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {liveEvaluatedParams.map((param) => (
                      <tr key={param.key}>
                        <td className="px-3.5 py-2 font-semibold">{param.label}</td>
                        <td className="px-3.5 py-2 font-mono text-slate-600 dark:text-slate-300">
                          {param.standardLabel}
                        </td>
                        <td className="px-3.5 py-2">
                          <input
                            type="number"
                            step="any"
                            value={paramValues[param.key] ?? ''}
                            onChange={(e) =>
                              setParamValues((prev) => ({
                                ...prev,
                                [param.key]: e.target.value,
                              }))
                            }
                            placeholder="0"
                            className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${
                              param.status === 'Melebihi Baku Mutu'
                                ? 'border-red-500 bg-red-50/60 dark:bg-red-500/10'
                                : isDark
                                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                                  : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          />
                        </td>
                        <td className="px-3.5 py-2 text-slate-500">{param.unit}</td>
                        <td className="px-3.5 py-2 whitespace-nowrap">
                          {param.status === 'Memenuhi' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Memenuhi
                            </span>
                          ) : param.status === 'Melebihi Baku Mutu' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-700 dark:text-red-300 font-bold text-[11px]">
                              <AlertTriangle className="w-3 h-3" />
                              Melebihi Baku Mutu
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Belum Diuji</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Upload LHU Document + Conclusion */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-3">
                  <div>
                    <label className="block font-semibold mb-1">
                      Kesimpulan Evaluasi Baku Mutu
                    </label>
                    <textarea
                      rows={2}
                      value={evaluationConclusion}
                      onChange={(e) => setEvaluationConclusion(e.target.value)}
                      placeholder="Ringkasan hasil evaluasi laboratorium terhadap standar baku mutu..."
                      className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  {liveLabSummary.exceededCount > 0 && (
                    <div>
                      <label className="block font-semibold mb-1 text-red-600 dark:text-red-400">
                        Rencana Tindak Lanjut Perbaikan (Wajib jika ada deviasi)
                      </label>
                      <textarea
                        rows={2}
                        value={correctiveActionPlan}
                        onChange={(e) => setCorrectiveActionPlan(e.target.value)}
                        placeholder="Contoh: Penyesuaian dosis aerasi/klorinasi, backwash media, dan penjadwalan uji lab ulang..."
                        className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                          isDark
                            ? 'bg-slate-800 border-red-500/50 text-slate-100'
                            : 'bg-white border-red-300 text-slate-900'
                        }`}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    Unggah Dokumen LHU (PDF / Gambar)
                  </label>
                  <label
                    className={`flex flex-col items-center justify-center gap-1.5 h-24 px-3 rounded-xl border border-dashed cursor-pointer text-center ${
                      isDark
                        ? 'border-slate-700 hover:border-sky-500 text-slate-300'
                        : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                    }`}
                  >
                    <Upload className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {attachment ? attachment.fileName : 'Pilih file LHU (maks. 5 MB)'}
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
                  {submitting ? 'Menyimpan...' : 'Simpan Hasil Uji Lab'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Lab Measurement Modal */}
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
                <h3 className="text-base font-bold mt-0.5">{activeInspect.title}</h3>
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
                  <div className="text-[10px] uppercase text-slate-500">Tanggal Uji</div>
                  <div className="font-bold mt-0.5">{activeInspect.date}</div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Nomor LHU</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.waterData?.certificateNumber ||
                      activeInspect.documentRef ||
                      '-'}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Laboratorium</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.waterData?.labName || '-'}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Titik Sampling</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.waterData?.samplingPoint || activeInspect.location}
                  </div>
                </div>
              </div>

              {activeInspect.waterData?.regulationRef && (
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <span className="font-bold text-slate-500 uppercase text-[10px] block">
                    Regulasi Baku Mutu Acuan
                  </span>
                  <span className="font-semibold">
                    {activeInspect.waterData.regulationRef}
                  </span>
                </div>
              )}

              {/* Parameter Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                  <thead>
                    <tr
                      className={
                        isDark
                          ? 'bg-slate-800 text-slate-300'
                          : 'bg-slate-100 text-slate-700'
                      }
                    >
                      <th className="px-3.5 py-2 font-semibold">Parameter</th>
                      <th className="px-3.5 py-2 font-semibold">Baku Mutu</th>
                      <th className="px-3.5 py-2 font-semibold text-right">Hasil Uji</th>
                      <th className="px-3.5 py-2 font-semibold">Satuan</th>
                      <th className="px-3.5 py-2 font-semibold">Evaluasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {(activeInspect.waterData?.labParameters ?? []).map((p) => (
                      <tr key={p.key}>
                        <td className="px-3.5 py-2 font-semibold">{p.label}</td>
                        <td className="px-3.5 py-2 font-mono">{p.standardLabel}</td>
                        <td className="px-3.5 py-2 text-right font-bold tabular-nums">
                          {p.measuredValue !== null ? p.measuredValue : '-'}
                        </td>
                        <td className="px-3.5 py-2 text-slate-500">{p.unit}</td>
                        <td className="px-3.5 py-2 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              p.status === 'Memenuhi'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : p.status === 'Melebihi Baku Mutu'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(activeInspect.waterData?.evaluationConclusion || activeInspect.notes) && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="font-bold uppercase text-[11px] text-slate-500 mb-1">
                    Kesimpulan Evaluasi
                  </div>
                  <p className="leading-relaxed">
                    {activeInspect.waterData?.evaluationConclusion ||
                      activeInspect.notes}
                  </p>
                </div>
              )}

              {activeInspect.waterData?.correctiveActionPlan && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-3.5">
                  <div className="font-bold uppercase text-[11px] text-amber-700 dark:text-amber-300 mb-1">
                    Rencana Tindak Lanjut Perbaikan
                  </div>
                  <p>{activeInspect.waterData.correctiveActionPlan}</p>
                </div>
              )}

              {activeInspect.attachment?.dataUrl && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface} space-y-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold flex items-center gap-1.5 text-[11px] uppercase text-slate-500">
                      <FileText className="w-3.5 h-3.5" />
                      Lampiran LHU ({activeInspect.attachment.fileName})
                    </div>
                    <a
                      href={activeInspect.attachment.dataUrl}
                      download={activeInspect.attachment.fileName}
                      className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 font-semibold hover:underline"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Unduh LHU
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

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(
                      buildSingleWaterLabReport(activeInspect, user.name)
                    )
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Export Evaluasi Uji Lab (PDF / Word)
                </button>
              </div>

              {canVerify && (
                <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                  <div className="font-semibold">Verifikasi Hasil Uji Laboratorium</div>
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi..."
                    className={inputClass}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify('Sesuai')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verifikasi Sesuai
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
});
