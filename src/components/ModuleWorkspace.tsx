import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Paperclip,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MODULE_MAP } from '../data/flowchartCatalog';
import type {
  HseRecord,
  KomiteK3Stage,
  ModuleId,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  komiteK3StageLabel,
  komiteK3StageOf,
  komiteK3StageResponsible,
  komiteK3StageStepIndex,
  komiteK3StatusForStage,
} from '../utils/komiteK3Stage';
import { buildRecordsReport, type PrintableReportData } from '../utils/exportHelpers';
import { buildRecordSheets, downloadExportWorkbook, type ExportFormat } from '../utils/exportAllData';
import { buildModuleFlow } from '../utils/exportFlows';
import {
  buildYearOptions,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import {
  computeP2K3ReminderStatus,
  computePestControlTrend,
  computeScheduleComparison,
  computeWaterLimbahTrend,
  filterRecords,
} from '../utils/hseAnalytics';
import type { ThemeMode } from '../utils/theme';
import { GlassChartTooltip } from './GlassChartTooltip';
import { MayapadaLogo } from './MayapadaLogo';

interface ModuleWorkspaceProps {
  moduleId: ModuleId;
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onAddRecord: (moduleId: ModuleId, defaultSubCategory?: string) => void;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    note: string,
    komiteK3Stage?: KomiteK3Stage
  ) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

/** Alur Laporan Komite K3: HSE menyusun → input Disnaker → unggah → HC verifikasi. */
const KOMITE_K3_FLOW_STEPS = [
  { title: 'HSE Membuat Laporan', sub: 'Disusun Unit HSE', detail: 'Unit HSE menyusun laporan Komite K3 per semester' },
  { title: 'Input ke Disnaker', sub: 'Oleh Unit HSE', detail: 'Laporan diinput/disampaikan ke Disnaker' },
  { title: 'Unggah ke Web App', sub: 'Berkas diunggah HSE', detail: 'Berkas laporan selesai diunggah pada portal ini' },
  { title: 'HC Melihat & Memverifikasi', sub: 'Human Capital', detail: 'Human Capital memeriksa dan memverifikasi laporan' },
] as const;

/** Penanggung jawab tahap alur Komite K3 (status lama dipetakan ke tahap). */
function komiteK3Responsible(record: HseRecord): string {
  return komiteK3StageResponsible(komiteK3StageOf(record), record.status);
}

/** Label opsi filter status khusus modul Komite K3 (nilai filter tetap status generik). */
function komiteK3StatusFilterLabel(status: RecordStatus): string {
  switch (status) {
    case 'Dalam Proses':
      return 'HSE Membuat Laporan / Terinput ke Disnaker';
    case 'Menunggu Verifikasi':
      return 'Terunggah — Menunggu Verifikasi HC';
    case 'Perlu Tindak Lanjut':
      return 'Perlu Perbaikan';
    case 'Sesuai':
    case 'Selesai':
      return 'Terverifikasi HC';
    case 'Terlambat':
      return 'Terlambat';
  }
}

const STATUS_FILTERS: ('SEMUA' | RecordStatus)[] = [
  'SEMUA',
  'Sesuai',
  'Selesai',
  'Dalam Proses',
  'Menunggu Verifikasi',
  'Perlu Tindak Lanjut',
  'Terlambat',
];

function statusPillClass(status: RecordStatus): string {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return 'mhkn-status-pill mhkn-status-emerald';
    case 'Terlambat':
      return 'mhkn-status-pill mhkn-status-red';
    case 'Perlu Tindak Lanjut':
    case 'Menunggu Verifikasi':
      return 'mhkn-status-pill mhkn-status-amber';
    case 'Dalam Proses':
      return 'mhkn-status-pill mhkn-status-blue';
    default:
      return 'mhkn-status-pill mhkn-status-slate';
  }
}

