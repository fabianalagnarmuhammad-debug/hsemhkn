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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileDown,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  WORK_ENV_ERGONOMICS_METHODS,
  WORK_ENV_ERGONOMICS_RISK_LEVELS,
  WORK_ENV_ERGONOMICS_SUBCATEGORY,
  WORK_ENV_LAB_EXECUTORS,
  WORK_ENV_MSD_AREAS,
  WORK_ENV_PARAMETERS_BY_FACTOR,
  WORK_ENV_UNITS,
  computeWorkEnvErgonomicsSummary,
  evaluateErgonomicsRisk,
  isWorkEnvErgonomicsRecord,
} from '../data/workEnvironmentConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WorkEnvErgonomicsMethod,
  WorkEnvErgonomicsRisk,
} from '../types/hse';
import {
  buildSingleWorkEnvErgonomicsReport,
  buildWorkEnvErgonomicsReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import type { WorkEnvSectionHandle } from './WorkEnvironmentSections';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface WorkEnvErgonomicsSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_DOC_BYTES = 5 * 1024 * 1024;

function readAttachment(
  file: File,
  onLoaded: (att: ReportAttachment) => void,
  onError: (msg: string) => void
) {
  if (file.size > MAX_DOC_BYTES) {
    onError('Ukuran dokumen lampiran maksimal 5 MB.');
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
  reader.onerror = () => onError('Gagal membaca file lampiran.');
  reader.readAsDataURL(file);
}

function riskBadgeClass(risk: WorkEnvErgonomicsRisk, isDark: boolean): string {
  switch (risk) {
    case 'Rendah':
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'Sedang':
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
        : 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Tinggi':
      return isDark
        ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
        : 'bg-orange-50 text-orange-800 border border-orange-200';
    case 'Sangat Tinggi':
      return isDark
        ? 'bg-red-500/15 text-red-300 border border-red-500/30'
        : 'bg-red-50 text-red-700 border border-red-200';
  }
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
      : 'bg-amber-50 text-amber-800 border border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border border-sky-200';
}

function scoreHintForMethod(method: WorkEnvErgonomicsMethod): string {
  switch (method) {
    case 'REBA':
      return 'Skala 1–15 (1–3 Rendah · 4–7 Sedang · 8–10 Tinggi · 11–15 Sangat Tinggi)';
    case 'RULA':
      return 'Skala 1–7 (1–2 Rendah · 3–4 Sedang · 5–6 Tinggi · 7 Sangat Tinggi)';
    case 'ROSA (Komputer/VDU)':
      return 'Skala 1–10 (1–3 Rendah · 4–5 Sedang · 6–7 Tinggi · 8–10 Sangat Tinggi)';
    case 'NIOSH Lifting':
      return 'Lifting Index (≤ 1,0 Rendah · 1,1–2,0 Sedang · 2,1–3,0 Tinggi · > 3,0 Sangat Tinggi)';
    case 'Checklist Ergonomi RS':
      return 'Persentase Kepatuhan 0–100% (≥ 80% Rendah · 60–79% Sedang · < 60% Tinggi)';
  }
}

export const WorkEnvErgonomicsSection = forwardRef<
  WorkEnvSectionHandle,
  WorkEnvErgonomicsSectionProps
>(function WorkEnvErgonomicsSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';

  const ergRecords = useMemo(
    () =>
      records
        .filter(isWorkEnvErgonomicsRecord)
        .sort((a, b) =>
          (b.workEnvData?.actualDate || b.date).localeCompare(a.workEnvData?.actualDate || a.date)
        ),
    [records]
  );

  const summary = useMemo(() => computeWorkEnvErgonomicsSummary(records), [records]);

  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<WorkEnvErgonomicsMethod | 'ALL'>('ALL');
  const [riskFilter, setRiskFilter] = useState<WorkEnvErgonomicsRisk | 'ALL'>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<RecordStatus>('Sesuai');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Create form state
  const [unitLocation, setUnitLocation] = useState<string>(WORK_ENV_UNITS[10]);
  const [workActivity, setWorkActivity] = useState('');
  const [assessmentDate, setAssessmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<WorkEnvErgonomicsMethod>('REBA');
  const [scoreInput, setScoreInput] = useState('4');
  const [evaluatedWorkers, setEvaluatedWorkers] = useState('10');
  const [executorLab, setExecutorLab] = useState(
    WORK_ENV_LAB_EXECUTORS[5] || 'Tim Ergonomi HSE & Fisioterapi MHKN'
  );
  const [reportNumber, setReportNumber] = useState('');
  const [selectedParams, setSelectedParams] = useState<string[]>([
    WORK_ENV_PARAMETERS_BY_FACTOR.Ergonomi[0],
    WORK_ENV_PARAMETERS_BY_FACTOR.Ergonomi[1],
  ]);
  const [selectedMsd, setSelectedMsd] = useState<string[]>(['Punggung Bawah (Low Back)']);
  const [postureFindings, setPostureFindings] = useState('');
  const [controlRecommendations, setControlRecommendations] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const numericScore = Number(scoreInput);
  const liveEval = useMemo(
    () => evaluateErgonomicsRisk(method, Number.isFinite(numericScore) ? numericScore : 0),
    [method, numericScore]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ergRecords.filter((rec) => {
      const wd = rec.workEnvData;
      const recMethod = wd?.ergonomicsMethod ?? 'REBA';
      const recScore = wd?.ergonomicsScore ?? rec.secondaryValue ?? 0;
      const recRisk = wd?.ergonomicsRiskLevel ?? evaluateErgonomicsRisk(recMethod, recScore).riskLevel;
      if (methodFilter !== 'ALL' && recMethod !== methodFilter) return false;
      if (riskFilter !== 'ALL' && recRisk !== riskFilter) return false;
      if (q) {
        const hay = `${rec.code} ${rec.title} ${rec.location} ${wd?.workActivity ?? ''} ${recMethod} ${(wd?.msdComplaints ?? []).join(' ')} ${rec.pic}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ergRecords, searchQuery, methodFilter, riskFilter]);

  // Saringan Tahun+Bulan tampilan berdasarkan tanggal penilaian ergonomi;
  // ekspor rekap tetap memakai seluruh records seperti sebelumnya.
  const ym = useYearMonthFilter(
    filteredRecords,
    (rec) => rec.workEnvData?.actualDate || rec.date
  );
  const visibleRecords = ym.filtered;

  useImperativeHandle(ref, () => ({
    openCreateModal: () => {
      setFormError(null);
      setCreateOpen(true);
    },
    openExportReport: () => {
      onOpenPrintReport(buildWorkEnvErgonomicsReport(records, user.name));
    },
    openRecordById: (id: string) => {
      const found = ergRecords.find((r) => r.id === id);
      if (found) {
        setInspectRecord(found);
        setVerifyStatus(found.status);
        setVerifyNote(found.verificationNote || '');
      }
    },
  }));

  const toggleParam = (param: string) => {
    setSelectedParams((prev) =>
      prev.includes(param) ? prev.filter((p) => p !== param) : [...prev, param]
    );
  };

  const toggleMsd = (area: string) => {
    setSelectedMsd((prev) => {
      if (area === 'Tidak Ada Keluhan Signifikan') {
        return prev.includes(area) ? [] : [area];
      }
      const withoutNone = prev.filter((a) => a !== 'Tidak Ada Keluhan Signifikan');
      return withoutNone.includes(area)
        ? withoutNone.filter((a) => a !== area)
        : [...withoutNone, area];
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    readAttachment(
      file,
      (att) => setAttachment(att),
      (msg) => setFormError(msg)
    );
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedActivity = workActivity.trim();
    if (!trimmedActivity) {
      setFormError('Aktivitas / posisi kerja yang dievaluasi wajib diisi.');
      return;
    }
    if (!Number.isFinite(numericScore) || numericScore < 0) {
      setFormError('Skor penilaian ergonomi harus berupa angka valid (≥ 0).');
      return;
    }
    const workersNum = Math.max(1, Math.round(Number(evaluatedWorkers) || 1));

    const derivedStatus: RecordStatus =
      liveEval.riskLevel === 'Rendah' ? 'Sesuai' : 'Perlu Tindak Lanjut';
    const derivedRecordRisk =
      liveEval.riskLevel === 'Sangat Tinggi'
        ? 'Kritis'
        : liveEval.riskLevel === 'Tinggi'
          ? 'Tinggi'
          : liveEval.riskLevel === 'Sedang'
            ? 'Sedang'
            : 'Rendah';

    const yearNum = Number(assessmentDate.slice(0, 4)) || 2026;
    const monthNum = Number(assessmentDate.slice(5, 7)) || 1;
    const paramsList =
      selectedParams.length > 0 ? selectedParams : [WORK_ENV_PARAMETERS_BY_FACTOR.Ergonomi[0]];
    const msdList =
      selectedMsd.length > 0 ? selectedMsd : ['Tidak Ada Keluhan Signifikan'];

    setSaving(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_pengukuran_kerja',
        subCategory: WORK_ENV_ERGONOMICS_SUBCATEGORY,
        title: `Evaluasi Ergonomi (${method}) — ${trimmedActivity}`,
        reportTitle: `Laporan Pengukuran Ergonomi Kerja (${method}) — ${unitLocation}`,
        location: unitLocation,
        date: assessmentDate,
        status: derivedStatus,
        riskLevel: derivedRecordRisk,
        pic: user.name,
        assigneeUnit: 'FMSGA',
        numericValue: workersNum,
        numericUnit: 'Staf',
        secondaryValue: numericScore,
        secondaryLabel: `Skor ${method}`,
        documentRef: reportNumber.trim() || undefined,
        notes: postureFindings.trim() || liveEval.actionLabel,
        attachment,
        workEnvData: {
          kind: 'work_env_ergonomics',
          factor: 'Ergonomi',
          parameters: paramsList,
          targetYear: yearNum,
          targetMonth: monthNum,
          actualDate: assessmentDate,
          plannedPoints: workersNum,
          realizedPoints: workersNum,
          executorLab: executorLab.trim() || 'Tim Ergonomi HSE & Fisioterapi MHKN',
          executorType: 'Internal HSE / Lingkungan',
          reportNumber: reportNumber.trim() || undefined,
          nabStatus: liveEval.riskLevel === 'Rendah' ? 'Memenuhi NAB' : 'Sebagian Melebihi NAB',
          ergonomicsMethod: method,
          ergonomicsScore: numericScore,
          ergonomicsRiskLevel: liveEval.riskLevel,
          workActivity: trimmedActivity,
          evaluatedWorkers: workersNum,
          msdComplaints: msdList,
          postureFindings: postureFindings.trim() || liveEval.actionLabel,
          controlRecommendations:
            controlRecommendations.trim() || liveEval.actionLabel,
        },
      });
      setCreateOpen(false);
      setWorkActivity('');
      setPostureFindings('');
      setControlRecommendations('');
      setReportNumber('');
      setAttachment(undefined);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian ergonomi.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(inspectRecord.id, verifyStatus, verifyNote.trim());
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
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const maxMsdCount = summary.topMsdComplaints[0]?.count || 1;
  const chartData = summary.byMethod.map((m) => ({
    method: m.method.replace(' (Komputer/VDU)', '').replace(' Ergonomi RS', ' RS'),
    jumlah: m.count,
    rataSkor: m.avgScore,
  }));

  return (
    <div className="space-y-5">
      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Evaluasi Ergonomi
            </span>
            <span className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.totalAssessments}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            REBA, RULA, ROSA, NIOSH &amp; Checklist RS
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Staf / Workstation Dievaluasi
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/70 text-[#0054A6] dark:text-sky-300 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.totalEvaluatedWorkers}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Total sampel staf &amp; stasiun kerja RS
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Risiko Rendah / Sesuai
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-[#00A651] dark:text-emerald-300 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {summary.compliancePct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.lowRiskCount} dari {summary.totalAssessments} unit memenuhi ergonomi
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Perlu Intervensi Ergonomi
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            {summary.interventionCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Penilaian dengan risiko Sedang–Sangat Tinggi
          </p>
        </div>
      </div>

      {/* Analytics Row: Metode Breakdown Chart + Keluhan MSDs (Nordic Body Map) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`lg:col-span-7 min-w-0 overflow-hidden rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sebaran Pengukuran Ergonomi per Metode
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Jumlah evaluasi terlaksana dan rata-rata skor risiko ergonomi
              </p>
            </div>
            <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          </div>
          {chartData.length > 0 ? (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1E293B' : '#E2E8F0'}
                  />
                  <XAxis
                    dataKey="method"
                    tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#475569' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#475569' }}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      String(val ?? ''),
                      name === 'jumlah' ? 'Jumlah Evaluasi' : 'Rata-rata Skor',
                    ]}
                  />
                  <Bar
                    dataKey="jumlah"
                    name="jumlah"
                    fill="#0D9488"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="rataSkor"
                    name="rataSkor"
                    fill="#0054A6"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-10 text-center">
              Belum ada data penilaian ergonomi.
            </p>
          )}
        </div>

        <div className={`lg:col-span-5 min-w-0 overflow-hidden rounded-2xl border p-4 ${cardSurface}`}>
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Keluhan Muskuloskeletal (MSDs) Terbanyak
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pemetaan area tubuh berdasarkan Nordic Body Map unit kerja
            </p>
          </div>
          {summary.topMsdComplaints.length > 0 ? (
            <div className="space-y-2.5">
              {summary.topMsdComplaints.slice(0, 5).map((item) => {
                const widthPct = Math.round((item.count / maxMsdCount) * 100);
                return (
                  <div key={item.area} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {item.area}
                      </span>
                      <span className="font-mono font-bold text-teal-700 dark:text-teal-300 tabular-nums shrink-0">
                        {item.count} unit
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-[#0054A6]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-8 text-center">
              Belum ada keluhan MSDs tercatat.
            </p>
          )}
        </div>
      </div>

      {/* Filter Toolbar & Ergonomi Assessment Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div
          className={`p-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari unit, aktivitas kerja, metode, atau keluhan..."
                className={`w-full h-9 pl-9 pr-3 rounded-xl border text-xs ${inputSurface}`}
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as WorkEnvErgonomicsMethod | 'ALL')}
              aria-label="Filter Metode Ergonomi"
              className={`h-9 px-3 rounded-xl border text-xs font-medium ${inputSurface}`}
            >
              <option value="ALL">Semua Metode</option>
              {WORK_ENV_ERGONOMICS_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as WorkEnvErgonomicsRisk | 'ALL')}
              aria-label="Filter Tingkat Risiko Ergonomi"
              className={`h-9 px-3 rounded-xl border text-xs font-medium ${inputSurface}`}
            >
              <option value="ALL">Semua Tingkat Risiko</option>
              {WORK_ENV_ERGONOMICS_RISK_LEVELS.map((r) => (
                <option key={r} value={r}>
                  Risiko {r}
                </option>
              ))}
            </select>

            <YearMonthFilter
              idPrefix="workenv-ergonomics"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={ym.shownCount}
              countNoun="penilaian"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPrintReport(buildWorkEnvErgonomicsReport(records, user.name))}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Rekap
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Input Penilaian Ergonomi
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 text-slate-300'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <th className="py-3 px-4">Kode &amp; Tanggal</th>
                <th className="py-3 px-4">Unit / Lokasi Kerja</th>
                <th className="py-3 px-4">Aktivitas Kerja</th>
                <th className="py-3 px-4">Metode &amp; Skor</th>
                <th className="py-3 px-4">Tingkat Risiko</th>
                <th className="py-3 px-4">Sampel</th>
                <th className="py-3 px-4">Keluhan MSDs</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {visibleRecords.map((rec) => {
                const wd = rec.workEnvData;
                const recMethod = wd?.ergonomicsMethod ?? 'REBA';
                const recScore = wd?.ergonomicsScore ?? rec.secondaryValue ?? 0;
                const recRisk =
                  wd?.ergonomicsRiskLevel ?? evaluateErgonomicsRisk(recMethod, recScore).riskLevel;
                const workers = wd?.evaluatedWorkers ?? rec.numericValue ?? 0;
                const msds = wd?.msdComplaints ?? [];
                return (
                  <tr
                    key={rec.id}
                    className={
                      isDark ? 'hover:bg-slate-800/45 transition-colors' : 'hover:bg-slate-50/80 transition-colors'
                    }
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                        {rec.code}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {wd?.actualDate || rec.date}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[170px]">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {rec.location}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        PIC: {rec.pic}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[200px] max-w-[260px]">
                      <div className="font-medium text-slate-800 dark:text-slate-200 leading-snug">
                        {wd?.workActivity || rec.title}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {recMethod}
                      </span>
                      <span className="block font-mono text-[11px] text-teal-700 dark:text-teal-300 tabular-nums">
                        Skor: {recScore}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${riskBadgeClass(
                          recRisk,
                          isDark
                        )}`}
                      >
                        {recRisk}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {workers} Staf
                    </td>
                    <td className="py-3 px-4 min-w-[160px] max-w-[220px] text-[11px] text-slate-600 dark:text-slate-300">
                      {msds.length > 0 ? msds.join(', ') : '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                          rec.status,
                          isDark
                        )}`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRecord(rec);
                            setVerifyStatus(rec.status);
                            setVerifyNote(rec.verificationNote || '');
                          }}
                          className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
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
                            onOpenPrintReport(buildSingleWorkEnvErgonomicsReport(rec, user.name))
                          }
                          title="Export Lembar Evaluasi Ergonomi"
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border cursor-pointer ${
                            isDark
                              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                        {onDeleteRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(rec);
                            }}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {visibleRecords.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada data penilaian ergonomi yang sesuai filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Input Penilaian Ergonomi Baru */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div
            className={`w-full max-w-2xl rounded-2xl border overflow-hidden my-auto ${cardSurface}`}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#0054A6] to-teal-600 text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base">
                  Input Pengukuran &amp; Evaluasi Ergonomi Kerja
                </h3>
                <p className="text-xs text-sky-100/90 mt-0.5">
                  Penilaian postur kerja (REBA, RULA, ROSA, NIOSH Lifting, atau Checklist Ergonomi RS)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/50 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Unit / Lokasi Kerja *
                  </label>
                  <select
                    value={unitLocation}
                    onChange={(e) => setUnitLocation(e.target.value)}
                    className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                  >
                    {WORK_ENV_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Tanggal Evaluasi *
                  </label>
                  <input
                    type="date"
                    value={assessmentDate}
                    onChange={(e) => setAssessmentDate(e.target.value)}
                    required
                    className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Aktivitas / Posisi Kerja yang Dinilai *
                </label>
                <input
                  type="text"
                  value={workActivity}
                  onChange={(e) => setWorkActivity(e.target.value)}
                  placeholder="Contoh: Transfer Pasien Tirah Baring / Input Rekam Medis Komputer / Angkat Set CSSD"
                  required
                  className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Metode Penilaian *
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as WorkEnvErgonomicsMethod)}
                    className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                  >
                    {WORK_ENV_ERGONOMICS_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Skor Ergonomi *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    required
                    className={`w-full h-9 px-3 rounded-xl border text-xs font-mono ${inputSurface}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Jumlah Staf / Sampel *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={evaluatedWorkers}
                    onChange={(e) => setEvaluatedWorkers(e.target.value)}
                    required
                    className={`w-full h-9 px-3 rounded-xl border text-xs font-mono ${inputSurface}`}
                  />
                </div>
              </div>

              {/* Live Risk Classification Preview */}
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
                  isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-white">
                    {scoreHintForMethod(method)}
                  </span>
                  <div className="mt-0.5">{liveEval.actionLabel}</div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${riskBadgeClass(
                    liveEval.riskLevel,
                    isDark
                  )}`}
                >
                  Risiko {liveEval.riskLevel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Tim Evaluator / Pelaksana
                  </label>
                  <input
                    type="text"
                    value={executorLab}
                    onChange={(e) => setExecutorLab(e.target.value)}
                    className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nomor Dokumen / Form (Opsional)
                  </label>
                  <input
                    type="text"
                    value={reportNumber}
                    onChange={(e) => setReportNumber(e.target.value)}
                    placeholder="Contoh: MHKN/HSE/ERG/2026-05"
                    className={`w-full h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                  />
                </div>
              </div>

              {/* Parameter Ergonomi */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Parameter Ergonomi yang Diukur
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_ENV_PARAMETERS_BY_FACTOR.Ergonomi.map((param) => {
                    const active = selectedParams.includes(param);
                    return (
                      <button
                        key={param}
                        type="button"
                        onClick={() => toggleParam(param)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600'
                            : isDark
                              ? 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400'
                        }`}
                      >
                        {param}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Keluhan MSDs (Nordic Body Map) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Keluhan Muskuloskeletal / Nordic Body Map
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_ENV_MSD_AREAS.map((area) => {
                    const active = selectedMsd.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => toggleMsd(area)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : isDark
                              ? 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0054A6]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Temuan Postur / Stasiun Kerja
                  </label>
                  <textarea
                    rows={3}
                    value={postureFindings}
                    onChange={(e) => setPostureFindings(e.target.value)}
                    placeholder="Catat sudut postur, beban angkat, atau tata letak stasiun kerja..."
                    className={`w-full p-2.5 rounded-xl border text-xs resize-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Rekomendasi Perbaikan Ergonomi
                  </label>
                  <textarea
                    rows={3}
                    value={controlRecommendations}
                    onChange={(e) => setControlRecommendations(e.target.value)}
                    placeholder="Mis. monitor riser, slide sheet transfer pasien, troli hidrolik, micro-break..."
                    className={`w-full p-2.5 rounded-xl border text-xs resize-none ${inputSurface}`}
                  />
                </div>
              </div>

              {/* Attachment Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Lampiran Foto / Form Penilaian (PDF / Gambar, maks. 5 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      isDark
                        ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih Dokumen</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  {attachment && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span className="truncate max-w-[240px]">{attachment.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setAttachment(undefined)}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Evaluasi Ergonomi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detail & Verifikasi Evaluasi Ergonomi */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div
            className={`w-full max-w-2xl rounded-2xl border overflow-hidden my-auto ${cardSurface}`}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#003B73] to-teal-700 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="font-mono text-[11px] text-sky-200">{inspectRecord.code}</span>
                <h3 className="font-display font-bold text-base truncate">
                  {inspectRecord.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {(() => {
                const wd = inspectRecord.workEnvData;
                const recMethod = wd?.ergonomicsMethod ?? 'REBA';
                const recScore = wd?.ergonomicsScore ?? inspectRecord.secondaryValue ?? 0;
                const evalInfo = evaluateErgonomicsRisk(recMethod, recScore);
                const recRisk = wd?.ergonomicsRiskLevel ?? evalInfo.riskLevel;
                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={`p-3 rounded-xl border ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/70'}`}>
                        <div className="text-[11px] text-slate-500">Unit / Lokasi Kerja</div>
                        <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                          {inspectRecord.location}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Tanggal: {wd?.actualDate || inspectRecord.date} · Sampel:{' '}
                          {wd?.evaluatedWorkers ?? inspectRecord.numericValue ?? 0} Staf
                        </div>
                      </div>
                      <div className={`p-3 rounded-xl border ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/70'}`}>
                        <div className="text-[11px] text-slate-500">Metode &amp; Klasifikasi Risiko</div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {recMethod} (Skor {recScore})
                          </span>
                          <span className={`px-2 py-0.5 rounded-md font-bold ${riskBadgeClass(recRisk, isDark)}`}>
                            Risiko {recRisk}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">{evalInfo.actionLabel}</div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Aktivitas Kerja:
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          {wd?.workActivity || inspectRecord.title}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Keluhan MSDs (Nordic Body Map):
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          {(wd?.msdComplaints ?? []).join(', ') || '-'}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Temuan Postur / Stasiun Kerja:
                        </span>
                        <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                          {wd?.postureFindings || inspectRecord.notes || '-'}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Rekomendasi Pengendalian Ergonomi:
                        </span>
                        <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                          {wd?.controlRecommendations || wd?.recommendation || '-'}
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handleVerifySubmit}
                      className={`pt-4 border-t space-y-3 ${
                        isDark ? 'border-slate-800' : 'border-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-800 dark:text-white">
                        Perbarui Status &amp; Verifikasi Tindak Lanjut
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={verifyStatus}
                          onChange={(e) => setVerifyStatus(e.target.value as RecordStatus)}
                          className={`h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                        >
                          <option value="Sesuai">Sesuai</option>
                          <option value="Selesai">Selesai</option>
                          <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                          <option value="Dalam Proses">Dalam Proses</option>
                        </select>
                        <input
                          type="text"
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder="Catatan verifikasi / progres perbaikan..."
                          className={`h-9 px-3 rounded-xl border text-xs ${inputSurface}`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPrintReport(
                              buildSingleWorkEnvErgonomicsReport(inspectRecord, user.name)
                            )
                          }
                          className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            isDark
                              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          Export Lembar Evaluasi
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectRecord(null)}
                            className={`h-9 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            Tutup
                          </button>
                          <button
                            type="submit"
                            disabled={verifying}
                            className="h-9 px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {verifying ? 'Menyimpan...' : 'Simpan Status'}
                          </button>
                        </div>
                      </div>
                    </form>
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
