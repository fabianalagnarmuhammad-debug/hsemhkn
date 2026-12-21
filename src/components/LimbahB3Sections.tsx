import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Biohazard,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  Image as ImageIcon,
  MapPin,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Thermometer,
  Trash2,
  Truck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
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
  LIMBAH_B3_ACTIVITY_STAGES,
  LIMBAH_B3_CHECKLIST_GROUPS,
  LIMBAH_B3_CHECKLIST_TEMPLATE,
  LIMBAH_B3_SHIFTS,
  LIMBAH_B3_SOURCE_UNITS,
  LIMBAH_B3_STORAGE_CONDITIONS,
  LIMBAH_B3_TRANSPORTERS,
  LIMBAH_B3_WASTE_CATEGORIES,
  computeLimbahB3ChecklistCompliance,
  computeLimbahB3Summary,
  createDefaultLimbahB3Checklist,
  evaluateLimbahB3StorageLimit,
  getRecommendedMaxStorageDays,
  getWasteCodeForCategory,
  isLimbahB3ChecklistRecord,
  isLimbahB3MonitoringRecord,
  resolveLimbahB3Data,
  type StorageLimitState,
} from '../data/limbahB3Config';
import type {
  ChecklistItem,
  HseRecord,
  LimbahB3ActivityStage,
  LimbahB3StorageCondition,
  LimbahB3WasteCategory,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildLimbahB3ChecklistReport,
  buildLimbahB3MonitoringReport,
  buildSingleLimbahB3ChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function formatDateId(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getRecordStatusBadge(status: RecordStatus, isDark: boolean): string {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Perlu Tindak Lanjut':
    case 'Terlambat':
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Menunggu Verifikasi':
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return isDark
        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
        : 'bg-sky-50 text-[#0054A6] border-sky-200';
  }
}

function getStorageLimitBadge(state: StorageLimitState, isDark: boolean): string {
  switch (state) {
    case 'Sudah Diangkut':
      return isDark
        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
        : 'bg-sky-50 text-[#0054A6] border-sky-200';
    case 'Aman':
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Mendekati Batas':
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Melewati Batas':
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export interface LimbahB3MonitoringHandle {
  openCreateModal: () => void;
  openRecordById: (recordId: string) => void;
  openExportReport: () => void;
}

export interface LimbahB3ChecklistHandle {
  openCreateModal: (prefillArea?: string) => void;
  openRecordById: (recordId: string) => void;
  openExportReport: () => void;
}

interface LimbahB3MonitoringSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onStartChecklistForArea: (area: string) => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    note: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const LimbahB3MonitoringSection = forwardRef<
  LimbahB3MonitoringHandle,
  LimbahB3MonitoringSectionProps
>(function LimbahB3MonitoringSection(
  {
    user,
    theme,
    records,
    onStartChecklistForArea,
    onCreateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const monitoringRecords = useMemo(
    () =>
      records
        .filter(isLimbahB3MonitoringRecord)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        ),
    [records]
  );

  const summary = useMemo(
    () => computeLimbahB3Summary(records, todayIso),
    [records, todayIso]
  );

  const [subView, setSubView] = useState<'ALL' | 'TPS' | 'TRANSPORT'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [limitFilter, setLimitFilter] = useState<'ALL' | StorageLimitState>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Hapus data tersimpan (pop-up konfirmasi)
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      clearFormDraft(
        `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
      );
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Create Monitoring Form state
  const [date, setDate] = useState(todayIso);
  const [sourceUnit, setSourceUnit] = useState(LIMBAH_B3_SOURCE_UNITS[0]);
  const [location, setLocation] = useState('TPS Limbah B3 Area Belakang');
  const [wasteCategory, setWasteCategory] =
    useState<LimbahB3WasteCategory>('Infeksius (A337-1)');
  const [generationKg, setGenerationKg] = useState('25.0');
  const [storageCondition, setStorageCondition] =
    useState<LimbahB3StorageCondition>('Cold Storage (≤ 0°C / 2–8°C)');
  const [storageDate, setStorageDate] = useState(todayIso);
  const [maxStorageDays, setMaxStorageDays] = useState('90');
  const [tpsTempC, setTpsTempC] = useState('3.2');
  const [activityStage, setActivityStage] =
    useState<LimbahB3ActivityStage>('Tersimpan di TPS B3');
  const [transportedKg, setTransportedKg] = useState('0');
  const [transportDate, setTransportDate] = useState(todayIso);
  const [transporterName, setTransporterName] = useState(
    LIMBAH_B3_TRANSPORTERS[0].name
  );
  const [transporterPermitNo, setTransporterPermitNo] = useState(
    LIMBAH_B3_TRANSPORTERS[0].permitNo
  );
  const [manifestNumber, setManifestNumber] = useState('');
  const [pic, setPic] = useState(user.name);
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Verification panel state
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const openCreateModal = () => {
    setDate(todayIso);
    setSourceUnit(LIMBAH_B3_SOURCE_UNITS[0]);
    setLocation('TPS Limbah B3 Area Belakang');
    setWasteCategory('Infeksius (A337-1)');
    setGenerationKg('25.0');
    setStorageCondition('Cold Storage (≤ 0°C / 2–8°C)');
    setStorageDate(todayIso);
    setMaxStorageDays('90');
    setTpsTempC('3.2');
    setActivityStage('Tersimpan di TPS B3');
    setTransportedKg('0');
    setTransportDate(todayIso);
    setTransporterName(LIMBAH_B3_TRANSPORTERS[0].name);
    setTransporterPermitNo(LIMBAH_B3_TRANSPORTERS[0].permitNo);
    setManifestNumber('');
    setPic(user.name);
    setNotes('');
    setAttachment(null);
    setAttachmentError('');
    setFormError('');
    setFormOpen(true);
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monitoringRecords.filter((rec) => {
      const d = resolveLimbahB3Data(rec);
      const limit = evaluateLimbahB3StorageLimit(rec, todayIso);
      if (
        subView === 'TPS' &&
        d.activityStage === 'Sudah Diangkut Pihak Ketiga'
      ) {
        return false;
      }
      if (
        subView === 'TRANSPORT' &&
        d.activityStage !== 'Sudah Diangkut Pihak Ketiga'
      ) {
        return false;
      }
      if (categoryFilter !== 'ALL' && d.wasteCategory !== categoryFilter) {
        return false;
      }
      if (limitFilter !== 'ALL' && limit.state !== limitFilter) return false;
      if (!q) return true;
      const hay = [
        rec.code,
        rec.title,
        rec.location,
        d.sourceUnit ?? '',
        d.wasteCategory ?? '',
        d.wasteCode ?? '',
        d.transporterName ?? '',
        d.manifestNumber ?? '',
        rec.pic,
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [
    monitoringRecords,
    subView,
    categoryFilter,
    limitFilter,
    searchQuery,
    todayIso,
  ]);

  // Saringan Tahun+Bulan untuk tabel pemantauan (TPS & pengangkutan);
  // ekspor rekap tetap memakai filteredRecords seperti semula.
  const ym = useYearMonthFilter(filteredRecords, (rec) => rec.date || rec.createdAt);

  const activeTpsBatches = useMemo(() => {
    return monitoringRecords
      .filter(
        (r) =>
          resolveLimbahB3Data(r).activityStage !== 'Sudah Diangkut Pihak Ketiga'
      )
      .map((r) => ({
        record: r,
        data: resolveLimbahB3Data(r),
        limit: evaluateLimbahB3StorageLimit(r, todayIso),
      }))
      .sort((a, b) => a.limit.remainingDays - b.limit.remainingDays);
  }, [monitoringRecords, todayIso]);

  useImperativeHandle(
    ref,
    () => ({
      openCreateModal,
      openRecordById: (recordId: string) => {
        const found = monitoringRecords.find((r) => r.id === recordId);
        if (found) {
          setInspectRecord(found);
          setVerifyNote(found.verificationNote ?? '');
        }
      },
      openExportReport: () => {
        onOpenPrintReport(
          buildLimbahB3MonitoringReport(filteredRecords, user.name, todayIso)
        );
      },
    }),
    [monitoringRecords, filteredRecords, onOpenPrintReport, user.name, todayIso]
  );

  const handleCategoryChange = (cat: LimbahB3WasteCategory) => {
    setWasteCategory(cat);
    const recDays = getRecommendedMaxStorageDays(cat, storageCondition);
    setMaxStorageDays(String(recDays));
  };

  const handleStorageConditionChange = (cond: LimbahB3StorageCondition) => {
    setStorageCondition(cond);
    const recDays = getRecommendedMaxStorageDays(wasteCategory, cond);
    setMaxStorageDays(String(recDays));
    if (cond.startsWith('Cold Storage')) {
      setTpsTempC('3.2');
    } else {
      setTpsTempC('22.0');
    }
  };

  const handleStageChange = (stage: LimbahB3ActivityStage) => {
    setActivityStage(stage);
    if (stage === 'Sudah Diangkut Pihak Ketiga') {
      setTransportedKg(generationKg);
    } else {
      setTransportedKg('0');
    }
  };

  const handleTransporterSelect = (name: string) => {
    setTransporterName(name);
    const match = LIMBAH_B3_TRANSPORTERS.find((t) => t.name === name);
    if (match) setTransporterPermitNo(match.permitNo);
  };

  const handleAttachmentUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setAttachmentError('');
    if (!file) return;
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ];
    if (!allowed.includes(file.type)) {
      setAttachmentError('Format file harus PDF, JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError('Ukuran file maksimal 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitMonitoring = async (e: FormEvent) => {
    e.preventDefault();
    const genVal = Math.max(0, Number(generationKg) || 0);
    if (genVal <= 0) {
      setFormError('Volume timbulan Limbah B3 (Kg) harus lebih dari 0.');
      return;
    }
    const maxDaysVal = Math.max(1, Math.round(Number(maxStorageDays) || 2));
    const tempVal =
      tpsTempC.trim() !== '' && Number.isFinite(Number(tpsTempC))
        ? Number(tpsTempC)
        : undefined;
    const isTransported = activityStage === 'Sudah Diangkut Pihak Ketiga';
    const transVal = isTransported
      ? Math.max(0, Number(transportedKg) || genVal)
      : 0;
    const storedVal = isTransported ? 0 : genVal;

    const previewEval = evaluateLimbahB3StorageLimit(
      {
        id: 'tmp',
        code: 'TMP',
        moduleId: 'ling_limbah_b3',
        branch: 'LINGKUNGAN',
        subCategory: 'lb3_pemantauan',
        title: '',
        location,
        date,
        status: 'Sesuai',
        pic,
        createdAt: '',
        createdBy: '',
        b3WasteData: {
          kind: 'lb3_monitoring',
          storageDate,
          maxStorageDays: maxDaysVal,
          activityStage,
          transportDate: isTransported ? transportDate : undefined,
        },
      },
      todayIso
    );

    const computedStatus: RecordStatus =
      previewEval.state === 'Melewati Batas' ||
      previewEval.state === 'Mendekati Batas'
        ? 'Perlu Tindak Lanjut'
        : isTransported
          ? 'Selesai'
          : 'Sesuai';

    const computedRisk =
      previewEval.state === 'Melewati Batas'
        ? 'Tinggi'
        : previewEval.state === 'Mendekati Batas'
          ? 'Sedang'
          : 'Rendah';

    setSubmitting(true);
    setFormError('');
    try {
      await onCreateRecord({
        moduleId: 'ling_limbah_b3',
        subCategory: 'lb3_pemantauan',
        title: isTransported
          ? `Pengangkutan Limbah B3 (${wasteCategory.split(' (')[0]}) — ${transporterName}`
          : `Pemantauan Timbulan & TPS B3 — ${sourceUnit}`,
        reportTitle: `Pemantauan Limbah B3 ${wasteCategory} — ${sourceUnit}`,
        location: location.trim() || 'TPS Limbah B3 Area Belakang',
        date,
        status: computedStatus,
        riskLevel: computedRisk,
        pic: pic.trim() || user.name,
        numericValue: genVal,
        numericUnit: 'Kg',
        documentRef: manifestNumber.trim() || undefined,
        b3WasteData: {
          kind: 'lb3_monitoring',
          sourceUnit: sourceUnit.trim() || 'TPS Limbah B3 Area Belakang',
          wasteCategory,
          wasteCode: getWasteCodeForCategory(wasteCategory),
          generationKg: genVal,
          storedInTpsKg: storedVal,
          storageDate,
          maxStorageDays: maxDaysVal,
          storageCondition,
          ...(tempVal !== undefined ? { tpsTempC: tempVal } : {}),
          activityStage,
          transportedKg: transVal,
          ...(isTransported || activityStage === 'Siap Diangkut'
            ? {
                ...(isTransported ? { transportDate } : {}),
                ...(transporterName.trim()
                  ? { transporterName: transporterName.trim() }
                  : {}),
                ...(transporterPermitNo.trim()
                  ? { transporterPermitNo: transporterPermitNo.trim() }
                  : {}),
                ...(manifestNumber.trim()
                  ? { manifestNumber: manifestNumber.trim() }
                  : {}),
              }
            : {}),
        },
        ...(attachment ? { attachment } : {}),
        notes:
          notes.trim() ||
          (isTransported
            ? `Pengangkutan ${transVal} Kg ${wasteCategory} oleh ${transporterName} (Manifest: ${manifestNumber || '-'}).`
            : `Timbulan ${genVal} Kg ${wasteCategory} dari ${sourceUnit} disimpan di ${storageCondition} (batas ${maxDaysVal} hari).`),
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data pemantauan Limbah B3.'
      );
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

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900 shadow-xs';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  return (
    <div className="space-y-5">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Total Timbulan Limbah B3
            </span>
            <Biohazard className="h-4 w-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.totalGenerationKg.toLocaleString('id-ID')}
            </span>
            <span className={`text-xs font-semibold ${subtleText}`}>Kg</span>
          </div>
          <p className={`mt-1.5 text-xs ${subtleText}`}>
            Dari {summary.uniqueSourceUnits} unit penghasil · {summary.monitoringCount} pencatatan
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Tersimpan di TPS B3
            </span>
            <Package className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.currentStoredTpsKg.toLocaleString('id-ID')}
            </span>
            <span className={`text-xs font-semibold ${subtleText}`}>Kg</span>
          </div>
          <p className={`mt-1.5 flex items-center gap-1 text-xs ${subtleText}`}>
            <Thermometer className="h-3.5 w-3.5 text-[#0054A6] dark:text-sky-400" />
            {summary.avgTpsTempC !== null
              ? `Rata-rata suhu TPS: ${summary.avgTpsTempC}°C`
              : 'Monitoring suhu TPS aktif'}
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Status Masa Simpan Maks.
            </span>
            <Clock
              className={`h-4 w-4 ${
                summary.overdueStorageCount > 0
                  ? 'text-rose-500'
                  : summary.nearLimitStorageCount > 0
                    ? 'text-amber-500'
                    : 'text-[#00A651]'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.safeStorageCount}
            </span>
            <span className={`text-xs ${subtleText}`}>batch aman di TPS</span>
          </div>
          <p className="mt-1.5 text-xs font-medium">
            <span className="text-amber-600 dark:text-amber-400">
              {summary.nearLimitStorageCount} mendekati batas
            </span>
            <span className={`mx-1 ${subtleText}`}>·</span>
            <span
              className={
                summary.overdueStorageCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : subtleText
              }
            >
              {summary.overdueStorageCount} lewat batas
            </span>
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Pengangkutan Pihak Ketiga
            </span>
            <Truck className="h-4 w-4 text-[#00A651]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.totalTransportedKg.toLocaleString('id-ID')}
            </span>
            <span className={`text-xs font-semibold ${subtleText}`}>Kg</span>
          </div>
          <p className={`mt-1.5 text-xs ${subtleText}`}>
            {summary.manifestCount} Manifest Festronik · {summary.transporterSummaries.length} vendor berizin
          </p>
        </div>
      </div>

      {/* 2-Column Visual Panel: Volume Chart + TPS Storage Limit & Transporter Recap */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`rounded-2xl border p-5 lg:col-span-7 min-w-0 overflow-hidden ${cardSurface}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">
                Perbandingan Timbulan, Tersimpan TPS &amp; Terangkut (Kg)
              </h2>
              <p className={`text-xs ${subtleText}`}>
                Neraca volume Limbah B3 berdasarkan jenis &amp; kode limbah (PermenLHK P.56/2015).
              </p>
            </div>
          </div>

          {summary.categoryBreakdown.length === 0 ? (
            <div className={`flex h-56 items-center justify-center rounded-xl border border-dashed text-xs ${subtleText} ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              Belum ada data timbulan atau pengangkutan Limbah B3.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.categoryBreakdown}
                  margin={{ top: 8, right: 12, left: -10, bottom: 16 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1e293b' : '#e2e8f0'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="shortName"
                    tick={{
                      fill: isDark ? '#94a3b8' : '#64748b',
                      fontSize: 10,
                    }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={48}
                  />
                  <YAxis
                    tick={{
                      fill: isDark ? '#94a3b8' : '#64748b',
                      fontSize: 11,
                    }}
                    unit=" kg"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#cbd5e1',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="timbulanKg"
                    name="Timbulan (Kg)"
                    fill="#0054A6"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="terangkutKg"
                    name="Terangkut Pihak Ketiga (Kg)"
                    fill="#00A651"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="tersimpanKg"
                    name="Tersimpan TPS (Kg)"
                    fill="#f59e0b"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`rounded-2xl border p-5 lg:col-span-5 min-w-0 overflow-hidden space-y-4 ${cardSurface}`}>
          {/* Active TPS Storage Countdown */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                Kontrol Masa Simpan Maksimal TPS B3
              </h2>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className={`text-xs ${subtleText}`}>
              Pantauan batch aktif di TPS (maks. 2 hari suhu ruang / 90 hari cold storage).
            </p>
            <div className="mt-2.5 space-y-2">
              {activeTpsBatches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 px-3 py-3 text-xs text-emerald-700 dark:text-emerald-300">
                  Seluruh batch Limbah B3 di TPS telah diangkut pihak ketiga berizin.
                </div>
              ) : (
                activeTpsBatches.slice(0, 3).map(({ record, data, limit }) => (
                  <div
                    key={record.id}
                    className={`rounded-xl border p-2.5 ${
                      isDark
                        ? 'border-slate-800 bg-slate-950/60'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">
                        {data.sourceUnit || record.location} ·{' '}
                        {(data.storedInTpsKg ?? data.generationKg ?? 0).toFixed(1)} Kg
                      </span>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStorageLimitBadge(
                          limit.state,
                          isDark
                        )}`}
                      >
                        {limit.state}
                      </span>
                    </div>
                    <div className={`mt-1 flex items-center justify-between text-[11px] ${subtleText}`}>
                      <span>{data.wasteCategory}</span>
                      <span className="tabular-nums font-medium">{limit.label}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Licensed Third-Party Transporters Recap */}
          <div className={`border-t pt-3.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Rekap Pihak Ketiga Berizin (Pengangkut / Pengolah)
              </h3>
              <Truck className="h-3.5 w-3.5 text-[#00A651]" />
            </div>
            <div className="mt-2 space-y-2">
              {summary.transporterSummaries.length === 0 ? (
                <p className={`text-xs ${subtleText}`}>
                  Belum ada catatan pengangkutan pihak ketiga.
                </p>
              ) : (
                summary.transporterSummaries.map((tr) => (
                  <div
                    key={tr.transporterName}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isDark
                        ? 'border-slate-800 bg-slate-950/50'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {tr.transporterName}
                      </div>
                      <div className={`text-[10px] truncate ${subtleText}`}>
                        Izin: {tr.permitNo} · {tr.tripCount}x angkut
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold tabular-nums text-[#00A651]">
                        {tr.totalTransportedKg.toLocaleString('id-ID')} Kg
                      </div>
                      <div className={`text-[10px] tabular-nums ${subtleText}`}>
                        {tr.manifestNumbers.length} Festronik
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Monitoring Table */}
      <div className={`rounded-2xl border ${cardSurface}`}>
        <div
          className={`space-y-3 border-b p-5 ${
            isDark ? 'border-slate-800' : 'border-slate-200/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">
              Tabel Pemantauan Timbulan, Penyimpanan TPS &amp; Pengangkutan Limbah B3
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenPrintReport(
                    buildLimbahB3MonitoringReport(
                      filteredRecords,
                      user.name,
                      todayIso
                    )
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  isDark
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                Export Rekap Pemantauan
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat Timbulan / Pengangkutan
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
                isDark ? 'bg-slate-950' : 'bg-slate-100'
              }`}
            >
              {(
                [
                  { id: 'ALL', label: 'Semua Pemantauan' },
                  { id: 'TPS', label: 'Timbulan & TPS B3' },
                  { id: 'TRANSPORT', label: 'Pengangkutan Pihak Ketiga' },
                ] as const
              ).map((tab) => {
                const active = subView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubView(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0054A6] text-white shadow-xs'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Jenis Limbah B3</option>
              {LIMBAH_B3_WASTE_CATEGORIES.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category}
                </option>
              ))}
            </select>

            <select
              value={limitFilter}
              onChange={(e) =>
                setLimitFilter(e.target.value as 'ALL' | StorageLimitState)
              }
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Status Masa Simpan</option>
              <option value="Aman">Aman</option>
              <option value="Mendekati Batas">Mendekati Batas</option>
              <option value="Melewati Batas">Melewati Batas</option>
              <option value="Sudah Diangkut">Sudah Diangkut</option>
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${subtleText}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, unit, vendor, no. manifest..."
                className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>

            <YearMonthFilter
              idPrefix="lb3-pemantauan"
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/50 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <th className="px-5 py-3">Kode &amp; Tanggal</th>
                <th className="px-4 py-3">Unit Penghasil &amp; Jenis Limbah</th>
                <th className="px-4 py-3">Timbulan &amp; Penyimpanan TPS</th>
                <th className="px-4 py-3">Masa Simpan Maksimal</th>
                <th className="px-4 py-3">Pengangkutan Pihak Ketiga</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi Terhubung</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-500">
                    Tidak ada catatan pemantauan Limbah B3 yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const d = resolveLimbahB3Data(rec);
                  const limit = evaluateLimbahB3StorageLimit(rec, todayIso);
                  const gen = Number(d.generationKg) || 0;
                  const stored =
                    d.activityStage === 'Sudah Diangkut Pihak Ketiga'
                      ? 0
                      : Number(d.storedInTpsKg ?? gen) || 0;

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="font-bold tabular-nums text-xs">
                          {rec.code}
                        </div>
                        <div className={`mt-0.5 text-xs tabular-nums ${subtleText}`}>
                          {formatDateId(rec.date)}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                          PIC: {rec.pic}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex items-start gap-1.5 font-semibold text-sm">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0054A6] dark:text-sky-400" />
                          <span>{d.sourceUnit || rec.location}</span>
                        </div>
                        <div className="mt-1 text-xs font-medium">
                          {d.wasteCategory || 'Infeksius (A337-1)'}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                          Lokasi TPS: {rec.location}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="text-xs font-bold tabular-nums">
                          Timbulan: {gen.toLocaleString('id-ID')} Kg
                        </div>
                        <div className={`mt-0.5 text-xs tabular-nums ${subtleText}`}>
                          Saldo TPS: <strong>{stored.toLocaleString('id-ID')} Kg</strong>
                        </div>
                        <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                          {d.storageCondition || '-'}
                          {typeof d.tpsTempC === 'number' ? ` · ${d.tpsTempC}°C` : ''}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getStorageLimitBadge(
                            limit.state,
                            isDark
                          )}`}
                        >
                          {limit.state}
                        </span>
                        <div className={`mt-1 text-[11px] tabular-nums ${subtleText}`}>
                          {limit.label}
                        </div>
                        <div className={`text-[10px] ${subtleText}`}>
                          Masuk TPS: {formatDateId(d.storageDate || rec.date)}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top max-w-[230px]">
                        {d.activityStage === 'Sudah Diangkut Pihak Ketiga' ? (
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-[#00A651]">
                              {d.transporterName || 'Pihak Ketiga Berizin'}
                            </div>
                            <div className={`text-[11px] tabular-nums ${subtleText}`}>
                              {(d.transportedKg ?? gen).toLocaleString('id-ID')} Kg ·{' '}
                              {formatDateId(d.transportDate || rec.date)}
                            </div>
                            {d.manifestNumber && (
                              <div className="text-[10px] font-mono text-[#0054A6] dark:text-sky-300">
                                Manifes: {d.manifestNumber}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                              {d.activityStage || 'Tersimpan di TPS B3'}
                            </span>
                            {d.transporterName && (
                              <div className={`text-[11px] ${subtleText}`}>
                                Rencana: {d.transporterName}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getRecordStatusBadge(
                            rec.status,
                            isDark
                          )}`}
                        >
                          {rec.status}
                        </span>
                        {rec.attachment && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0054A6] dark:text-sky-300">
                            <FileText className="h-3 w-3" />
                            Lampiran
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 align-top text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onStartChecklistForArea(
                                d.sourceUnit || rec.location
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00A651] hover:bg-[#008C44] px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer transition-colors"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Checklist
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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

      {/* Modal: Catat Pemantauan Limbah B3 */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            <div
              className={`flex items-center justify-between border-b px-6 py-4 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div>
                <h2 className="text-base font-bold">
                  Catat Pemantauan Pengelolaan Limbah B3
                </h2>
                <p className={`text-xs ${subtleText}`}>
                  Pencatatan timbulan harian/berkala unit, penyimpanan di TPS Limbah B3, status masa simpan maksimal, serta pengangkutan pihak ketiga berizin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitMonitoring}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Tanggal Pencatatan
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setStorageDate(e.target.value);
                      }}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Unit Penghasil Limbah B3
                    </label>
                    <input
                      type="text"
                      list="lb3-source-units-list"
                      value={sourceUnit}
                      onChange={(e) => setSourceUnit(e.target.value)}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                    <datalist id="lb3-source-units-list">
                      {LIMBAH_B3_SOURCE_UNITS.map((u) => (
                        <option key={u} value={u} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Petugas Pencatat
                    </label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold">
                      Jenis &amp; Kode Limbah B3
                    </label>
                    <select
                      value={wasteCategory}
                      onChange={(e) =>
                        handleCategoryChange(
                          e.target.value as LimbahB3WasteCategory
                        )
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    >
                      {LIMBAH_B3_WASTE_CATEGORIES.map((c) => (
                        <option key={c.category} value={c.category}>
                          {c.category}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Berat Timbulan (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={generationKg}
                      onChange={(e) => {
                        setGenerationKg(e.target.value);
                        if (activityStage === 'Sudah Diangkut Pihak Ketiga') {
                          setTransportedKg(e.target.value);
                        }
                      }}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                {/* Penyimpanan TPS & Masa Simpan Maksimal */}
                <div
                  className={`rounded-xl border p-4 space-y-3.5 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/50'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-[#0054A6] dark:text-sky-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Penyimpanan di TPS Limbah B3 &amp; Masa Simpan Maksimal
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold">
                        Kondisi Penyimpanan TPS B3
                      </label>
                      <select
                        value={storageCondition}
                        onChange={(e) =>
                          handleStorageConditionChange(
                            e.target.value as LimbahB3StorageCondition
                          )
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none ${inputSurface}`}
                      >
                        {LIMBAH_B3_STORAGE_CONDITIONS.map((cond) => (
                          <option key={cond} value={cond}>
                            {cond}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Lokasi Zona TPS B3
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Suhu Ruang / Cold Storage (°C)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={tpsTempC}
                        onChange={(e) => setTpsTempC(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Tanggal Masuk TPS
                      </label>
                      <input
                        type="date"
                        value={storageDate}
                        onChange={(e) => setStorageDate(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Batas Masa Simpan Maks. (Hari)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={maxStorageDays}
                        onChange={(e) => setMaxStorageDays(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold">
                        Tahap Pengelolaan / Status Pengangkutan
                      </label>
                      <select
                        value={activityStage}
                        onChange={(e) =>
                          handleStageChange(
                            e.target.value as LimbahB3ActivityStage
                          )
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none ${inputSurface}`}
                      >
                        {LIMBAH_B3_ACTIVITY_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Pengangkutan Pihak Ketiga Berizin */}
                {activityStage !== 'Tersimpan di TPS B3' && (
                  <div
                    className={`rounded-xl border p-4 space-y-3.5 ${
                      isDark
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-emerald-200 bg-emerald-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[#00A651]" />
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Pengangkutan Oleh Pihak Ketiga Berizin &amp; Manifest Festronik
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold">
                          Nama Pihak Ketiga Berizin (Transporter / Pengolah)
                        </label>
                        <input
                          type="text"
                          list="lb3-transporters-list"
                          value={transporterName}
                          onChange={(e) =>
                            handleTransporterSelect(e.target.value)
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                        />
                        <datalist id="lb3-transporters-list">
                          {LIMBAH_B3_TRANSPORTERS.map((t) => (
                            <option key={t.name} value={t.name} />
                          ))}
                        </datalist>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold">
                          Nomor Izin KLHK Transporter / Pengolah
                        </label>
                        <input
                          type="text"
                          value={transporterPermitNo}
                          onChange={(e) =>
                            setTransporterPermitNo(e.target.value)
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      {activityStage === 'Sudah Diangkut Pihak Ketiga' && (
                        <>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">
                              Tanggal Pengangkutan
                            </label>
                            <input
                              type="date"
                              value={transportDate}
                              onChange={(e) => setTransportDate(e.target.value)}
                              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">
                              Berat Diangkut (Kg)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={transportedKg}
                              onChange={(e) => setTransportedKg(e.target.value)}
                              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-semibold">
                              Nomor Manifest Elektronik (Festronik)
                            </label>
                            <input
                              type="text"
                              value={manifestNumber}
                              onChange={(e) =>
                                setManifestNumber(e.target.value)
                              }
                              placeholder="Contoh: FEST-2026-MHKN-1205"
                              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Catatan & Unggah Dokumen Manifes / Logbook */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Catatan Pemantauan / Kondisi Kemasan
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Tambahkan catatan timbangan, kondisi cold storage, atau jadwal angkut..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Unggah Dokumen Manifest / BAST / Foto TPS (PDF/JPG/PNG, maks. 5 MB)
                    </label>
                    {attachment ? (
                      <div
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                          isDark
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 shrink-0" />
                          <span className="truncate font-medium">
                            {attachment.fileName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAttachment(null)}
                          className="text-rose-500 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label
                        className={`flex h-[62px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed text-xs font-medium transition-colors ${
                          isDark
                            ? 'border-slate-700 hover:border-[#00A651] text-slate-300'
                            : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                        }`}
                      >
                        <Upload className="h-4 w-4" />
                        <span>Pilih File Manifest / Logbook / Foto</span>
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          onChange={handleAttachmentUpload}
                          className="hidden"
                        />
                      </label>
                    )}
                    {attachmentError && (
                      <p className="mt-1 text-[11px] text-rose-500">
                        {attachmentError}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div
                className={`flex items-center justify-end gap-2.5 border-t px-6 py-4 ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer ${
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
                  className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Data Pemantauan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detail & Verifikasi Pemantauan Limbah B3 */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            {(() => {
              const d = resolveLimbahB3Data(inspectRecord);
              const limit = evaluateLimbahB3StorageLimit(
                inspectRecord,
                todayIso
              );
              const isImageAttachment =
                inspectRecord.attachment?.mimeType?.startsWith('image/') &&
                Boolean(inspectRecord.attachment.dataUrl);

              return (
                <>
                  <div
                    className={`flex items-start justify-between border-b px-6 py-4 ${
                      isDark ? 'border-slate-800' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className={`flex flex-wrap items-center gap-2 text-xs ${subtleText}`}>
                        <span className="font-bold tabular-nums">
                          {inspectRecord.code}
                        </span>
                        <span>·</span>
                        <span>{formatDateId(inspectRecord.date)}</span>
                        <span>·</span>
                        <span>{d.wasteCategory}</span>
                      </div>
                      <h2 className="mt-1 text-base font-bold">
                        {d.sourceUnit || inspectRecord.location}
                      </h2>
                      <p className={`text-xs ${subtleText}`}>
                        Lokasi TPS: {inspectRecord.location} · PIC: {inspectRecord.pic}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectRecord(null)}
                      className={`rounded-lg p-1.5 cursor-pointer ${
                        isDark
                          ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Timbulan &amp; Saldo TPS
                        </div>
                        <div className="mt-1 text-base font-extrabold tabular-nums">
                          {(d.generationKg ?? 0).toLocaleString('id-ID')} Kg
                        </div>
                        <div className={`text-xs ${subtleText}`}>
                          Tersimpan TPS:{' '}
                          {(d.storedInTpsKg ?? 0).toLocaleString('id-ID')} Kg
                        </div>
                      </div>

                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Masa Simpan Maksimal
                        </div>
                        <div className="mt-1">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-bold ${getStorageLimitBadge(
                              limit.state,
                              isDark
                            )}`}
                          >
                            {limit.state}
                          </span>
                        </div>
                        <div className={`mt-1 text-xs ${subtleText}`}>
                          {limit.label} · {d.storageCondition}
                        </div>
                      </div>

                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Pihak Ketiga &amp; Manifest
                        </div>
                        <div className="mt-1 text-xs font-bold">
                          {d.transporterName || 'Belum Diangkut'}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                          Manifes: {d.manifestNumber || '-'}
                        </div>
                        {d.transporterPermitNo && (
                          <div className={`text-[10px] ${subtleText}`}>
                            Izin: {d.transporterPermitNo}
                          </div>
                        )}
                      </div>
                    </div>

                    {inspectRecord.notes && (
                      <div>
                        <div className={`text-[11px] font-bold uppercase ${subtleText}`}>
                          Catatan Pemantauan
                        </div>
                        <p className="mt-1 text-sm leading-relaxed">
                          {inspectRecord.notes}
                        </p>
                      </div>
                    )}

                    {inspectRecord.attachment && (
                      <div
                        className={`rounded-xl border p-4 space-y-2 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            Dokumen Manifest / Logbook / Bukti Terlampir
                          </span>
                          {inspectRecord.attachment.dataUrl && (
                            <a
                              href={inspectRecord.attachment.dataUrl}
                              download={inspectRecord.attachment.fileName}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Unduh {inspectRecord.attachment.fileName}
                            </a>
                          )}
                        </div>
                        {isImageAttachment && inspectRecord.attachment.dataUrl && (
                          <img
                            src={inspectRecord.attachment.dataUrl}
                            alt={inspectRecord.attachment.fileName}
                            className="max-h-60 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                          />
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const area = d.sourceUnit || inspectRecord.location;
                          setInspectRecord(null);
                          onStartChecklistForArea(area);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        Isi Checklist Inspeksi Area Ini
                      </button>
                    </div>

                    {canVerify && (
                      <div
                        className={`space-y-3 border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold uppercase tracking-wider">
                          Verifikasi &amp; Pembaruan Status
                        </div>
                        <input
                          type="text"
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder="Catatan verifikasi neraca / pengangkutan..."
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Sesuai')}
                            className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Sesuai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Selesai')}
                            className="rounded-xl bg-[#0054A6] hover:bg-[#004488] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Selesai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Perlu Tindak Lanjut')}
                            className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Perlu Tindak Lanjut
                          </button>
                        </div>
                      </div>
                    )}

                    {onDeleteRecord && (
                      <div
                        className={`border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(inspectRecord);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Data Ini
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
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
});

const CHECKLIST_STATUS_FILTERS: Array<'ALL' | RecordStatus> = [
  'ALL',
  'Sesuai',
  'Perlu Tindak Lanjut',
  'Menunggu Verifikasi',
  'Selesai',
];

interface LimbahB3ChecklistSectionProps {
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

export const LimbahB3ChecklistSection = forwardRef<
  LimbahB3ChecklistHandle,
  LimbahB3ChecklistSectionProps
>(function LimbahB3ChecklistSection(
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
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const checklistRecords = useMemo(
    () =>
      records
        .filter(isLimbahB3ChecklistRecord)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        ),
    [records]
  );

  const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Hapus data tersimpan (pop-up konfirmasi)
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      clearFormDraft(
        `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
      );
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Checklist Form state
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<string>(LIMBAH_B3_SHIFTS[0]);
  const [inspectionArea, setInspectionArea] = useState(
    'TPS Limbah B3 Area Belakang'
  );
  const [tpsTempC, setTpsTempC] = useState('3.2');
  const [pic, setPic] = useState(user.name);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createDefaultLimbahB3Checklist()
  );
  const [followUpAction, setFollowUpAction] = useState('');
  const [followUpPic, setFollowUpPic] = useState('Tim HSE / FMSGA / CS Medis');
  const [followUpTargetDate, setFollowUpTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Verification panel
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const openCreateModal = (prefillArea?: string) => {
    setDate(new Date().toISOString().slice(0, 10));
    setShift(LIMBAH_B3_SHIFTS[0]);
    setInspectionArea(prefillArea || 'TPS Limbah B3 Area Belakang');
    setTpsTempC('3.2');
    setPic(user.name);
    setChecklist(createDefaultLimbahB3Checklist());
    setFollowUpAction('');
    setFollowUpPic('Tim HSE / FMSGA / CS Medis');
    setFollowUpTargetDate('');
    setNotes('');
    setAttachment(null);
    setAttachmentError('');
    setFormError('');
    setFormOpen(true);
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return checklistRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (!q) return true;
      const d = resolveLimbahB3Data(rec);
      const hay = [
        rec.code,
        rec.location,
        d.inspectionArea ?? '',
        rec.pic,
        rec.documentRef ?? '',
        d.followUpAction ?? '',
        rec.notes ?? '',
        ...(rec.checklist?.map((c) => `${c.label} ${c.note ?? ''}`) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [checklistRecords, statusFilter, searchQuery]);

  // Saringan Tahun+Bulan untuk tabel arsip checklist; ekspor rekap
  // tetap memakai filteredRecords seperti semula.
  const ym = useYearMonthFilter(filteredRecords, (rec) => rec.date || rec.createdAt);

  const pillarAverages = useMemo(() => {
    return LIMBAH_B3_CHECKLIST_GROUPS.map((group) => {
      if (checklistRecords.length === 0) {
        return { group, percent: 0 };
      }
      const scores = checklistRecords.map((rec) => {
        const comp = computeLimbahB3ChecklistCompliance(rec.checklist);
        const found = comp.groupScores.find((g) => g.group === group);
        return found ? found.percent : 100;
      });
      const avg = Math.round(
        scores.reduce((acc, v) => acc + v, 0) / scores.length
      );
      return { group, percent: avg };
    });
  }, [checklistRecords]);

  useImperativeHandle(
    ref,
    () => ({
      openCreateModal,
      openRecordById: (recordId: string) => {
        const found = checklistRecords.find((r) => r.id === recordId);
        if (found) {
          setInspectRecord(found);
          setVerifyNote(found.verificationNote ?? '');
        }
      },
      openExportReport: () => {
        onOpenPrintReport(
          buildLimbahB3ChecklistReport(filteredRecords, user.name)
        );
      },
    }),
    [checklistRecords, filteredRecords, onOpenPrintReport, user.name]
  );

  const formCompliance = useMemo(
    () => computeLimbahB3ChecklistCompliance(checklist),
    [checklist]
  );

  const handleToggleItem = (id: string, checked: boolean) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, checked, note: checked ? '' : item.note ?? '' }
          : item
      )
    );
  };

  const handleItemNoteChange = (id: string, note: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note } : item))
    );
  };

  const handleMarkAllCompliant = () => {
    setChecklist((prev) =>
      prev.map((item) => ({ ...item, checked: true, note: '' }))
    );
  };

  const handleAttachmentUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setAttachmentError('');
    if (!file) return;
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ];
    if (!allowed.includes(file.type)) {
      setAttachmentError('Format file harus PDF, JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError('Ukuran file maksimal 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitChecklist = async (e: FormEvent) => {
    e.preventDefault();
    const cleanArea = inspectionArea.trim();
    if (!cleanArea) {
      setFormError('Lokasi / unit inspeksi wajib diisi.');
      return;
    }

    const hasFindings = formCompliance.findings.length > 0;
    const computedStatus: RecordStatus = hasFindings
      ? 'Perlu Tindak Lanjut'
      : 'Sesuai';
    const computedRisk = hasFindings
      ? formCompliance.findings.length >= 3
        ? 'Tinggi'
        : 'Sedang'
      : 'Rendah';
    const parsedTemp =
      tpsTempC.trim() !== '' && Number.isFinite(Number(tpsTempC))
        ? Number(tpsTempC)
        : undefined;

    setSubmitting(true);
    setFormError('');
    try {
      await onCreateRecord({
        moduleId: 'ling_limbah_b3',
        subCategory: 'lb3_checklist',
        title: `Checklist Pengelolaan Limbah B3 — ${cleanArea}`,
        reportTitle: `Checklist Pengelolaan Limbah B3 — ${cleanArea}`,
        location: cleanArea,
        date,
        status: computedStatus,
        riskLevel: computedRisk,
        pic: pic.trim() || user.name,
        numericValue: formCompliance.percent,
        numericTarget: 100,
        numericUnit: '%',
        documentRef: shift,
        checklist: checklist.map((item) => ({
          id: item.id,
          label: item.label,
          checked: item.checked,
          note: item.note?.trim() || undefined,
        })),
        b3WasteData: {
          kind: 'lb3_checklist',
          inspectionArea: cleanArea,
          checklistShift: shift,
          ...(parsedTemp !== undefined ? { tpsTempC: parsedTemp } : {}),
          ...(followUpAction.trim()
            ? { followUpAction: followUpAction.trim() }
            : {}),
          ...(followUpPic.trim() ? { followUpPic: followUpPic.trim() } : {}),
          ...(followUpTargetDate ? { followUpTargetDate } : {}),
        },
        ...(attachment ? { attachment } : {}),
        notes:
          notes.trim() ||
          (hasFindings
            ? `Ditemukan ${formCompliance.findings.length} indikator pengelolaan Limbah B3 perlu perbaikan di ${cleanArea}.`
            : `Seluruh ${formCompliance.total} indikator Checklist Pengelolaan Limbah B3 terpenuhi 100%.`),
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan Checklist Pengelolaan Limbah B3.'
      );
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

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900 shadow-xs';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  return (
    <div className="space-y-5">
      {/* 4-Pillar Compliance Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {pillarAverages.map((p) => (
          <div key={p.group} className={`rounded-2xl border p-4 ${cardSurface}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold leading-snug">{p.group}</span>
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  p.percent === 100 ? 'text-[#00A651]' : 'text-amber-500'
                }`}
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl font-extrabold tabular-nums">
                {p.percent}%
              </span>
              <span className={`text-[11px] ${subtleText}`}>
                rata-rata kepatuhan
              </span>
            </div>
            <div
              className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
                isDark ? 'bg-slate-800' : 'bg-slate-100'
              }`}
            >
              <div
                className={`h-full rounded-full ${
                  p.percent === 100
                    ? 'bg-[#00A651]'
                    : p.percent >= 75
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${p.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Checklist Archive Table */}
      <div className={`rounded-2xl border ${cardSurface}`}>
        <div
          className={`space-y-3 border-b p-5 ${
            isDark ? 'border-slate-800' : 'border-slate-200/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">
              Tabel Arsip Checklist Pengelolaan Limbah B3
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenPrintReport(
                    buildLimbahB3ChecklistReport(filteredRecords, user.name)
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  isDark
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                Export Rekap Checklist
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Isi Checklist Baru
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
                isDark ? 'bg-slate-950' : 'bg-slate-100'
              }`}
            >
              {CHECKLIST_STATUS_FILTERS.map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0054A6] text-white shadow-xs'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua Status' : st}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[220px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${subtleText}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, unit/TPS, petugas, temuan checklist..."
                className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>

            <YearMonthFilter
              idPrefix="lb3-checklist"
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-sm">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/50 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <th className="px-5 py-3">Kode &amp; Tanggal</th>
                <th className="px-4 py-3">Lokasi / Unit Inspeksi</th>
                <th className="px-4 py-3">Hasil 10 Indikator (4 Aspek)</th>
                <th className="px-4 py-3">Temuan &amp; Tindak Lanjut</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-xs text-slate-500">
                    Belum ada formulir Checklist Pengelolaan Limbah B3 yang tercatat.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const comp = computeLimbahB3ChecklistCompliance(rec.checklist);
                  const d = resolveLimbahB3Data(rec);

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="font-bold tabular-nums text-xs">
                          {rec.code}
                        </div>
                        <div className={`mt-0.5 text-xs tabular-nums ${subtleText}`}>
                          {formatDateId(rec.date)}
                        </div>
                        {rec.documentRef && (
                          <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                            {rec.documentRef}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex items-start gap-1.5 font-semibold text-sm">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0054A6] dark:text-sky-400" />
                          <span>{d.inspectionArea || rec.location}</span>
                        </div>
                        <div className={`mt-1 text-xs ${subtleText}`}>
                          Petugas: {rec.pic}
                          {typeof d.tpsTempC === 'number'
                            ? ` · Suhu TPS: ${d.tpsTempC}°C`
                            : ''}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {(rec.checklist ?? []).map((item, idx) => (
                              <span
                                key={item.id || idx}
                                className={`h-2.5 w-2 rounded-xs ${
                                  item.checked ? 'bg-[#00A651]' : 'bg-rose-500'
                                }`}
                                title={`${idx + 1}. ${item.label}`}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-bold tabular-nums">
                            {comp.passed}/{comp.total} ({comp.percent}%)
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {comp.groupScores.map((gs) => (
                            <span
                              key={gs.group}
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                gs.percent === 100
                                  ? isDark
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-emerald-50 text-emerald-700'
                                  : isDark
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {gs.group.split(' ')[0]}: {gs.passed}/{gs.total}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top max-w-[270px]">
                        {comp.findings.length > 0 ? (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-rose-600 dark:text-rose-300 line-clamp-2">
                              Temuan: {comp.findings[0].note?.trim() || comp.findings[0].label}
                              {comp.findings.length > 1
                                ? ` (+${comp.findings.length - 1} lainnya)`
                                : ''}
                            </p>
                            {d.followUpAction && (
                              <p className={`text-xs line-clamp-2 ${subtleText}`}>
                                Tindak Lanjut: {d.followUpAction}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#00A651]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Seluruh 4 aspek patuh 100%
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getRecordStatusBadge(
                            rec.status,
                            isDark
                          )}`}
                        >
                          {rec.status}
                        </span>
                        {rec.attachment && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0054A6] dark:text-sky-300">
                            <ImageIcon className="h-3 w-3" />
                            Bukti Foto
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleLimbahB3ChecklistReport(
                                  rec,
                                  user.name
                                )
                              )
                            }
                            title="Export Lembar Checklist Limbah B3"
                            className={`inline-flex items-center justify-center rounded-lg border p-1.5 cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <FileDown className="h-3.5 w-3.5" />
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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

      {/* Modal: Formulir Checklist Pengelolaan Limbah B3 */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            <div
              className={`flex items-center justify-between border-b px-6 py-4 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div>
                <h2 className="text-base font-bold">
                  Formulir Checklist Pengelolaan Limbah B3
                </h2>
                <p className={`text-xs ${subtleText}`}>
                  Inspeksi pemilahan wadah/kantong kuning/safety box, pelabelan simbol B3, kondisi ruang TPS Limbah B3, dan kelengkapan dokumen manifes/logbook.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitChecklist}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Tahun &amp; Tanggal Inspeksi
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        aria-label="Tahun Inspeksi TPS B3"
                        value={Number((date || '').slice(0, 4)) || new Date().getFullYear()}
                        onChange={(e) => setDate((prev) => replaceIsoDateYear(prev, Number(e.target.value)))}
                        className={`w-24 shrink-0 rounded-xl border px-2 py-2 text-xs font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                      >
                        {getDynamicChecklistYears([Number((date || '').slice(0, 4)) || 2026]).map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                        className={`flex-1 min-w-0 rounded-xl border px-2.5 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Shift Inspeksi
                    </label>
                    <select
                      value={shift}
                      onChange={(e) => setShift(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    >
                      {LIMBAH_B3_SHIFTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Petugas Inspeksi
                    </label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Suhu TPS / Cold Storage (°C)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={tpsTempC}
                      onChange={(e) => setTpsTempC(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="mb-1 block text-xs font-semibold">
                      Lokasi / Unit Inspeksi Limbah B3
                    </label>
                    <input
                      type="text"
                      list="lb3-checklist-areas-list"
                      value={inspectionArea}
                      onChange={(e) => setInspectionArea(e.target.value)}
                      placeholder="Pilih TPS Limbah B3 atau unit penghasil..."
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                    <datalist id="lb3-checklist-areas-list">
                      {LIMBAH_B3_SOURCE_UNITS.map((u) => (
                        <option key={u} value={u} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Grouped 4-Pillar 10-Item Checklist */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Daftar Pemeriksaan Checklist Limbah B3 (10 Indikator · 4 Aspek)
                      </h3>
                      <p className={`text-xs tabular-nums ${subtleText}`}>
                        Kepatuhan saat ini:{' '}
                        <strong
                          className={
                            formCompliance.percent === 100
                              ? 'text-[#00A651]'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {formCompliance.passed}/{formCompliance.total} Sesuai (
                          {formCompliance.percent}%)
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleMarkAllCompliant}
                      className="text-xs font-semibold text-[#00A651] hover:underline cursor-pointer"
                    >
                      Tandai semua Sesuai
                    </button>
                  </div>

                  {LIMBAH_B3_CHECKLIST_GROUPS.map((group) => {
                    const groupTemplates = LIMBAH_B3_CHECKLIST_TEMPLATE.filter(
                      (t) => t.group === group
                    );
                    return (
                      <div
                        key={group}
                        className={`overflow-hidden rounded-xl border ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <div
                          className={`border-b px-4 py-2.5 text-xs font-bold uppercase tracking-wider ${
                            isDark
                              ? 'border-slate-800 bg-slate-950/70 text-sky-300'
                              : 'border-slate-200 bg-[#0054A6]/[0.05] text-[#0054A6]'
                          }`}
                        >
                          {group}
                        </div>
                        <div
                          className={`divide-y ${
                            isDark ? 'divide-slate-800' : 'divide-slate-200'
                          }`}
                        >
                          {groupTemplates.map((tpl) => {
                            const item =
                              checklist.find((c) => c.id === tpl.id) ?? {
                                id: tpl.id,
                                label: tpl.label,
                                checked: true,
                                note: '',
                              };
                            const globalIdx =
                              LIMBAH_B3_CHECKLIST_TEMPLATE.findIndex(
                                (t) => t.id === tpl.id
                              ) + 1;
                            return (
                              <div key={tpl.id} className="px-4 py-3">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="flex items-start gap-2.5">
                                    <span
                                      className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}
                                    >
                                      {globalIdx}.
                                    </span>
                                    <div>
                                      <div className="text-sm font-medium leading-snug">
                                        {tpl.label}
                                      </div>
                                      <div className={`mt-0.5 text-xs ${subtleText}`}>
                                        Kriteria: {tpl.criterion}
                                      </div>
                                    </div>
                                  </div>
                                  <div
                                    className={`flex shrink-0 items-center gap-1 rounded-lg p-1 ${
                                      isDark ? 'bg-slate-950' : 'bg-slate-100'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleItem(tpl.id, true)
                                      }
                                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                        item.checked
                                          ? 'bg-[#00A651] text-white'
                                          : isDark
                                            ? 'text-slate-400 hover:text-slate-200'
                                            : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Sesuai
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleItem(tpl.id, false)
                                      }
                                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                        !item.checked
                                          ? 'bg-rose-600 text-white'
                                          : isDark
                                            ? 'text-slate-400 hover:text-slate-200'
                                            : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Temuan
                                    </button>
                                  </div>
                                </div>
                                {!item.checked && (
                                  <div className="mt-2.5 pl-6">
                                    <input
                                      type="text"
                                      value={item.note ?? ''}
                                      onChange={(e) =>
                                        handleItemNoteChange(
                                          tpl.id,
                                          e.target.value
                                        )
                                      }
                                      placeholder="Catat detail temuan ketidaksesuaian pada poin ini..."
                                      className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputSurface}`}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dokumentasi Tindak Lanjut & Bukti */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/50'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Dokumentasi Tindak Lanjut &amp; Lampiran Inspeksi
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        PIC Tindak Lanjut
                      </label>
                      <input
                        type="text"
                        value={followUpPic}
                        onChange={(e) => setFollowUpPic(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Target Penyelesaian
                      </label>
                      <input
                        type="date"
                        value={followUpTargetDate}
                        onChange={(e) => setFollowUpTargetDate(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Uraian Tindak Lanjut Pemeriksaan
                    </label>
                    <textarea
                      rows={2}
                      value={followUpAction}
                      onChange={(e) => setFollowUpAction(e.target.value)}
                      placeholder="Tuliskan rencana/tindakan korektif bila terdapat temuan pemilahan, label, TPS, atau dokumen..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Catatan Tambahan Inspeksi (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Unggah Bukti Foto / Dokumen Checklist (maks. 5 MB)
                      </label>
                      {attachment ? (
                        <div
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                            isDark
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          <span className="truncate font-medium">
                            {attachment.fileName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachment(null)}
                            className="text-rose-500 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label
                          className={`flex h-[62px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed text-xs font-medium ${
                            isDark
                              ? 'border-slate-700 hover:border-[#00A651] text-slate-300'
                              : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                          }`}
                        >
                          <Upload className="h-4 w-4" />
                          <span>Pilih Foto Wadah / TPS / Logbook</span>
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={handleAttachmentUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                      {attachmentError && (
                        <p className="mt-1 text-[11px] text-rose-500">
                          {attachmentError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`flex items-center justify-between border-t px-6 py-4 ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className={`text-xs ${subtleText}`}>
                  Status otomatis:{' '}
                  <strong
                    className={
                      formCompliance.findings.length > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#00A651]'
                    }
                  >
                    {formCompliance.findings.length > 0
                      ? 'Perlu Tindak Lanjut'
                      : 'Sesuai'}
                  </strong>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer ${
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
                    className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Checklist Limbah B3'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detail & Verifikasi Checklist Limbah B3 */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            {(() => {
              const comp = computeLimbahB3ChecklistCompliance(
                inspectRecord.checklist
              );
              const d = resolveLimbahB3Data(inspectRecord);
              const isImageAttachment =
                inspectRecord.attachment?.mimeType?.startsWith('image/') &&
                Boolean(inspectRecord.attachment.dataUrl);

              return (
                <>
                  <div
                    className={`flex items-start justify-between border-b px-6 py-4 ${
                      isDark ? 'border-slate-800' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className={`flex flex-wrap items-center gap-2 text-xs ${subtleText}`}>
                        <span className="font-bold tabular-nums">
                          {inspectRecord.code}
                        </span>
                        <span>·</span>
                        <span>{formatDateId(inspectRecord.date)}</span>
                        {inspectRecord.documentRef && (
                          <>
                            <span>·</span>
                            <span>{inspectRecord.documentRef}</span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-1 text-base font-bold">
                        {d.inspectionArea || inspectRecord.location}
                      </h2>
                      <p className={`text-xs ${subtleText}`}>
                        Petugas: {inspectRecord.pic} · Status:{' '}
                        <strong>{inspectRecord.status}</strong>
                        {typeof d.tpsTempC === 'number'
                          ? ` · Suhu TPS: ${d.tpsTempC}°C`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectRecord(null)}
                      className={`rounded-lg p-1.5 cursor-pointer ${
                        isDark
                          ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm font-bold tabular-nums">
                        Kepatuhan Checklist:{' '}
                        <span
                          className={
                            comp.percent === 100
                              ? 'text-[#00A651]'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {comp.passed}/{comp.total} Indikator ({comp.percent}%)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(
                            buildSingleLimbahB3ChecklistReport(
                              inspectRecord,
                              user.name
                            )
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        Export Lembar Checklist
                      </button>
                    </div>

                    <div className="space-y-3">
                      {LIMBAH_B3_CHECKLIST_GROUPS.map((group) => {
                        const groupIds = new Set(
                          LIMBAH_B3_CHECKLIST_TEMPLATE.filter(
                            (t) => t.group === group
                          ).map((t) => t.id)
                        );
                        const groupItems = (
                          inspectRecord.checklist ?? []
                        ).filter((i) => groupIds.has(i.id));
                        if (groupItems.length === 0) return null;
                        return (
                          <div
                            key={group}
                            className={`overflow-hidden rounded-xl border ${
                              isDark ? 'border-slate-800' : 'border-slate-200'
                            }`}
                          >
                            <div
                              className={`border-b px-4 py-2 text-[11px] font-bold uppercase tracking-wider ${
                                isDark
                                  ? 'border-slate-800 bg-slate-950/70 text-sky-300'
                                  : 'border-slate-200 bg-[#0054A6]/[0.05] text-[#0054A6]'
                              }`}
                            >
                              {group}
                            </div>
                            <div
                              className={`divide-y ${
                                isDark ? 'divide-slate-800' : 'divide-slate-200'
                              }`}
                            >
                              {groupItems.map((item, idx) => (
                                <div
                                  key={item.id || idx}
                                  className="flex items-start justify-between gap-4 px-4 py-2.5"
                                >
                                  <div>
                                    <div className="text-sm font-medium">
                                      {item.label}
                                    </div>
                                    {item.note && (
                                      <div className="mt-1 text-xs text-rose-600 dark:text-rose-300">
                                        Temuan: {item.note}
                                      </div>
                                    )}
                                  </div>
                                  <div
                                    className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                                      item.checked
                                        ? 'text-[#00A651]'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {item.checked ? (
                                      <>
                                        <CheckCircle2 className="h-4 w-4" />
                                        Sesuai
                                      </>
                                    ) : (
                                      <>
                                        <XCircle className="h-4 w-4" />
                                        Temuan
                                      </>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {d.followUpAction && (
                      <div
                        className={`rounded-xl border p-4 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[11px] font-bold uppercase ${subtleText}`}>
                          Dokumentasi Tindak Lanjut
                        </div>
                        <p className="mt-1 text-sm leading-relaxed">
                          {d.followUpAction}
                        </p>
                        {(d.followUpPic || d.followUpTargetDate) && (
                          <div className={`mt-1.5 text-xs ${subtleText}`}>
                            {d.followUpPic ? `PIC: ${d.followUpPic}` : ''}
                            {d.followUpTargetDate
                              ? ` · Target: ${formatDateId(d.followUpTargetDate)}`
                              : ''}
                          </div>
                        )}
                      </div>
                    )}

                    {inspectRecord.attachment && (
                      <div
                        className={`rounded-xl border p-4 space-y-2 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            Bukti Foto / Dokumen Inspeksi
                          </span>
                          {inspectRecord.attachment.dataUrl && (
                            <a
                              href={inspectRecord.attachment.dataUrl}
                              download={inspectRecord.attachment.fileName}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Unduh {inspectRecord.attachment.fileName}
                            </a>
                          )}
                        </div>
                        {isImageAttachment && inspectRecord.attachment.dataUrl && (
                          <img
                            src={inspectRecord.attachment.dataUrl}
                            alt={inspectRecord.attachment.fileName}
                            className="max-h-60 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                          />
                        )}
                      </div>
                    )}

                    {canVerify && (
                      <div
                        className={`space-y-3 border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold uppercase tracking-wider">
                          Verifikasi &amp; Pembaruan Status
                        </div>
                        <input
                          type="text"
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder="Catatan verifikasi atau tindak lanjut..."
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Sesuai')}
                            className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Sesuai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Selesai')}
                            className="rounded-xl bg-[#0054A6] hover:bg-[#004488] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Selesai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Perlu Tindak Lanjut')}
                            className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Perlu Tindak Lanjut
                          </button>
                        </div>
                      </div>
                    )}

                    {onDeleteRecord && (
                      <div
                        className={`border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(inspectRecord);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Data Ini
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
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
});