export function ModuleWorkspace({
  moduleId,
  user,
  theme,
  customLogoUrl,
  records,
  initialInspectRecordId,
  onClearInitialInspect,
  onAddRecord,
  onVerifyRecord,
  onDeleteRecord,
  onOpenPrintReport,
}: ModuleWorkspaceProps) {
  const mod = MODULE_MAP[moduleId];
  const isKomiteK3 = moduleId === 'k3_laporan_p2k3';
  const isDark = theme === 'dark';
  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';

  const [selectedSubFlow, setSelectedSubFlow] = useState<string>('SEMUA');
  const [statusFilter, setStatusFilter] = useState<string>('SEMUA');
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedRecord, setInspectedRecord] = useState<HseRecord | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [stageActionError, setStageActionError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectedRecord?.id === deleteTarget.id) setInspectedRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };


  useEffect(() => {
    setSelectedSubFlow('SEMUA');
    setStatusFilter('SEMUA');
    setYearFilter('SEMUA');
    setSearchQuery('');
  }, [moduleId]);

  useEffect(() => {
    if (!initialInspectRecordId) return;
    const found = records.find((r) => r.id === initialInspectRecordId && r.moduleId === moduleId);
    if (found) {
      setInspectedRecord(found);
      onClearInitialInspect?.();
    }
  }, [initialInspectRecordId, moduleId, records, onClearInitialInspect]);

  const allModuleRecords = useMemo(
    () => records.filter((r) => r.moduleId === moduleId),
    [records, moduleId]
  );

  const extractRecordYear = (rec: HseRecord): string =>
    String(recordYear(rec) ?? new Date().getFullYear());

  // Rentang tahun bersama: tahun data tertua (atau 2026) s.d. tahun berjalan + 10.
  const availableYears = useMemo(
    () => buildYearOptions(allModuleRecords.map((r) => recordYear(r))),
    [allModuleRecords]
  );

  const moduleRecords = useMemo(() => {
    if (yearFilter === 'SEMUA') return allModuleRecords;
    return allModuleRecords.filter((r) => extractRecordYear(r) === yearFilter);
  }, [allModuleRecords, yearFilter]);

  const filteredRecords = useMemo(() => {
    const base = filterRecords(records, {
      moduleId,
      subCategory: selectedSubFlow,
      status: statusFilter,
      query: searchQuery,
    });
    if (yearFilter === 'SEMUA') return base;
    return base.filter((r) => extractRecordYear(r) === yearFilter);
  }, [records, moduleId, selectedSubFlow, statusFilter, searchQuery, yearFilter]);

  const compliantCount = moduleRecords.filter((r) => r.status === 'Sesuai' || r.status === 'Selesai').length;
  const compliancePct = moduleRecords.length > 0 ? Math.round((compliantCount / moduleRecords.length) * 100) : 100;
  const pendingCount = moduleRecords.filter(
    (r) => r.status === 'Menunggu Verifikasi' || r.status === 'Perlu Tindak Lanjut' || r.status === 'Terlambat'
  ).length;

  const pestTrend = useMemo(
    () => (moduleId === 'ling_pest_control' ? computePestControlTrend(moduleRecords) : []),
    [moduleId, moduleRecords]
  );
  const waterTrend = useMemo(
    () => (moduleId === 'ling_air_limbah' ? computeWaterLimbahTrend(moduleRecords) : []),
    [moduleId, moduleRecords]
  );
  const scheduleComp = useMemo(
    () => (moduleId === 'ling_pengukuran_kerja' ? computeScheduleComparison(moduleRecords) : []),
    [moduleId, moduleRecords]
  );
  const p2k3Reminders = useMemo(
    () => (moduleId === 'k3_laporan_p2k3' ? computeP2K3ReminderStatus(moduleRecords) : []),
    [moduleId, moduleRecords]
  );

  const buildCurrentReport = () =>
    buildRecordsReport(
      `Laporan ${mod.title} — Mayapada Hospital Kuningan (MHKN)`,
      `${mod.flowchartChain.join(' → ')} · Filter: ${selectedSubFlow === 'SEMUA' ? 'Seluruh Sub-Alur' : selectedSubFlow} · Tahun: ${yearFilter === 'SEMUA' ? 'Semua Tahun' : yearFilter}`,
      filteredRecords,
      user.name,
      `laporan-${moduleId}${yearFilter !== 'SEMUA' ? `-${yearFilter}` : ''}-${new Date().toISOString().slice(0, 10)}`
    );

  const handleExportAllData = async (format: ExportFormat) => {
    const subflowLabels = Object.fromEntries(mod.subFlows.map((sf) => [sf.id, sf.label]));
    await downloadExportWorkbook({
      flows: [buildModuleFlow(mod)],
      title: `Export Semua Data — ${mod.title}`,
      slug: moduleId,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(moduleRecords, { subflowLabels }),
    }, format);
  };

  const buildSingleRecordReport = (rec: HseRecord) =>
    buildRecordsReport(
      rec.reportTitle || rec.title,
      `${mod.title} · ${rec.code} · ${rec.location}`,
      [rec],
      user.name,
      `dokumen-${rec.code.toLowerCase()}`
    );

  const handleVerifyAction = async (targetStatus: RecordStatus, stage?: KomiteK3Stage) => {
    if (!inspectedRecord) return;
    setStageActionError(null);
    setVerifying(true);
    try {
      await onVerifyRecord(inspectedRecord.id, targetStatus, verifyNote, stage);
      const actorLabel = user.unit ? `${user.name} (${user.unit})` : `${user.name} (Admin HSE)`;
      setInspectedRecord((prev) => {
        if (!prev) return null;
        // Tahap HSE (penyusunan/Disnaker/unggah) bukan verifikasi: jangan
        // menandai laporan sebagai "diverifikasi" oleh pelaku tahap tersebut.
        const isVerificationStage = !stage || stage === 'terverifikasi' || stage === 'perbaikan';
        return {
          ...prev,
          status: targetStatus,
          komiteK3Stage: stage ?? prev.komiteK3Stage,
          verifiedBy: isVerificationStage ? actorLabel : prev.verifiedBy,
          verificationNote: verifyNote || prev.verificationNote,
        };
      });
      setVerifyNote('');
    } catch (err) {
      setStageActionError(
        err instanceof Error ? err.message : 'Gagal memperbarui tahap laporan.'
      );
    } finally {
      setVerifying(false);
    }
  };

  /** Aksi tahap berikutnya pada alur Laporan Komite K3. */
  const handleKomiteK3StageAction = async (nextStage: KomiteK3Stage) => {
    if (nextStage === 'perbaikan' && !verifyNote.trim()) {
      setStageActionError(
        'Isi catatan/alasan perbaikan terlebih dahulu agar HSE tahu yang harus diperbaiki.'
      );
      return;
    }
    await handleVerifyAction(komiteK3StatusForStage(nextStage), nextStage);
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {/* Flowchart Path Header + Actions */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-2">
          {mod.flowchartChain.map((node, i) => (
            <span key={node} className="inline-flex items-center gap-1.5">
              <span
                className={
                  i === mod.flowchartChain.length - 1 ? 'text-[#0054A6] dark:text-sky-400 font-medium' : ''
                }
              >
                {node}
              </span>
              {i < mod.flowchartChain.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
              )}
            </span>
          ))}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {mod.title}
            </h2>
            {mod.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{mod.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ExportAllButton onExport={handleExportAllData} />
            <button
              type="button"
              onClick={() => onOpenPrintReport(buildCurrentReport())}
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
              <span>Pratinjau &amp; Export</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onAddRecord(moduleId, selectedSubFlow === 'SEMUA' ? mod.subFlows[0]?.id : selectedSubFlow)
              }
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Unggah / Tambah Laporan</span>
            </button>
          </div>
        </div>

        {/* Inline Module KPI Summary Strip */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Pencatatan</p>
            <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {moduleRecords.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Kepatuhan Modul</p>
            <p className="font-mono text-xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums mt-0.5">
              {compliancePct}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Perlu Tindak Lanjut / Verifikasi</p>
            <p className="font-mono text-xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums mt-0.5">
              {pendingCount}
            </p>
          </div>
          {!isKomiteK3 && (
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Unit Verifikator Utama</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">{mod.defaultVerifierUnit}</p>
            </div>
          )}
        </div>
      </div>

      {/* Alur Laporan Komite K3 — gaya kartu tahap bernomor seperti alur pelaporan insiden */}
      {isKomiteK3 && (
        <div className="p-4 rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/20 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold flex items-center gap-2 text-sky-800 dark:text-sky-200">
                <span className="w-3 h-3 rounded-full shrink-0 bg-[#0054A6]" aria-hidden="true" />
                <span>Alur Laporan Komite K3</span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                Status pada tabel menunjukkan tahap laporan dan penanggung jawabnya.
              </p>
            </div>
            <span className="font-mono text-[11px] font-bold shrink-0 text-sky-800 dark:text-sky-200">
              4 Tahap
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            {KOMITE_K3_FLOW_STEPS.map((step, idx) => (
              <div
                key={step.title}
                className="relative p-2 rounded-lg border bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <p className="font-bold leading-tight">
                  {idx + 1}. {step.title}
                </p>
                <p className="text-[10px] mt-0.5 opacity-85">{step.sub}</p>
                <p className="text-[10px] mt-1 leading-relaxed text-slate-500 dark:text-slate-400">{step.detail}</p>
                {idx < KOMITE_K3_FLOW_STEPS.length - 1 && (
                  <ChevronRight className="hidden sm:block w-4 h-4 text-slate-300 dark:text-slate-600 absolute top-1/2 -right-2.5 -translate-y-1/2" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Specialized Module Analytics Widgets (Matching Flowchart Special Nodes) */}

      {moduleId === 'ling_pest_control' && pestTrend.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-1">
              Grafik Pemantauan Pest Control
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Perbandingan Rekap Komplain Unit Harian vs Temuan Petugas per periode
            </p>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={pestTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                    content={<GlassChartTooltip unit="kasus" />}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="komplain" name="Komplain Unit" fill="#0054A6" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="temuan" name="Temuan Petugas" fill="#00A651" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Line type="monotone" dataKey="target" name="Target Maks" stroke="#0284C7" strokeWidth={2} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="lg:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-1">
              Analisis RCA Terbaru
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Akar masalah &amp; tindakan perbaikan struktural
            </p>
            <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
              {moduleRecords
                .filter((r) => r.rcaSummary)
                .map((r) => (
                  <div key={r.id} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {r.code} · {r.date}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{r.rcaSummary}</p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {moduleId === 'ling_air_limbah' && waterTrend.length > 0 && (
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-1">
            Grafik Pemantauan &amp; Pengukuran Debit Air Limbah IPAL
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Rekap debit harian (m³/hari) dan pemantauan kualitas outlet sesuai baku mutu PermenLHK
          </p>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={waterTrend} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 200]} tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                <Tooltip content={<GlassChartTooltip unit="m³" />} />
                <Area
                  type="monotone"
                  dataKey="debitIpal"
                  name="Debit IPAL (m³/hari)"
                  stroke="#00A651"
                  fill="#00A651"
                  fillOpacity={0.16}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {moduleId === 'ling_pengukuran_kerja' && scheduleComp.length > 0 && (
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-1">
            Perbandingan Rencana Jadwal vs Realisasi Jadwal Pelaksanaan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Jumlah titik pengukuran fisika, kimia &amp; mikrobiologi udara
          </p>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scheduleComp} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: chartTickColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                  content={<GlassChartTooltip unit="titik" />}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="rencana" name="Rencana Jadwal (titik)" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                <Bar dataKey="realisasi" name="Realisasi Pelaksanaan (titik)" fill="#0054A6" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Sub-Flow Segmented Tabs (Exact Flowchart Sub-Nodes) */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSubFlow('SEMUA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedSubFlow === 'SEMUA'
                ? 'bg-[#0054A6] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Semua Sub-Alur ({moduleRecords.length})
          </button>
          {mod.subFlows.map((sf) => {
            const count = moduleRecords.filter((r) => r.subCategory === sf.id).length;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setSelectedSubFlow(sf.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selectedSubFlow === sf.id
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {sf.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Unified Search & Status Filter Toolbar */}
        <div className="mhkn-filter-toolbar">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cari kode, judul laporan, lokasi, PIC, atau nomor dokumen di ${mod.title}...`}
              aria-label={`Cari data di ${mod.title}`}
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <YearSelect
            id="module-year-filter"
            value={yearFilter}
            onChange={setYearFilter}
            years={availableYears}
          />

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="module-status-filter" className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Status:
            </label>
            <select
              id="module-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
            >
              {STATUS_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st === 'SEMUA'
                    ? 'Semua Status'
                    : isKomiteK3
                      ? komiteK3StatusFilterLabel(st)
                      : st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* High-Density Data Grid */}
        {filteredRecords.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Belum ada data pada filter ini</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {yearFilter === 'SEMUA'
                ? 'Tambahkan pencatatan atau unggah laporan baru untuk sub-alur ini.'
                : `Tidak ada data pada Tahun ${yearFilter}. Pilih tahun lain atau tambahkan pencatatan baru.`}
            </p>
            <button
              type="button"
              onClick={() =>
                onAddRecord(moduleId, selectedSubFlow === 'SEMUA' ? mod.subFlows[0]?.id : selectedSubFlow)
              }
              className="mt-4 min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Unggah Laporan Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Kode &amp; Tanggal</th>
                  <th className="py-2.5 px-3">Judul Laporan &amp; Sub-Alur</th>
                  <th className="py-2.5 px-3">Lokasi / Unit</th>
                  {!isKomiteK3 && <th className="py-2.5 px-3 text-right">Pengukuran / Nilai</th>}
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 pr-4 align-top whitespace-nowrap">
                      <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {rec.code}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {rec.date}
                      </p>
                    </td>
                    <td className="py-3 px-3 align-top max-w-[340px]">
                      <p className="font-medium text-slate-900 dark:text-slate-100 text-[13px] leading-snug">
                        {rec.reportTitle || rec.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {rec.subCategory}
                        {rec.documentRef ? ` · Dok: ${rec.documentRef}` : ''}
                      </p>
                      {rec.attachment && (
                        <p className="text-[11px] text-[#00A651] dark:text-emerald-400 mt-1 inline-flex items-center gap-1 font-medium">
                          <Paperclip className="w-3 h-3" />
                          <span className="truncate max-w-[220px]">{rec.attachment.fileName}</span>
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <p className="text-xs text-slate-800 dark:text-slate-200">{rec.location}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">PIC: {rec.pic}</p>
                    </td>
                    {!isKomiteK3 && (
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                        {rec.numericValue !== undefined ? (
                          <div>
                            <span className="font-semibold">
                              {rec.numericValue} {rec.numericUnit ?? ''}
                            </span>
                            {rec.secondaryValue !== undefined && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {rec.secondaryLabel ?? 'Realisasi'}: {rec.secondaryValue}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <span className={statusPillClass(rec.status)}>
                        <span className="mhkn-status-dot" aria-hidden="true" />
                        <span>
                          {isKomiteK3 ? komiteK3StageLabel(komiteK3StageOf(rec)) : rec.status}
                        </span>
                      </span>
                      {isKomiteK3 ? (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          PJ: {komiteK3Responsible(rec)}
                        </p>
                      ) : (
                        rec.riskLevel && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Risiko: {rec.riskLevel}</p>
                        )
                      )}
                    </td>
                    <td className="py-3 pl-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedRecord(rec);
                          setVerifyNote('');
                          setStageActionError(null);
                        }}
                        className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Detail
                      </button>
                      {onDeleteRecord && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(rec);
                          }}
                          className="ml-3 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Detail & Verification Slide-Over Modal with Official Mayapada Report Header */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${inspectedRecord.code}`}
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#111C2E] h-full overflow-y-auto p-6 shadow-xl flex flex-col justify-between border-l border-slate-200 dark:border-slate-800">
            <div className="space-y-5">
              {/* Official Mayapada Hospital Letterhead + Report Title */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" />
                  <button
                    type="button"
                    onClick={() => setInspectedRecord(null)}
                    aria-label="Tutup panel detail"
                    className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {inspectedRecord.code} · {inspectedRecord.date}
                  </p>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-0.5 leading-snug">
                    {inspectedRecord.reportTitle || inspectedRecord.title}
                  </h3>
                  <p className="text-xs text-[#0054A6] dark:text-sky-400 mt-1">
                    {inspectedRecord.flowDetail || inspectedRecord.subCategory}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPrintReport(buildSingleRecordReport(inspectedRecord))}
                  className="w-full min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-[#0054A6] dark:text-sky-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Pratinjau &amp; Cetak Dokumen Ini</span>
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">
                    {isKomiteK3 ? 'Tahap Laporan' : 'Status Saat Ini'}
                  </dt>
                  <dd className="mt-1">
                    <span className={statusPillClass(inspectedRecord.status)}>
                      <span className="mhkn-status-dot" aria-hidden="true" />
                      <span>
                        {isKomiteK3
                          ? komiteK3StageLabel(komiteK3StageOf(inspectedRecord))
                          : inspectedRecord.status}
                      </span>
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Lokasi / Unit</dt>
                  <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">{inspectedRecord.location}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">PIC Pelaksana</dt>
                  <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">{inspectedRecord.pic}</dd>
                </div>
                {isKomiteK3 ? (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Penanggung Jawab Tahap</dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {komiteK3Responsible(inspectedRecord)}
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Unit Verifikator</dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {inspectedRecord.assigneeUnit || '-'}
                    </dd>
                  </div>
                )}
                {inspectedRecord.documentRef && (
                  <div className="col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">Nomor Bukti Dokumen / Sertifikat</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {inspectedRecord.documentRef}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Tahap Alur Laporan Komite K3 — gaya kartu tahap seperti alur pelaporan insiden */}
              {isKomiteK3 &&
                (() => {
                  const stage = komiteK3StageOf(inspectedRecord);
                  const currentStep = komiteK3StageStepIndex(stage);
                  const verified = stage === 'terverifikasi';
                  const needsRepair = stage === 'perbaikan';
                  const stageLabel = verified
                    ? 'Terverifikasi HC'
                    : needsRepair
                      ? 'Perlu Perbaikan'
                      : KOMITE_K3_FLOW_STEPS[currentStep]?.title ?? '';
                  return (
                    <div
                      className={`p-4 rounded-xl border space-y-3 ${
                        verified
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                          : needsRepair
                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                            : 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p
                            className={`text-xs font-bold flex items-center gap-2 ${
                              verified
                                ? 'text-emerald-800 dark:text-emerald-200'
                                : needsRepair
                                  ? 'text-amber-800 dark:text-amber-200'
                                  : 'text-sky-800 dark:text-sky-200'
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full shrink-0 ${
                                verified ? 'bg-[#00A651]' : needsRepair ? 'bg-amber-500' : 'bg-[#0054A6]'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{stageLabel}</span>
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                            Penanggung jawab tahap ini: {komiteK3Responsible(inspectedRecord)}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-[11px] font-bold shrink-0 ${
                            verified
                              ? 'text-emerald-800 dark:text-emerald-200'
                              : needsRepair
                                ? 'text-amber-800 dark:text-amber-200'
                                : 'text-sky-800 dark:text-sky-200'
                          }`}
                        >
                          Tahap {Math.min(currentStep + 1, 4)}/4
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        {KOMITE_K3_FLOW_STEPS.map((step, idx) => {
                          const done = idx < currentStep || verified;
                          const active = idx === currentStep && !verified;
                          return (
                            <div
                              key={step.title}
                              className={`p-2 rounded-lg border ${
                                done
                                  ? 'bg-emerald-100/80 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                                  : active
                                    ? needsRepair
                                      ? 'bg-amber-100/80 dark:bg-amber-950/60 border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                                      : 'bg-sky-100/80 dark:bg-sky-950/60 border-sky-400 dark:border-sky-700 text-sky-900 dark:text-sky-200'
                                    : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <p className="font-bold leading-tight">
                                {idx + 1}. {step.title}
                              </p>
                              <p className="text-[10px] mt-0.5 opacity-85">{step.sub}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

              {/* Uploaded Report Attachment Preview */}
              {inspectedRecord.attachment && (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#00A651]" />
                      <span>Lampiran Laporan Terunggah</span>
                    </p>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {Math.max(1, Math.round(inspectedRecord.attachment.sizeBytes / 1024))} KB
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                    {inspectedRecord.attachment.fileName}
                  </p>
                  {inspectedRecord.attachment.mimeType.startsWith('image/') &&
                    inspectedRecord.attachment.dataUrl && (
                      <img
                        src={inspectedRecord.attachment.dataUrl}
                        alt={inspectedRecord.reportTitle || inspectedRecord.title}
                        className="w-full max-h-48 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    )}
                </div>
              )}

              {inspectedRecord.rcaSummary && (
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Analisis RCA / Pengendalian</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {inspectedRecord.rcaSummary}
                  </p>
                </div>
              )}

              {inspectedRecord.notes && (
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Catatan Lapangan</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {inspectedRecord.notes}
                  </p>
                </div>
              )}

              {!isKomiteK3 && inspectedRecord.checklist && inspectedRecord.checklist.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">Checklist Kepatuhan</p>
                  <ul className="space-y-2">
                    {inspectedRecord.checklist.map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            item.checked ? 'text-[#00A651] dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                        <span>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {inspectedRecord.verifiedBy && (
                <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                  <p className="font-semibold">
                    {isKomiteK3
                      ? komiteK3StageOf(inspectedRecord) === 'perbaikan'
                        ? `Perbaikan diminta oleh ${inspectedRecord.verifiedBy}`
                        : komiteK3StageOf(inspectedRecord) === 'terverifikasi'
                          ? `Diverifikasi oleh ${inspectedRecord.verifiedBy}`
                          : `Tindakan terakhir oleh ${inspectedRecord.verifiedBy}`
                      : `Diverifikasi oleh ${inspectedRecord.verifiedBy}`}
                  </p>
                  {inspectedRecord.verificationNote && <p className="mt-1">{inspectedRecord.verificationNote}</p>}
                </div>
              )}

              {(user.role === 'ADMIN' || user.role === 'VERIFIKATOR') &&
                (isKomiteK3 ? (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Tindakan Tahap Laporan Komite K3 ({user.unit || 'Admin HSE'})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tahap saat ini:{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {komiteK3StageLabel(komiteK3StageOf(inspectedRecord))}
                      </span>{' '}
                      · PJ: {komiteK3Responsible(inspectedRecord)}
                    </p>
                    <textarea
                      rows={2}
                      value={verifyNote}
                      onChange={(e) => {
                        setVerifyNote(e.target.value);
                        setStageActionError(null);
                      }}
                      placeholder={
                        komiteK3StageOf(inspectedRecord) === 'terunggah'
                          ? 'Catatan verifikasi HC, atau alasan perbaikan yang diminta...'
                          : 'Catatan tahap (opsional)...'
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                    {stageActionError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300">
                        {stageActionError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {komiteK3StageOf(inspectedRecord) === 'penyusunan' && (
                        <button
                          type="button"
                          disabled={verifying}
                          onClick={() => handleKomiteK3StageAction('disnaker')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Tandai Terinput ke Disnaker
                        </button>
                      )}
                      {(komiteK3StageOf(inspectedRecord) === 'disnaker' ||
                        komiteK3StageOf(inspectedRecord) === 'perbaikan') && (
                        <button
                          type="button"
                          disabled={verifying}
                          onClick={() => handleKomiteK3StageAction('terunggah')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Tandai Terunggah ke Web App
                        </button>
                      )}
                      {komiteK3StageOf(inspectedRecord) === 'terunggah' && (
                        <>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleKomiteK3StageAction('terverifikasi')}
                            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Verifikasi Laporan
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleKomiteK3StageAction('perbaikan')}
                            className="min-h-[38px] px-3.5 rounded-lg border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 hover:bg-[#E0EEF9] dark:hover:bg-sky-900/50 text-[#003B73] dark:text-sky-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Minta Perbaikan
                          </button>
                        </>
                      )}
                      {komiteK3StageOf(inspectedRecord) === 'terverifikasi' && (
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          Laporan sudah terverifikasi HC — seluruh tahap alur selesai.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Tindakan Verifikasi ({user.unit || 'Admin HSE'})
                    </p>
                    <textarea
                      rows={2}
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Tambahkan catatan verifikasi atau arahan tindak lanjut..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                    {stageActionError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300">
                        {stageActionError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerifyAction('Sesuai')}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Setujui (Sesuai)
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerifyAction('Selesai')}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Tandai Selesai / Ter-submit
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerifyAction('Perlu Tindak Lanjut')}
                        className="min-h-[38px] px-3.5 rounded-lg border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 hover:bg-[#E0EEF9] dark:hover:bg-sky-900/50 text-[#003B73] dark:text-sky-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Minta Tindak Lanjut
                      </button>
                    </div>
                  </div>
                ))}

              {onDeleteRecord && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(inspectedRecord);
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Data Ini
                  </button>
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
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
