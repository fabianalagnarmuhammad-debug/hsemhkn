import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Droplets,
  Download,
  Eye,
  FileDown,
  Gauge,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { JadwalPengujianSection } from './JadwalPengujianSection';
import { HydrantBeritaAcaraSection } from './HydrantBeritaAcaraSection';
import { DataVerificationControl } from './DataVerificationControl';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
import {
  HYDRANT_TEST_CONCLUSIONS,
  HYDRANT_TEST_LEAKAGE_OPTIONS,
  HYDRANT_TEST_SUBCATEGORY,
  HYDRANT_TEST_TITLE,
  formatHydrantFlow,
  formatHydrantPressure,
  hydrantPointLabel,
  hydrantTestRiskLevel,
  hydrantTestStatus,
  matchesHydrantTestRecord,
  resolveHydrantTestData,
  suggestHydrantTestConclusion,
  summarizeHydrantTests,
} from '../data/hydrantTestConfig';
import type {
  HseRecord,
  HydrantTestConclusion,
  HydrantTestCondition,
  HydrantTestLeakage,
  HydrantTestPayload,
  HydrantUnit,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildHydrantTestReport,
  buildSingleHydrantTestReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface HydrantTestSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface HydrantTestSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  hydrantUnits: HydrantUnit[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MONTH_OPTIONS = [
  { value: 'ALL', label: 'Semua Bulan' },
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
] as const;

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

// ===== Draf otomatis Pengujian Hydrant (localStorage) =====
// Isian formulir (titik hydrant, petugas, hasil ukur, kondisi, kesimpulan,
// catatan tindak lanjut, dan foto dokumentasi) tersimpan otomatis agar
// pengisian di lapangan dapat dilanjutkan persis seperti terakhir bila
// pengguna keluar dari web app di tengah pengisian. Draf tambah baru dan
// draf edit per hasil pengujian terpisah; draf terhapus setelah simpan.
interface HydrantTestDraftData {
  date: string;
  hydrantPoint: string;
  hydrantUnitId?: string;
  testerName: string;
  pressureBar: string;
  flowRateLpm: string;
  hoseCondition: HydrantTestCondition;
  nozzleCondition: HydrantTestCondition;
  boxCondition: HydrantTestCondition;
  leakage: HydrantTestLeakage;
  leakageNote: string;
  conclusion: HydrantTestConclusion;
  conclusionTouched: boolean;
  followUpNote: string;
  attachment?: ReportAttachment;
}

function hydrantTestDraftKey(mode: 'create' | string): string {
  return `mhkn_hse_pengujian_hydrant_draft_v1:${mode === 'create' ? 'create' : `edit:${mode}`}`;
}

function hydrantTestDraftFingerprint(data: HydrantTestDraftData): string {
  return JSON.stringify(data);
}

function slimHydrantTestDraft(data: HydrantTestDraftData): HydrantTestDraftData {
  return { ...data, attachment: undefined };
}

function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function parseOptionalNumber(value: string): number | undefined {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

function emptyDraft(userName: string): HydrantTestDraftData {
  return {
    date: new Date().toISOString().slice(0, 10),
    hydrantPoint: '',
    hydrantUnitId: undefined,
    testerName: userName,
    pressureBar: '',
    flowRateLpm: '',
    hoseCondition: 'Baik',
    nozzleCondition: 'Baik',
    boxCondition: 'Baik',
    leakage: 'Tidak Ada Kebocoran',
    leakageNote: '',
    conclusion: 'Berfungsi Baik',
    conclusionTouched: false,
    followUpNote: '',
    attachment: undefined,
  };
}

function draftFromRecord(rec: HseRecord): HydrantTestDraftData {
  const data = resolveHydrantTestData(rec);
  return {
    date: rec.date,
    hydrantPoint: data.hydrantPoint,
    hydrantUnitId: data.hydrantUnitId,
    testerName: data.testerName,
    pressureBar: data.pressureBar !== undefined ? String(data.pressureBar) : '',
    flowRateLpm: data.flowRateLpm !== undefined ? String(data.flowRateLpm) : '',
    hoseCondition: data.hoseCondition,
    nozzleCondition: data.nozzleCondition,
    boxCondition: data.boxCondition,
    leakage: data.leakage,
    leakageNote: data.leakageNote ?? '',
    conclusion: data.conclusion,
    conclusionTouched: true,
    followUpNote: data.followUpNote ?? '',
    attachment: rec.attachment,
  };
}

export const HydrantTestSection = forwardRef<HydrantTestSectionHandle, HydrantTestSectionProps>(
  function HydrantTestSection(
    {
      user,
      theme,
      records,
      hydrantUnits,
      onCreateRecord,
      onUpdateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onOpenPrintReport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const testRecords = useMemo(
      () =>
        records
          .filter(matchesHydrantTestRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [yearFilter, setYearFilter] = useState<'ALL' | number>('ALL');
    const [monthFilter, setMonthFilter] = useState<string>('ALL');
    const [conclusionFilter, setConclusionFilter] = useState<'ALL' | HydrantTestConclusion>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    const [formOpen, setFormOpen] = useState(false);
    const [editingRecord, setEditingRecord] = useState<HseRecord | null>(null);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const [form, setForm] = useState<HydrantTestDraftData>(() => emptyDraft(user.name));
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<HydrantTestDraftData> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    const draftMode = editingRecord ? editingRecord.id : 'create';
    const draftKey = hydrantTestDraftKey(draftMode);
    const draftFingerprint = hydrantTestDraftFingerprint(form);

    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
      setSavedAt: setDraftSavedAt,
    } = useFormDraftAutosave<HydrantTestDraftData>({
      key: draftKey,
      enabled: formOpen && !draftBannerVisible,
      fingerprint: draftFingerprint,
      initialFingerprint,
      buildDraft: () => form,
      slim: slimHydrantTestDraft,
      onSaved: (savedAt, photosDropped) =>
        setSavedDraft({ savedAt, photosDropped, data: form }),
    });

    const flushCurrentDraft = () => {
      if (draftFingerprint !== initialFingerprint) {
        writeFormDraft(draftKey, form, slimHydrantTestDraft);
      }
    };

    const checkDraft = (mode: 'create' | string, fp: string) => {
      const existing = readFormDraft<HydrantTestDraftData>(hydrantTestDraftKey(mode));
      if (existing && hydrantTestDraftFingerprint(existing.data) !== fp) {
        setSavedDraft(existing);
        setDraftBannerVisible(true);
      } else {
        if (existing) clearFormDraft(hydrantTestDraftKey(mode));
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
    };

    const resumeDraft = () => {
      if (!savedDraft) return;
      setForm(savedDraft.data);
      setInitialFingerprint(hydrantTestDraftFingerprint(savedDraft.data));
      resetDraftTouched();
      setDraftSavedAt(savedDraft.savedAt);
      setDraftBannerVisible(false);
      setFormError('');
    };

    const discardDraft = () => {
      clearFormDraft(draftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setDraftDiscardOpen(false);
    };

    const openForm = (record: HseRecord | null) => {
      if (formOpen) flushCurrentDraft();
      const nextData = record ? draftFromRecord(record) : emptyDraft(user.name);
      setEditingRecord(record);
      setForm(nextData);
      setFormError('');
      const fp = hydrantTestDraftFingerprint(nextData);
      setInitialFingerprint(fp);
      resetDraftTouched();
      checkDraft(record ? record.id : 'create', fp);
      setFormOpen(true);
    };

    const openCreateModal = () => openForm(null);
    const openEditModal = (rec: HseRecord) => openForm(rec);

    const handleCloseForm = () => {
      flushCurrentDraft();
      setFormOpen(false);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildHydrantTestReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const updateForm = (patch: Partial<HydrantTestDraftData>) => {
      setForm((prev) => {
        const next = { ...prev, ...patch };
        // Kesimpulan mengikuti usulan otomatis selama belum diubah manual.
        if (!next.conclusionTouched && !('conclusion' in patch)) {
          next.conclusion = suggestHydrantTestConclusion(next);
        }
        return next;
      });
    };

    const handlePointChange = (unitId: string) => {
      if (unitId === '__legacy__') return;
      const matched = hydrantUnits.find((u) => u.id === unitId);
      updateForm({
        hydrantPoint: matched ? hydrantPointLabel(matched) : '',
        hydrantUnitId: matched?.id,
      });
    };

    const handleFileSelect = (file: File | null) => {
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran file foto/dokumen maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          updateForm({
            attachment: {
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              uploadedAt: new Date().toISOString(),
              dataUrl: reader.result,
            },
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const buildPayload = (): { hydrantTestData: HydrantTestPayload; record: Record<string, unknown> } => {
      const hydrantPoint = form.hydrantPoint.trim();
      const testerName = form.testerName.trim() || user.name;
      const hydrantTestData: HydrantTestPayload = {
        hydrantPoint,
        hydrantUnitId: form.hydrantUnitId,
        testerName,
        pressureBar: parseOptionalNumber(form.pressureBar),
        flowRateLpm: parseOptionalNumber(form.flowRateLpm),
        hoseCondition: form.hoseCondition,
        nozzleCondition: form.nozzleCondition,
        boxCondition: form.boxCondition,
        leakage: form.leakage,
        leakageNote: form.leakageNote.trim() || undefined,
        conclusion: form.conclusion,
        followUpNote: form.followUpNote.trim() || undefined,
      };
      const record: Record<string, unknown> = {
        title: `Pengujian Hydrant — ${hydrantPoint}`,
        reportTitle: `${HYDRANT_TEST_TITLE} — ${hydrantPoint}`,
        location: hydrantPoint,
        date: form.date,
        status: hydrantTestStatus(hydrantTestData.conclusion),
        riskLevel: hydrantTestRiskLevel(hydrantTestData),
        pic: testerName,
        numericValue: hydrantTestData.pressureBar,
        numericTarget: undefined,
        numericUnit: hydrantTestData.pressureBar !== undefined ? 'bar' : undefined,
        secondaryValue: hydrantTestData.flowRateLpm,
        secondaryLabel: hydrantTestData.flowRateLpm !== undefined ? 'Debit (L/menit)' : undefined,
        hydrantTestData,
        notes:
          form.followUpNote.trim() ||
          (hydrantTestData.conclusion === 'Berfungsi Baik'
            ? `Hydrant ${hydrantPoint} berfungsi baik pada pengujian berkala (tekanan ${formatHydrantPressure(hydrantTestData.pressureBar)}, debit ${formatHydrantFlow(hydrantTestData.flowRateLpm)}).`
            : `Hydrant ${hydrantPoint} perlu perbaikan berdasarkan hasil pengujian berkala.`),
        attachment: form.attachment,
      };
      return { hydrantTestData, record };
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!form.hydrantPoint.trim()) {
        setFormError('Titik/lokasi hydrant wajib diisi.');
        return;
      }
      if (!form.date) {
        setFormError('Tanggal pengujian wajib diisi.');
        return;
      }
      const { record } = buildPayload();
      setSubmitting(true);
      setFormError('');
      try {
        if (editingRecord) {
          await onUpdateRecord(editingRecord.id, record);
        } else {
          await onCreateRecord({
            moduleId: 'k3_proteksi_kebakaran',
            subCategory: HYDRANT_TEST_SUBCATEGORY,
            ...record,
          });
        }
        clearFormDraft(draftKey);
        setSavedDraft(null);
        setDraftBannerVisible(false);
        setInitialFingerprint(draftFingerprint);
        resetDraftTouched();
        setFormOpen(false);
        setEditingRecord(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan hasil pengujian hydrant.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(inspectRecord.id, status, verifyNote.trim());
        setInspectRecord((prev) =>
          prev
            ? {
                ...prev,
                status,
                verifiedBy: user.name,
                verifiedAt: new Date().toISOString(),
                verificationNote: verifyNote.trim() || undefined,
              }
            : null
        );
      } finally {
        setVerifying(false);
      }
    };

    const handleDelete = async () => {
      if (!deleteTarget) return;
      setDeleting(true);
      try {
        await onDeleteRecord(deleteTarget.id);
        clearFormDraft(hydrantTestDraftKey(deleteTarget.id));
        if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
        setDeleteTarget(null);
      } finally {
        setDeleting(false);
      }
    };

    const availableYears = useMemo(() => {
      const years = new Set<number>([new Date().getFullYear()]);
      for (const rec of testRecords) {
        const y = Number(rec.date.slice(0, 4));
        if (Number.isFinite(y) && y > 0) years.add(y);
      }
      return Array.from(years).sort((a, b) => b - a);
    }, [testRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return testRecords.filter((rec) => {
        const data = resolveHydrantTestData(rec);
        if (yearFilter !== 'ALL' && Number(rec.date.slice(0, 4)) !== yearFilter) return false;
        if (monthFilter !== 'ALL' && rec.date.slice(5, 7) !== monthFilter) return false;
        if (conclusionFilter !== 'ALL' && data.conclusion !== conclusionFilter) return false;
        if (!q) return true;
        const hay = [
          rec.code,
          rec.title,
          rec.location,
          rec.pic,
          rec.notes ?? '',
          data.hydrantPoint,
          data.testerName,
          data.conclusion,
          data.followUpNote ?? '',
          data.leakageNote ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }, [testRecords, yearFilter, monthFilter, conclusionFilter, searchQuery]);

    const summary = useMemo(() => summarizeHydrantTests(testRecords), [testRecords]);

    const cardSurface = isDark
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

    const conditionToggle = (
      label: string,
      value: HydrantTestCondition,
      onChange: (next: HydrantTestCondition) => void
    ) => (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs sm:text-sm font-medium">{label}</span>
        <div className={`flex shrink-0 items-center gap-1 rounded-lg p-1 ${isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'}`}>
          <button
            type="button"
            onClick={() => onChange('Baik')}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              value === 'Baik'
                ? 'bg-[#00A651] text-white'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Baik
          </button>
          <button
            type="button"
            onClick={() => onChange('Perlu Perbaikan')}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              value === 'Perlu Perbaikan'
                ? 'bg-[#003B73] text-white'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Perlu Perbaikan
          </button>
        </div>
      </div>
    );

    return (
      <div className="space-y-4">
        {/* Section Intro Banner */}
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold">{HYDRANT_TEST_TITLE}</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
              Catat hasil uji hydrant berkala per titik: tekanan air, debit/aliran, kondisi selang,
              nozzle, box hydrant, kebocoran, dan kesimpulan pengujian.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openExportReport}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isDark
                  ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                  : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Rekap</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Input Pengujian Hydrant</span>
            </button>
          </div>
        </div>

<JadwalPengujianSection
          jenis="hydrant"
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Pengujian</span>
              <Gauge className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{summary.total}</span>
              <span className={`text-xs ${subtleText}`}>Hasil uji tercatat</span>
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Berfungsi Baik</span>
              <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {summary.goodPct}%
              </span>
              <span className={`text-xs ${subtleText}`}>
                {summary.goodCount}/{summary.total} titik berfungsi baik
              </span>
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Perlu Perbaikan</span>
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                {summary.repairCount}
              </span>
              <span className={`text-xs ${subtleText}`}>
                Hasil uji · {summary.leakageCount} dengan kebocoran
              </span>
            </div>
          </div>
        </div>

        {/* Filter Bar & Table */}
        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Saringan Tahun"
                value={yearFilter === 'ALL' ? 'ALL' : String(yearFilter)}
                onChange={(e) => setYearFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none cursor-pointer ${inputSurface}`}
              >
                <option value="ALL">Semua Tahun</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <select
                aria-label="Saringan Bulan"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none cursor-pointer ${inputSurface}`}
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <div className={`flex flex-wrap items-center gap-1 rounded-lg p-1 ${isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'}`}>
                {(['ALL', ...HYDRANT_TEST_CONCLUSIONS] as Array<'ALL' | HydrantTestConclusion>).map((value) => {
                  const active = conclusionFilter === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setConclusionFilter(value)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? isDark
                            ? 'bg-[#0054A6] text-white'
                            : 'bg-white text-[#0054A6] shadow-xs font-semibold'
                          : isDark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-[#003B73]'
                      }`}
                    >
                      {value === 'ALL' ? 'Semua Kesimpulan' : value}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${subtleText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, titik hydrant, petugas..."
                className={`w-full rounded-lg border py-1.5 pl-9 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400'
                      : 'border-[#DCE7F3] bg-[#F7FAFD] text-slate-600'
                  }`}
                >
                  <th className="px-4 py-3">Kode &amp; Tanggal</th>
                  <th className="px-3 py-3">Titik Hydrant &amp; Petugas</th>
                  <th className="px-3 py-3">Hasil Uji</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium">Belum ada data Pengujian Hydrant</p>
                      <p className={`mt-1 text-xs ${subtleText}`}>
                        Klik tombol &ldquo;Input Pengujian Hydrant&rdquo; untuk mulai mencatat hasil pengujian.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const data = resolveHydrantTestData(rec);
                    const good = data.conclusion === 'Berfungsi Baik';
                    return (
                      <tr
                        key={rec.id}
                        className={`transition-colors ${isDark ? 'hover:bg-slate-900/60' : 'hover:bg-[#F7FAFD]'}`}
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums">
                            {rec.code}
                          </div>
                          <div className={`mt-0.5 tabular-nums ${subtleText}`}>{formatDateId(rec.date)}</div>
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <div className="flex items-start gap-1.5 font-medium">
                            <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${subtleText}`} />
                            <span>{data.hydrantPoint}</span>
                          </div>
                          <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${subtleText}`}>
                            <span>Penguji: {data.testerName}</span>
                            {rec.attachment && (
                              <span className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 font-medium">
                                <Paperclip className="w-3 h-3" />
                                {rec.attachment.fileName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Gauge className="h-3.5 w-3.5 text-[#0054A6] dark:text-sky-300" />
                              {formatHydrantPressure(data.pressureBar)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Droplets className="h-3.5 w-3.5 text-[#0054A6] dark:text-sky-300" />
                              {formatHydrantFlow(data.flowRateLpm)}
                            </span>
                          </div>
                          <div className="mt-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                good
                                  ? isDark
                                    ? 'bg-emerald-950 text-emerald-300'
                                    : 'bg-emerald-50 text-[#008742]'
                                  : isDark
                                    ? 'bg-sky-950 text-sky-300'
                                    : 'bg-[#EFF6FC] text-[#003B73]'
                              }`}
                            >
                              {good ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                              {data.conclusion}
                            </span>
                          </div>
                          <p className={`mt-1 text-[11px] ${subtleText}`}>
                            Selang {data.hoseCondition} · Nozzle {data.nozzleCondition} · Box {data.boxCondition} · {data.leakage}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <div
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              good
                                ? isDark
                                  ? 'text-emerald-300'
                                  : 'text-[#008742]'
                                : isDark
                                  ? 'text-sky-300'
                                  : 'text-[#003B73]'
                            }`}
                          >
                            <span className={`h-2 w-2 rounded-full ${good ? 'bg-[#00A651]' : 'bg-[#003B73] dark:bg-sky-400'}`} />
                            <span>{rec.status}</span>
                          </div>
                          {rec.verifiedBy && (
                            <div className={`mt-0.5 text-[11px] ${subtleText}`}>Verif: {rec.verifiedBy}</div>
                          )}
                          <div className="mt-1">
                            <DataVerificationControl dataKind="record" dataId={rec.id} user={user} compact />
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote ?? '');
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                  : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Lihat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                  : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                  : 'border-[#B8D4EE] bg-white text-[#003B73] hover:bg-[#EFF6FC]'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Hapus</span>
                            </button>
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

        {/* Form Modal (tambah / edit) */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}>
              <div className={`flex items-center justify-between border-b px-6 py-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                <div>
                  <h3 className="text-base font-bold">
                    {editingRecord ? `Edit Pengujian Hydrant ${editingRecord.code}` : 'Input Pengujian Hydrant'}
                  </h3>
                  <p className={`text-xs ${subtleText}`}>
                    Isi titik hydrant, hasil ukur tekanan dan debit, kondisi komponen, lalu kesimpulan pengujian.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  aria-label="Tutup form"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                  {formError && (
                    <div className="rounded-lg border border-[#B8D4EE] bg-[#EFF6FC] dark:bg-sky-950/50 dark:border-sky-800 px-4 py-2.5 text-xs font-medium text-[#003B73] dark:text-sky-200">
                      {formError}
                    </div>
                  )}

                  {draftBannerVisible && savedDraft && (
                    <DraftResumeBanner
                      title={editingRecord ? 'Draf Edit Pengujian Hydrant Belum Selesai' : 'Draf Pengujian Hydrant Belum Selesai'}
                      savedAt={savedDraft.savedAt}
                      photosDropped={savedDraft.photosDropped}
                      detail={
                        savedDraft.data.hydrantPoint.trim()
                          ? `Titik: ${savedDraft.data.hydrantPoint.trim()}.`
                          : undefined
                      }
                      onResume={resumeDraft}
                      onDiscard={() => setDraftDiscardOpen(true)}
                    />
                  )}
                  <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Tahun &amp; Tanggal Pengujian</label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Tahun Pengujian"
                          value={Number((form.date || '').slice(0, 4)) || new Date().getFullYear()}
                          onChange={(e) => updateForm({ date: replaceIsoDateYear(form.date, Number(e.target.value)) })}
                          className={`w-28 shrink-0 rounded-lg border px-2.5 py-2 text-sm font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                        >
                          {getDynamicChecklistYears([Number((form.date || '').slice(0, 4)) || 2026]).map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={form.date}
                          onChange={(e) => updateForm({ date: e.target.value })}
                          required
                          className={`flex-1 min-w-0 rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Petugas Penguji</label>
                      <input
                        type="text"
                        value={form.testerName}
                        onChange={(e) => updateForm({ testerName: e.target.value })}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold">Titik / Lokasi Hydrant (dari Data Inventaris)</label>
                      <select
                        value={
                          form.hydrantUnitId ??
                          (form.hydrantPoint.trim() ? '__legacy__' : '')
                        }
                        onChange={(e) => handlePointChange(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      >
                        <option value="">Pilih unit hydrant dari inventaris...</option>
                        {form.hydrantPoint.trim() && !form.hydrantUnitId && (
                          <option value="__legacy__">
                            {form.hydrantPoint} (isian lama)
                          </option>
                        )}
                        {hydrantUnits.map((unit) => (
                          <option key={unit.id} value={unit.id}>
                            {hydrantPointLabel(unit)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Tekanan Air (bar)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        value={form.pressureBar}
                        onChange={(e) => updateForm({ pressureBar: e.target.value })}
                        placeholder="Contoh: 4.5"
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Debit / Aliran (L/menit)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="1"
                        min="0"
                        value={form.flowRateLpm}
                        onChange={(e) => updateForm({ flowRateLpm: e.target.value })}
                        placeholder="Contoh: 250"
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2.5 text-sm font-semibold">Kondisi Komponen Hydrant</h4>
                    <div
                      className={`space-y-3 rounded-xl border px-4 py-3.5 ${
                        isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                      }`}
                    >
                      {conditionToggle('Kondisi Selang', form.hoseCondition, (next) =>
                        updateForm({ hoseCondition: next })
                      )}
                      {conditionToggle('Kondisi Nozzle', form.nozzleCondition, (next) =>
                        updateForm({ nozzleCondition: next })
                      )}
                      {conditionToggle('Kondisi Box Hydrant', form.boxCondition, (next) =>
                        updateForm({ boxCondition: next })
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs sm:text-sm font-medium">Kebocoran</span>
                        <div className={`flex shrink-0 items-center gap-1 rounded-lg p-1 ${isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'}`}>
                          {HYDRANT_TEST_LEAKAGE_OPTIONS.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => updateForm({ leakage: option })}
                              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                form.leakage === option
                                  ? option === 'Ada Kebocoran'
                                    ? 'bg-[#003B73] text-white'
                                    : 'bg-[#00A651] text-white'
                                  : isDark
                                    ? 'text-slate-400 hover:text-slate-200'
                                    : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                      {form.leakage === 'Ada Kebocoran' && (
                        <input
                          type="text"
                          value={form.leakageNote}
                          onChange={(e) => updateForm({ leakageNote: e.target.value })}
                          placeholder="Jelaskan letak dan rincian kebocoran..."
                          className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputSurface}`}
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Kesimpulan Pengujian</label>
                    <div className="flex flex-wrap items-center gap-2">
                      {HYDRANT_TEST_CONCLUSIONS.map((option) => {
                        const active = form.conclusion === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => updateForm({ conclusion: option, conclusionTouched: true })}
                            className={`min-h-[36px] px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? option === 'Berfungsi Baik'
                                  ? 'bg-[#00A651] text-white border-[#00A651]'
                                  : 'bg-[#003B73] text-white border-[#003B73]'
                                : isDark
                                  ? 'bg-slate-900 text-slate-300 border-slate-700 hover:border-[#00A651]/60'
                                  : 'bg-white text-slate-700 border-[#CBDCEB] hover:border-[#00A651]/60'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    <p className={`mt-1.5 text-[11px] ${subtleText}`}>
                      Kesimpulan terisi otomatis dari kondisi komponen dan kebocoran; dapat diubah manual bila
                      hasil ukur menunjukkan hal lain.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        Catatan Tindak Lanjut (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={form.followUpNote}
                        onChange={(e) => updateForm({ followUpNote: e.target.value })}
                        placeholder="Rencana perbaikan, PIC, dan target waktu..."
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        Foto Dokumentasi (Opsional, maks. 4 MB)
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                            isDark
                              ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                              : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>{form.attachment ? 'Ganti Foto' : 'Unggah Foto Dokumentasi'}</span>
                        </button>
                        {form.attachment && (
                          <button
                            type="button"
                            onClick={() => updateForm({ attachment: undefined })}
                            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {form.attachment?.dataUrl?.startsWith('data:image') ? (
                        <img
                          src={form.attachment.dataUrl}
                          alt="Foto dokumentasi pengujian hydrant"
                          className="mt-2 h-24 w-auto rounded-lg border border-[#DCE7F3] dark:border-slate-700 object-cover"
                        />
                      ) : form.attachment ? (
                        <p className="mt-1.5 text-[11px] font-medium text-[#00A651] dark:text-emerald-400 truncate">
                          Terlampir: {form.attachment.fileName}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-t px-6 py-4 ${
                    isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-[#F7FAFD]'
                  }`}
                >
                  <div className={`text-xs ${subtleText}`}>
                    Status:{' '}
                    <strong className={form.conclusion === 'Berfungsi Baik' ? 'text-[#00A651]' : 'text-[#003B73] dark:text-sky-300'}>
                      {hydrantTestStatus(form.conclusion)}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCloseForm}
                      className={`rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      {submitting
                        ? 'Menyimpan...'
                        : editingRecord
                          ? 'Simpan Perubahan'
                          : 'Simpan Pengujian Hydrant'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={draftDiscardOpen}
          itemName={editingRecord ? 'Draf edit pengujian hydrant yang belum selesai' : 'Draf pengujian hydrant yang belum selesai'}
          itemDetail={
            savedDraft?.data.hydrantPoint.trim()
              ? `Titik: ${savedDraft.data.hydrantPoint.trim()}`
              : undefined
          }
          onCancel={() => setDraftDiscardOpen(false)}
          onConfirm={discardDraft}
        />

        <ConfirmDeleteModal
          open={deleteTarget !== null}
          itemName={
            deleteTarget
              ? `Hasil pengujian hydrant ${deleteTarget.code} — ${resolveHydrantTestData(deleteTarget).hydrantPoint}`
              : ''
          }
          itemDetail={
            deleteTarget
              ? `Tanggal ${formatDateId(deleteTarget.date)} · Penguji: ${resolveHydrantTestData(deleteTarget).testerName}. Data hasil pengujian ini akan terhapus permanen.`
              : undefined
          }
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            void handleDelete();
          }}
        />

        {/* Detail & Verification Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}>
              <div className={`flex items-start justify-between border-b px-6 py-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                <div>
                  <div className={`flex flex-wrap items-center gap-2 text-xs ${subtleText}`}>
                    <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-300">
                      {inspectRecord.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateId(inspectRecord.date)}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold">{resolveHydrantTestData(inspectRecord).hydrantPoint}</h3>
                  <p className={`text-xs ${subtleText}`}>
                    Pengujian Hydrant · Petugas Penguji: {resolveHydrantTestData(inspectRecord).testerName} ·
                    Status: <strong>{inspectRecord.status}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  aria-label="Tutup detail"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {(() => {
                  const data = resolveHydrantTestData(inspectRecord);
                  const good = data.conclusion === 'Berfungsi Baik';
                  const rows: Array<[string, string]> = [
                    ['Tekanan Air', formatHydrantPressure(data.pressureBar)],
                    ['Debit / Aliran Air', formatHydrantFlow(data.flowRateLpm)],
                    ['Kondisi Selang', data.hoseCondition],
                    ['Kondisi Nozzle', data.nozzleCondition],
                    ['Kondisi Box Hydrant', data.boxCondition],
                    ['Kebocoran', data.leakageNote?.trim() ? `${data.leakage} — ${data.leakageNote.trim()}` : data.leakage],
                  ];
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold">
                          Kesimpulan:{' '}
                          <span className={good ? 'text-[#00A651] dark:text-emerald-400' : 'text-[#003B73] dark:text-sky-300'}>
                            {data.conclusion}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(null);
                              openEditModal(inspectRecord);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                                : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                            }`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit Hasil</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(buildSingleHydrantTestReport(inspectRecord, user.name))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                                : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                            }`}
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            <span>Export Lembar Pengujian</span>
                          </button>
                        </div>
                      </div>

                      <div className={`divide-y rounded-xl border ${isDark ? 'divide-slate-800 border-slate-800' : 'divide-[#DCE7F3] border-[#DCE7F3]'}`}>
                        {rows.map(([label, value], idx) => (
                          <div key={label} className="flex items-start justify-between gap-4 px-4 py-3">
                            <div className="flex items-start gap-2.5">
                              <span className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}>{idx + 1}.</span>
                              <span className="text-xs sm:text-sm font-medium">{label}</span>
                            </div>
                            <span className="text-xs sm:text-sm font-semibold text-right">{value}</span>
                          </div>
                        ))}
                      </div>

                      {(data.followUpNote?.trim() || inspectRecord.notes?.trim()) && (
                        <div>
                          <div className={`text-[11px] font-semibold uppercase tracking-wide ${subtleText}`}>
                            Catatan Tindak Lanjut
                          </div>
                          <p className="mt-1 text-xs sm:text-sm leading-relaxed">
                            {data.followUpNote?.trim() || inspectRecord.notes}
                          </p>
                        </div>
                      )}
                    </>
                  );
                })()}

                {inspectRecord.attachment?.dataUrl?.startsWith('data:image') && (
                  <div>
                    <div className={`mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${subtleText}`}>
                      <Camera className="h-3.5 w-3.5" />
                      Foto Dokumentasi
                    </div>
                    <img
                      src={inspectRecord.attachment.dataUrl}
                      alt="Foto dokumentasi pengujian hydrant"
                      className="max-h-64 w-auto rounded-lg border border-[#DCE7F3] dark:border-slate-700 object-contain"
                    />
                  </div>
                )}

                {inspectRecord.attachment?.dataUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 bg-[#EFF6FC] dark:bg-sky-950/30 px-4 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
                      <span className="text-xs font-semibold truncate">{inspectRecord.attachment.fileName}</span>
                    </div>
                    <a
                      href={inspectRecord.attachment.dataUrl}
                      download={inspectRecord.attachment.fileName}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-300 hover:underline shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </a>
                  </div>
                )}

                <div className={`border-t pt-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                  <DataVerificationControl dataKind="record" dataId={inspectRecord.id} user={user} />
                </div>

                {canVerify && (
                  <div className={`space-y-2.5 border-t pt-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                    <div className="text-xs font-semibold uppercase tracking-wide">Verifikasi Status</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="rounded-lg bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        Tandai Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="rounded-lg bg-[#0054A6] hover:bg-[#003B73] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        Tandai Selesai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="rounded-lg border border-[#0054A6] text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40 px-3.5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                      >
                        Perlu Tindak Lanjut
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Berita Acara Uji Fungsi Hydrant Indoor/Gedung */}
        <HydrantBeritaAcaraSection
          user={user}
          theme={theme}
          records={records}
          hydrantUnits={hydrantUnits}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      </div>
    );
  }
);
