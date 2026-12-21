import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { buildYearOptions } from '../utils/yearOptions';
import { matchesYearMonth } from '../utils/yearMonthFilter';
import { MonthSelect } from './YearMonthFilter';
import { ExportAllButton } from './ExportAllButton';
import { buildRecordSheets, downloadExportWorkbook, type ExportFormat } from '../utils/exportAllData';
import { catalogFlow } from '../utils/exportFlows';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileDown,
  FileText,
  Filter,
  Loader2,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';
import {
  ENV_REPORT_AGENCIES_BY_PLATFORM,
  ENV_REPORT_DOC_TYPES_BY_PLATFORM,
  ENV_REPORT_PERIOD_TYPES,
  computeEnvReportPlatformSummary,
  evaluateEnvReportReminder,
  isEnvReportSimpelRecord,
  isEnvReportSklRecord,
  resolveEnvReportData,
  type EnvReportReminderState,
} from '../data/envReportConfig';
import type {
  EnvReportDocumentType,
  EnvReportPeriodType,
  EnvReportPlatform,
  EnvReportRecordPayload,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildEnvReportSimpelSummaryReport,
  buildEnvReportSklSummaryReport,
  buildSingleEnvReportDetail,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface EnvReportSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
  openRecordById: (recordId: string) => void;
}

interface EnvReportPlatformSectionProps {
  platform: EnvReportPlatform;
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
  onSendReminder: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const EnvReportPlatformSection = forwardRef<
  EnvReportSectionHandle,
  EnvReportPlatformSectionProps
>(function EnvReportPlatformSection(
  {
    platform,
    user,
    theme,
    records,
    onCreateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onSendReminder,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const isSimpel = platform === 'SIMPEL';
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentYear = Number(todayIso.slice(0, 4)) || 2026;

  const docTypes = ENV_REPORT_DOC_TYPES_BY_PLATFORM[platform];
  const agencyPresets = ENV_REPORT_AGENCIES_BY_PLATFORM[platform];

  const [searchQuery, setSearchQuery] = useState('');
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMonth, setFilterMonth] = useState<string>('SEMUA');
  const [filterDocType, setFilterDocType] = useState<string>('ALL');
  const [filterReminder, setFilterReminder] = useState<string>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<HseRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [remindFeedback, setRemindFeedback] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState<EnvReportDocumentType>(
    docTypes[0]
  );
  const [reportingPeriod, setReportingPeriod] = useState(
    `Semester II ${currentYear} (Jul–Des ${currentYear})`
  );
  const [periodType, setPeriodType] = useState<EnvReportPeriodType>(
    'Semester (6 Bulanan)'
  );
  const [reportingYear, setReportingYear] = useState<string>(
    String(currentYear)
  );
  const [agencyName, setAgencyName] = useState<string>(agencyPresets[0]);
  const [receiptNumber, setReceiptNumber] = useState('');
  const [portalAccountRef, setPortalAccountRef] = useState(
    isSimpel ? 'MHKN-SIMPEL-317402' : 'SKL-MHKN-JKS-019'
  );
  const [recordDate, setRecordDate] = useState(todayIso);
  const [submittedDate, setSubmittedDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(todayIso);
  const [status, setStatus] = useState<RecordStatus>('Selesai');
  const [pic, setPic] = useState(user.name);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderDaysBefore, setReminderDaysBefore] = useState<number>(21);
  const [complianceNotes, setComplianceNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);

  // Verification panel inside detail modal
  const [verifyStatus, setVerifyStatus] = useState<RecordStatus>('Selesai');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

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
      if (selectedRecord?.id === deleteTarget.id) setSelectedRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const platformRecords = useMemo(() => {
    return records
      .filter((r) =>
        isSimpel ? isEnvReportSimpelRecord(r) : isEnvReportSklRecord(r)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [records, isSimpel]);

  const summary = useMemo(
    () => computeEnvReportPlatformSummary(records, platform),
    [records, platform]
  );

  // Rentang tahun bersama: tahun pelaporan tertua (atau 2026) s.d. tahun berjalan + 10.
  const availableYears = useMemo(
    () =>
      buildYearOptions(
        platformRecords.map((r) => resolveEnvReportData(r).reportingYear)
      ),
    [platformRecords]
  );


  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return platformRecords.filter((r) => {
      const d = resolveEnvReportData(r);
      const rem = evaluateEnvReportReminder(r);
      if (filterYear !== 'ALL' && String(d.reportingYear) !== filterYear) {
        return false;
      }
      if (filterDocType !== 'ALL' && d.documentType !== filterDocType) {
        return false;
      }
      if (filterReminder !== 'ALL' && rem.reminderState !== filterReminder) {
        return false;
      }
      if (q) {
        const hay = [
          r.code,
          r.title,
          d.documentType,
          d.reportingPeriod,
          d.agencyName,
          d.receiptNumber || r.documentRef || '',
          r.pic,
          r.attachment?.fileName || '',
          d.complianceNotes || r.notes || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    platformRecords,
    searchQuery,
    filterYear,
    filterDocType,
    filterReminder,
  ]);

  // Saringan Bulan tampilan: bulan tanggal submit laporan (submittedDate),
  // jatuh kembali ke tanggal record. Tahun tetap memakai reportingYear dan
  // ekspor tetap memakai filteredRecords + filterYear seperti sebelumnya.
  const visibleRecords = useMemo(
    () =>
      filteredRecords.filter((r) => {
        const d = resolveEnvReportData(r);
        return matchesYearMonth(d.submittedDate || r.date, 'SEMUA', filterMonth);
      }),
    [filteredRecords, filterMonth]
  );

  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: catalogFlow('ling_laporan_lingkungan'),
      title: `Export Semua Data — Laporan Lingkungan ${platform}`,
      slug: `laporan-lingkungan-${platform.toLowerCase()}`,
      yearLabel: filterYear === 'ALL' ? 'semua' : filterYear,
      preparedBy: user.name,
      sheets: buildRecordSheets(filteredRecords),
    }, format);
  };

  const resetCreateForm = () => {
    setTitle('');
    setDocumentType(docTypes[0]);
    setReportingPeriod(`Semester II ${currentYear} (Jul–Des ${currentYear})`);
    setPeriodType('Semester (6 Bulanan)');
    setReportingYear(String(currentYear));
    setAgencyName(agencyPresets[0]);
    setReceiptNumber('');
    setPortalAccountRef(isSimpel ? 'MHKN-SIMPEL-317402' : 'SKL-MHKN-JKS-019');
    setRecordDate(todayIso);
    setSubmittedDate(todayIso);
    setDueDate(todayIso);
    setStatus('Selesai');
    setPic(user.name);
    setReminderEnabled(true);
    setReminderDaysBefore(21);
    setComplianceNotes('');
    setAttachment(null);
    setFormError(null);
  };

  const openCreateModal = () => {
    resetCreateForm();
    setCreateOpen(true);
  };

  const openExportReport = () => {
    const report = isSimpel
      ? buildEnvReportSimpelSummaryReport(records, user.name)
      : buildEnvReportSklSummaryReport(records, user.name);
    onOpenPrintReport(report);
  };

  const openDetail = (rec: HseRecord) => {
    setSelectedRecord(rec);
    setVerifyStatus(rec.status === 'Menunggu Verifikasi' ? 'Selesai' : rec.status);
    setVerifyNote(rec.verificationNote || '');
    setVerifyError(null);
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
    openRecordById: (recordId: string) => {
      const found = platformRecords.find((r) => r.id === recordId);
      if (found) openDetail(found);
    },
  }));

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setFormError('Format berkas harus PDF, JPG, PNG, atau WEBP.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError('Ukuran berkas melebihi batas maksimal 5 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormError(null);
        setAttachment({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          dataUrl: reader.result,
          uploadedAt: new Date().toISOString(),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanPeriod = reportingPeriod.trim();
    const cleanAgency = agencyName.trim();
    if (!cleanTitle) {
      setFormError(
        `Judul pelaporan ${isSimpel ? 'SIMPEL KLHK' : 'SKL'} wajib diisi.`
      );
      return;
    }
    if (!cleanPeriod) {
      setFormError('Periode pelaporan wajib diisi.');
      return;
    }
    if (!dueDate) {
      setFormError('Batas waktu pelaporan (Due Date) wajib diisi.');
      return;
    }

    const parsedYear = Math.min(
      2100,
      Math.max(2000, Number(reportingYear) || currentYear)
    );
    const isSubmitted = status === 'Selesai' || status === 'Sesuai';
    const envReportData: EnvReportRecordPayload = {
      platform,
      documentType,
      reportingPeriod: cleanPeriod,
      periodType,
      reportingYear: parsedYear,
      agencyName: cleanAgency || agencyPresets[0],
      receiptNumber: receiptNumber.trim() || undefined,
      submittedDate: isSubmitted
        ? submittedDate || recordDate
        : submittedDate || undefined,
      dueDate,
      portalAccountRef: portalAccountRef.trim() || undefined,
      complianceNotes: complianceNotes.trim() || undefined,
      reminderEnabled,
      reminderDaysBefore,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateRecord({
        moduleId: 'ling_laporan_lingkungan',
        subCategory: isSimpel ? 'lap_simpel' : 'lap_skl',
        title: cleanTitle,
        reportTitle: isSimpel
          ? `Bukti TTE SIMPEL KLHK — ${cleanPeriod}`
          : `Bukti Dokumen SKL — ${cleanPeriod}`,
        location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
        date: recordDate || todayIso,
        dueDate,
        status,
        riskLevel:
          status === 'Terlambat'
            ? 'Tinggi'
            : status === 'Selesai' || status === 'Sesuai'
              ? 'Rendah'
              : 'Sedang',
        pic: pic.trim() || user.name,
        documentRef: receiptNumber.trim() || undefined,
        notes:
          complianceNotes.trim() ||
          `${documentType} (${cleanPeriod})${receiptNumber.trim() ? ` · No. ${receiptNumber.trim()}` : ''}`,
        attachment: attachment ?? undefined,
        envReportData,
      });
      setCreateOpen(false);
      resetCreateForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan arsip pelaporan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriggerReminder = async (recordId: string) => {
    setRemindingId(recordId);
    setRemindFeedback(null);
    try {
      await onSendReminder(recordId);
      setRemindFeedback(
        'Notifikasi pengingat berhasil dikirim ke Pusat Notifikasi & unit terkait.'
      );
      setTimeout(() => setRemindFeedback(null), 4000);
    } catch (err) {
      setRemindFeedback(
        err instanceof Error ? err.message : 'Gagal mengirim pengingat.'
      );
    } finally {
      setRemindingId(null);
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setVerifying(true);
    setVerifyError(null);
    try {
      await onVerifyRecord(selectedRecord.id, verifyStatus, verifyNote.trim());
      setSelectedRecord((prev) =>
        prev
          ? {
              ...prev,
              status: verifyStatus,
              verificationNote: verifyNote.trim() || prev.verificationNote,
              verifiedBy: user.unit
                ? `${user.name} (${user.unit})`
                : `${user.name} (Admin HSE)`,
              verifiedAt: new Date().toISOString(),
            }
          : null
      );
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Gagal memperbarui verifikasi.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const reminderBadgeStyle = (state: EnvReportReminderState) => {
    if (state === 'Sudah di-Submit') {
      return 'border-emerald-300 bg-gradient-to-r from-emerald-100 to-teal-100 text-emerald-800 shadow-xs dark:border-emerald-700/70 dark:from-emerald-900/70 dark:to-teal-900/60 dark:text-emerald-200';
    }
    if (state === 'Terlambat Submit') {
      return 'border-rose-300 bg-gradient-to-r from-rose-100 to-red-100 text-rose-800 shadow-xs dark:border-rose-700/70 dark:from-rose-900/70 dark:to-red-900/60 dark:text-rose-200';
    }
    if (state === 'Segera Jatuh Tempo') {
      return 'border-amber-300 bg-gradient-to-r from-amber-100 to-orange-100 text-amber-800 shadow-xs dark:border-amber-700/70 dark:from-amber-900/70 dark:to-orange-900/60 dark:text-amber-200';
    }
    return 'border-sky-300 bg-gradient-to-r from-sky-100 to-indigo-100 text-[#0054A6] shadow-xs dark:border-sky-700/70 dark:from-sky-900/70 dark:to-indigo-900/60 dark:text-sky-200';
  };

  const reminderCardStyle = (state: EnvReportReminderState) => {
    if (state === 'Sudah di-Submit') {
      return 'border-emerald-200/90 border-t-emerald-500 bg-gradient-to-b from-emerald-50/95 via-white to-teal-50/45 dark:border-emerald-800/70 dark:border-t-emerald-400 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]';
    }
    if (state === 'Terlambat Submit') {
      return 'border-rose-200/90 border-t-rose-500 bg-gradient-to-b from-rose-50/95 via-white to-red-50/40 dark:border-rose-800/70 dark:border-t-rose-400 dark:from-rose-950/45 dark:via-[#25151D] dark:to-[#111C2E]';
    }
    if (state === 'Segera Jatuh Tempo') {
      return 'border-amber-200/90 border-t-amber-500 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 dark:border-amber-800/65 dark:border-t-amber-400 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]';
    }
    return 'border-sky-200/90 border-t-[#0284C7] bg-gradient-to-b from-sky-50/95 via-white to-indigo-50/40 dark:border-sky-800/70 dark:border-t-sky-400 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]';
  };

  const cardSurface =
    'border-slate-200/90 bg-white shadow-[0_12px_32px_-16px_rgba(0,84,166,0.16)] dark:border-slate-800 dark:bg-[#111C2E]';
  const inputSurface = isDark
    ? `bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 ${
        isSimpel
          ? 'focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20'
          : 'focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20'
      }`
    : `bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 ${
        isSimpel
          ? 'focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
          : 'focus:border-[#0284C7] focus:ring-2 focus:ring-sky-500/15'
      }`;

  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  return (
    <div className="space-y-5">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="overflow-hidden rounded-2xl border border-sky-200/90 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 shadow-[0_12px_32px_-16px_rgba(0,84,166,0.18)] dark:border-sky-800/70 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]" />
          <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
              {isSimpel ? 'Total Pelaporan SIMPEL' : 'Total Dokumen SKL'}
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm">
              <FileText className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            {isSimpel
              ? 'RKL-RPL / UKL-UPL / SIRAJA / Swapantau'
              : 'Surat Kelayakan & Tanda Terima SKL'}
          </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 shadow-[0_12px_32px_-16px_rgba(0,166,81,0.18)] dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400" />
          <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              {isSimpel ? 'Terbit TTE / Selesai' : 'Sudah di-Submit'}
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-bold text-[#008742] dark:text-emerald-400 tabular-nums">
              {summary.submittedCount}
            </p>
            <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
              ({summary.compliancePct}%)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            {summary.withReceiptCount} nomor {isSimpel ? 'TTE' : 'tanda terima'} tercatat
          </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-indigo-200/90 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 shadow-[0_12px_32px_-16px_rgba(79,70,229,0.18)] dark:border-indigo-800/70 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E]">
          <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-[#0054A6] to-[#00A651]" />
          <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              {isSimpel ? 'Berkas TTE Terunggah' : 'Dokumen Bukti Terunggah'}
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-[#003B73] text-white shadow-sm">
              <Paperclip className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {summary.withAttachmentCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {summary.total}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            Arsip digital PDF / pindaian resmi
          </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 shadow-[0_12px_32px_-16px_rgba(245,158,11,0.2)] dark:border-amber-800/65 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400" />
          <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Notifikasi Tenggat Aktif
            </span>
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                summary.overdueCount > 0
                  ? 'bg-gradient-to-br from-rose-500 to-red-600'
                  : summary.upcomingCount > 0
                    ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                    : 'bg-gradient-to-br from-emerald-500 to-teal-600'
              }`}
            >
              <BellRing className="h-4.5 w-4.5" />
            </span>
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.overdueCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : summary.upcomingCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#008742] dark:text-emerald-400'
            }`}
          >
            {summary.overdueCount + summary.upcomingCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            {summary.overdueCount} terlambat · {summary.upcomingCount} segera jatuh tempo
          </p>
          </div>
        </div>
      </div>

      {/* Reminder & Notification Strip ("Notifikasi seperti biasa") */}
      <div className={`overflow-hidden rounded-2xl border ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-sm backdrop-blur-xs">
              <Bell className="h-4.5 w-4.5" />
            </div>
            <h3 className="font-display text-sm font-bold text-white">
              Notifikasi &amp; Pengingat Jadwal Pelaporan{' '}
              {isSimpel ? 'SIMPEL (KLHK)' : 'SKL'}
            </h3>
          </div>

          {remindFeedback && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white shadow-xs backdrop-blur-xs">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {remindFeedback}
            </span>
          )}
        </div>

        <div className="p-5">

        {summary.reminders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-300 bg-gradient-to-r from-sky-50/90 via-white to-emerald-50/90 py-4 text-center text-xs text-slate-600 dark:border-sky-800/70 dark:from-sky-950/50 dark:via-[#111C2E] dark:to-emerald-950/50 dark:text-slate-300">
            Belum ada jadwal pelaporan {isSimpel ? 'SIMPEL KLHK' : 'SKL'} yang dicatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {summary.reminders.map((rem) => {
              const targetRec = platformRecords.find((r) => r.id === rem.id);
              const isSending = remindingId === rem.id;
              return (
                <div
                  key={rem.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border border-t-4 p-3.5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md ${reminderCardStyle(
                    rem.reminderState
                  )}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs font-bold ${
                          isSimpel
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-[#0054A6] dark:text-sky-300'
                        }`}
                      >
                        {rem.code}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${reminderBadgeStyle(
                          rem.reminderState
                        )}`}
                      >
                        {rem.reminderState === 'Sudah di-Submit' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : rem.reminderState === 'Terlambat Submit' ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {rem.reminderState}
                      </span>
                    </div>

                    <p className="text-xs font-semibold mt-1.5 line-clamp-2">
                      {rem.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Periode: {rem.reportingPeriod}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                      Batas Submit: {rem.dueDate}{' '}
                      {rem.reminderState !== 'Sudah di-Submit' &&
                        (rem.daysDelta < 0
                          ? `(lewat ${Math.abs(rem.daysDelta)} hari)`
                          : `(${rem.daysDelta} hari lagi)`)}
                    </p>
                    {rem.receiptNumber && (
                      <p className="text-[11px] text-[#0054A6] dark:text-sky-400 mt-1 font-mono truncate">
                        {isSimpel ? 'No. TTE' : 'No. Tanda Terima'}:{' '}
                        {rem.receiptNumber}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {targetRec && (
                      <span className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => openDetail(targetRec)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Lihat Arsip
                        </button>
                        {onDeleteRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(targetRec);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => handleTriggerReminder(rem.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                        rem.reminderState === 'Sudah di-Submit'
                          ? isDark
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200'
                          : 'bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#008E62] text-white shadow-sm hover:from-[#004182] hover:via-[#0369A1] hover:to-[#007A55]'
                      }`}
                    >
                      {isSending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      Kirim Pengingat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>

      {/* Filter & Archive Rekapitulasi Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-4 py-4 text-white">
          <h3 className="font-display text-sm font-bold text-white">
            Rekapitulasi &amp; Arsip Bukti Dokumen{' '}
            {isSimpel ? 'SIMPEL (KLHK)' : 'SKL'}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <ExportAllButton
              onExport={handleExportAllData}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25 disabled:cursor-wait disabled:opacity-60"
            />
            <button
              type="button"
              onClick={openExportReport}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export Rekap {platform}
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 text-xs font-semibold text-white shadow-sm transition-all hover:from-amber-400 hover:to-orange-400"
            >
              <Plus className="h-3.5 w-3.5" />
              {isSimpel ? 'Input & Unggah TTE' : 'Input & Unggah SKL'}
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 gap-2.5 border-b border-sky-100 bg-gradient-to-r from-sky-50/95 via-white to-emerald-50/90 px-4 py-3 dark:border-slate-800 dark:from-[#0C2038] dark:via-[#0B2532] dark:to-[#0A2622] sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cari kode, periode, no. ${isSimpel ? 'TTE' : 'tanda terima'}...`}
              className={`w-full h-9 pl-8 pr-3 rounded-lg border text-xs outline-none transition-colors ${inputSurface}`}
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              aria-label="Filter Tahun Pelaporan"
              className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Tahun</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <MonthSelect
              id={`env-report-${platform.toLowerCase()}-month-filter`}
              value={filterMonth}
              onChange={setFilterMonth}
              className="w-full"
              selectClassName={`h-9 px-2.5 rounded-lg border text-xs outline-none flex-1 min-w-0 ${inputSurface}`}
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={filterDocType}
              onChange={(e) => setFilterDocType(e.target.value)}
              aria-label="Filter Jenis Dokumen"
              className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Jenis Dokumen</option>
              {docTypes.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
            <select
              value={filterReminder}
              onChange={(e) => setFilterReminder(e.target.value)}
              aria-label="Filter Status Pengingat"
              className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Status Notifikasi</option>
              <option value="Sudah di-Submit">Sudah di-Submit</option>
              <option value="Segera Jatuh Tempo">Segera Jatuh Tempo</option>
              <option value="Terlambat Submit">Terlambat Submit</option>
              <option value="Terjadwal">Terjadwal</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isSimpel ? 'bg-emerald-500' : 'bg-[#0284C7]'
            }`}
          />
          Menampilkan {visibleRecords.length} dari {filteredRecords.length} data
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] text-white">
                <th className="py-3 px-4 font-bold">Kode &amp; Judul Arsip</th>
                <th className="py-3 px-3 font-bold">Periode &amp; Jenis</th>
                <th className="py-3 px-3 font-bold">Instansi Tujuan</th>
                <th className="py-3 px-3 font-bold">
                  {isSimpel ? 'No. TTE & Submit' : 'No. Tanda Terima & Submit'}
                </th>
                <th className="py-3 px-3 font-bold">Tenggat &amp; Notifikasi</th>
                <th className="py-3 px-3 font-bold">Berkas Bukti</th>
                <th className="py-3 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark
                  ? 'divide-y divide-slate-800/80'
                  : 'divide-y divide-slate-100'
              }
            >
              {visibleRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-slate-500 dark:text-slate-400"
                  >
                    Tidak ada arsip dokumen {isSimpel ? 'SIMPEL KLHK' : 'SKL'} yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                visibleRecords.map((rec) => {
                  const d = resolveEnvReportData(rec);
                  const rem = evaluateEnvReportReminder(rec);
                  const receipt = d.receiptNumber || rec.documentRef;
                  return (
                    <tr
                      key={rec.id}
                      className={
                        isSimpel
                          ? 'transition-colors hover:bg-emerald-50/80 dark:hover:bg-emerald-950/30'
                          : 'transition-colors hover:bg-sky-50/80 dark:hover:bg-sky-950/30'
                      }
                    >
                      <td className="py-3 px-4 align-top max-w-[260px]">
                        <div className="font-mono text-[11px] font-bold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 line-clamp-2">
                          {rec.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          PIC: {rec.pic}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold">{d.reportingPeriod}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {d.documentType}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Siklus: {d.periodType}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top max-w-[200px]">
                        <div className="text-slate-700 dark:text-slate-300">
                          {d.agencyName}
                        </div>
                        {d.portalAccountRef && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            Akun: {d.portalAccountRef}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        {receipt ? (
                          <div className="font-mono text-[11px] font-semibold text-[#008742] dark:text-emerald-400">
                            {receipt}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic">
                            Belum tercatat
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          Submit: {d.submittedDate || '-'}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${reminderBadgeStyle(
                            rem.reminderState
                          )}`}
                        >
                          {rem.reminderState}
                        </span>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                          Batas: {rem.dueDate}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Status: {rec.status}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        {rec.attachment ? (
                          <button
                            type="button"
                            onClick={() => openDetail(rec)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer text-left"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 shrink-0 text-[#00A651]" />
                            <span className="truncate max-w-[140px]">
                              {rec.attachment.fileName}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            Belum diunggah
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(rec)}
                            title="Lihat Detail & Lampiran"
                            className="cursor-pointer rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-[#0054A6] transition-colors hover:border-[#0284C7] hover:bg-sky-100 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleEnvReportDetail(rec, user.name)
                              )
                            }
                            title="Cetak / Export Bukti Arsip"
                            className="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 transition-colors hover:border-indigo-500 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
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
                              title="Hapus Data Laporan"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold cursor-pointer transition-colors"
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

      {/* Create & Upload Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${
              isDark
                ? 'border-slate-700 bg-[#111C2E] text-slate-100'
                : 'border-sky-200/90 bg-white text-slate-900'
            }`}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-5 py-4 text-white shadow-sm">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-100/90">
                  Bukti Dokumen · {isSimpel ? 'SIMPEL (KLHK)' : 'SKL'}
                </div>
                <h2 className="mt-0.5 text-base font-extrabold text-white">
                  {isSimpel
                    ? 'Input & Unggah Bukti TTE SIMPEL KLHK'
                    : 'Input & Unggah Dokumen / Tanda Terima SKL'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer rounded-lg border border-white/25 bg-white/15 p-1.5 text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-medium">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">
                  Judul Pelaporan / Arsip Dokumen *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isSimpel
                      ? 'Contoh: Pelaporan Semester II RKL-RPL / UKL-UPL 2026 via SIMPEL KLHK'
                      : 'Contoh: Tanda Terima Pelaporan Dokumen SKL Semester II 2026'
                  }
                  className={`w-full h-9 px-3 rounded-lg border outline-none ${inputSurface}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Jenis Dokumen {platform} *
                  </label>
                  <select
                    value={documentType}
                    onChange={(e) =>
                      setDocumentType(e.target.value as EnvReportDocumentType)
                    }
                    className={`w-full h-9 px-2.5 rounded-lg border outline-none ${inputSurface}`}
                  >
                    {docTypes.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    Siklus Pelaporan *
                  </label>
                  <select
                    value={periodType}
                    onChange={(e) =>
                      setPeriodType(e.target.value as EnvReportPeriodType)
                    }
                    className={`w-full h-9 px-2.5 rounded-lg border outline-none ${inputSurface}`}
                  >
                    {ENV_REPORT_PERIOD_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Periode Pelaporan *
                  </label>
                  <input
                    type="text"
                    required
                    value={reportingPeriod}
                    onChange={(e) => setReportingPeriod(e.target.value)}
                    placeholder="Semester II 2026 (Jul–Des 2026)"
                    className={`w-full h-9 px-3 rounded-lg border outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tahun *</label>
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    value={reportingYear}
                    onChange={(e) => setReportingYear(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border outline-none font-mono ${inputSurface}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Instansi / Regulator Tujuan *
                  </label>
                  <input
                    type="text"
                    list={`env-agency-list-${platform}`}
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border outline-none ${inputSurface}`}
                  />
                  <datalist id={`env-agency-list-${platform}`}>
                    {agencyPresets.map((ag) => (
                      <option key={ag} value={ag} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    {isSimpel
                      ? 'Nomor Tanda Terima Elektronik (TTE)'
                      : 'Nomor Tanda Terima / Registrasi SKL'}
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
                    placeholder={
                      isSimpel
                        ? 'Contoh: TTE-SIMPEL-KLHK-2026-09841'
                        : 'Contoh: TT-SKL-DLH-DKI-2026-0921'
                    }
                    className={`w-full h-9 px-3 rounded-lg border outline-none font-mono ${inputSurface}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Tanggal Submit Aktual
                  </label>
                  <input
                    type="date"
                    value={submittedDate}
                    onChange={(e) => setSubmittedDate(e.target.value)}
                    className={`w-full h-9 px-2.5 rounded-lg border outline-none font-mono ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Batas Waktu (Due Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full h-9 px-2.5 rounded-lg border outline-none font-mono ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Status Pelaporan *
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as RecordStatus)}
                    className={`w-full h-9 px-2.5 rounded-lg border outline-none ${inputSurface}`}
                  >
                    <option value="Selesai">Selesai (Sudah Submit)</option>
                    <option value="Sesuai">Sesuai (Terverifikasi)</option>
                    <option value="Dalam Proses">Dalam Proses</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Terlambat">Terlambat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    ID Akun / Referensi Portal
                  </label>
                  <input
                    type="text"
                    value={portalAccountRef}
                    onChange={(e) => setPortalAccountRef(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border outline-none font-mono ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    PIC Pelaporan *
                  </label>
                  <input
                    type="text"
                    required
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              {/* Reminder Notification Settings */}
              <div className="rounded-xl border border-amber-200/90 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 p-3.5 dark:border-amber-800/65 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reminderEnabled}
                      onChange={(e) => setReminderEnabled(e.target.checked)}
                      className="rounded border-amber-300 text-amber-600"
                    />
                    <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    Aktifkan Notifikasi Pengingat Jatuh Tempo
                  </label>
                  {reminderEnabled && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        Ingatkan mulai:
                      </span>
                      <select
                        value={reminderDaysBefore}
                        onChange={(e) =>
                          setReminderDaysBefore(Number(e.target.value) || 21)
                        }
                        className={`h-8 px-2 rounded-lg border text-xs outline-none ${inputSurface}`}
                      >
                        <option value={7}>H-7 hari</option>
                        <option value={14}>H-14 hari</option>
                        <option value={21}>H-21 hari</option>
                        <option value={30}>H-30 hari</option>
                      </select>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Setiap input pelaporan baru dan pengingat jatuh tempo otomatis memunculkan notifikasi pada Pusat Notifikasi &amp; badge sidebar portal HSE.
                </p>
              </div>

              {/* Upload Evidence File */}
              <div>
                <label className="block font-semibold mb-1">
                  {isSimpel
                    ? 'Unggah Bukti Tanda Terima Elektronik (TTE SIMPEL)'
                    : 'Unggah Dokumen / Tanda Terima SKL'}
                </label>
                <div
                  className={`rounded-xl border border-dashed p-3.5 ${
                    isSimpel
                      ? 'border-emerald-300 bg-gradient-to-b from-emerald-50/95 via-white to-teal-50/45 dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]'
                      : 'border-sky-300 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:border-sky-800/70 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]'
                  }`}
                >
                  {attachment ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileCheck2 className="w-5 h-5 text-[#00A651] shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold truncate">
                            {attachment.fileName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {attachment.mimeType} ·{' '}
                            {formatFileSize(attachment.sizeBytes)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="text-rose-600 hover:underline text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center py-2 cursor-pointer text-center">
                      <Upload
                        className={`mb-1 h-5 w-5 ${
                          isSimpel
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : 'text-[#0054A6] dark:text-sky-300'
                        }`}
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Klik untuk unggah berkas PDF / Scan Gambar
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5">
                        Format: PDF, JPG, PNG, WEBP · Maksimal 5 MB
                      </span>
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Catatan Kepatuhan &amp; Ringkasan Lampiran
                </label>
                <textarea
                  rows={3}
                  value={complianceNotes}
                  onChange={(e) => setComplianceNotes(e.target.value)}
                  placeholder="Ringkasan hasil uji yang dilampirkan (IPAL, Limbah B3, Udara Ambien/Kebisingan) atau catatan verifikasi instansi..."
                  className={`w-full p-3 rounded-lg border outline-none resize-y ${inputSurface}`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-xl border font-semibold cursor-pointer ${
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
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 font-semibold text-white shadow-sm transition-all hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Simpan &amp; Arsipkan Bukti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail, Preview & Verification Modal */}
      {selectedRecord && (() => {
        const d = resolveEnvReportData(selectedRecord);
        const rem = evaluateEnvReportReminder(selectedRecord);
        const isImg = selectedRecord.attachment?.mimeType.startsWith('image/');
        const isPdf = selectedRecord.attachment?.mimeType === 'application/pdf';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${
                isDark
                  ? 'border-slate-700 bg-[#111C2E] text-slate-100'
                  : 'border-sky-200/90 bg-white text-slate-900'
              }`}
            >
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-5 py-4 text-white shadow-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-white/25 bg-white/15 px-2 py-0.5 font-mono text-xs font-bold text-white shadow-xs backdrop-blur-xs">
                      {selectedRecord.code}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${reminderBadgeStyle(
                        rem.reminderState
                      )}`}
                    >
                      {rem.reminderState}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-extrabold text-white">
                    {selectedRecord.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="cursor-pointer rounded-lg border border-white/25 bg-white/15 p-1.5 text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 p-3 dark:border-sky-800/70 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
                      Platform &amp; Jenis Dokumen
                    </p>
                    <p className="font-semibold mt-1">{d.documentType}</p>
                    <p className="text-slate-500 mt-0.5">
                      {d.reportingPeriod} · {d.periodType}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 p-3 dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {d.platform === 'SIMPEL'
                        ? 'Nomor TTE (SIMPEL KLHK)'
                        : 'Nomor Tanda Terima SKL'}
                    </p>
                    <p className="font-mono font-bold text-[#008742] dark:text-emerald-400 mt-1">
                      {d.receiptNumber || selectedRecord.documentRef || 'Belum dicatat'}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      Instansi: {d.agencyName}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200/90 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 p-3 dark:border-amber-800/65 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Tanggal Submit &amp; Batas Waktu
                    </p>
                    <p className="font-mono mt-1">
                      Submit: {d.submittedDate || 'Belum di-submit'}
                    </p>
                    <p className="font-mono text-slate-500 mt-0.5">
                      Batas Waktu: {rem.dueDate}
                    </p>
                  </div>

                  <div className="rounded-xl border border-indigo-200/90 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 p-3 dark:border-indigo-800/70 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      PIC &amp; Verifikasi
                    </p>
                    <p className="font-semibold mt-1">
                      {selectedRecord.pic} ({selectedRecord.assigneeUnit})
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {selectedRecord.verifiedBy
                        ? `Terverifikasi oleh ${selectedRecord.verifiedBy}`
                        : `Status: ${selectedRecord.status}`}
                    </p>
                  </div>
                </div>

                {(d.complianceNotes || selectedRecord.notes) && (
                  <div className="rounded-xl border border-sky-200/90 bg-gradient-to-r from-sky-50/90 via-teal-50/70 to-emerald-50/90 p-3.5 dark:border-teal-800/60 dark:from-[#0C2038] dark:via-[#0B2532] dark:to-[#0A2622]">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#0054A6] dark:text-sky-300">
                      Catatan Kepatuhan
                    </p>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {d.complianceNotes || selectedRecord.notes}
                    </p>
                  </div>
                )}

                {/* Attachment Preview / Download */}
                <div className="rounded-xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 p-3.5 dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {d.platform === 'SIMPEL'
                        ? 'Lampiran Bukti Tanda Terima Elektronik (TTE)'
                        : 'Lampiran Dokumen / Tanda Terima SKL'}
                    </p>
                    {selectedRecord.attachment && (
                      <a
                        href={selectedRecord.attachment.dataUrl}
                        download={selectedRecord.attachment.fileName}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh Berkas
                      </a>
                    )}
                  </div>

                  {selectedRecord.attachment ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <FileCheck2 className="w-4 h-4 text-[#00A651]" />
                        <span>{selectedRecord.attachment.fileName}</span>
                        <span className="text-slate-400 font-normal">
                          ({formatFileSize(selectedRecord.attachment.sizeBytes)})
                        </span>
                      </div>
                      {isImg && (
                        <img
                          src={selectedRecord.attachment.dataUrl}
                          alt={selectedRecord.attachment.fileName}
                          className="max-h-72 rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white"
                        />
                      )}
                      {isPdf && (
                        <iframe
                          title={selectedRecord.attachment.fileName}
                          src={selectedRecord.attachment.dataUrl}
                          className="w-full h-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                        />
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-500 italic">
                      Belum ada berkas PDF/scan yang dilampirkan pada arsip ini.
                    </p>
                  )}
                </div>

                {/* Action Row: Send Reminder + Print Evidence */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={remindingId === selectedRecord.id}
                    onClick={() => handleTriggerReminder(selectedRecord.id)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#008E62] px-3.5 font-semibold text-white shadow-sm transition-all hover:from-[#004182] hover:via-[#0369A1] hover:to-[#007A55] disabled:opacity-60"
                  >
                    {remindingId === selectedRecord.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <BellRing className="w-3.5 h-3.5" />
                    )}
                    Kirim Notifikasi Pengingat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(
                        buildSingleEnvReportDetail(selectedRecord, user.name)
                      )
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 font-semibold text-indigo-700 transition-colors hover:border-indigo-500 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Cetak / Export Bukti Arsip
                  </button>
                </div>

                {/* Admin / Verifikator Verification Panel */}
                {canVerify && (
                  <form
                    onSubmit={handleVerifySubmit}
                    className="space-y-3 rounded-xl border border-indigo-200/90 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 p-4 dark:border-indigo-800/70 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E]"
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-[#003B73] text-white shadow-sm">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      Verifikasi Status Pelaporan (Admin / Verifikator)
                    </div>
                    {verifyError && (
                      <p className="text-rose-600 dark:text-rose-400">
                        {verifyError}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select
                        value={verifyStatus}
                        onChange={(e) =>
                          setVerifyStatus(e.target.value as RecordStatus)
                        }
                        className={`h-9 px-2.5 rounded-lg border outline-none ${inputSurface}`}
                      >
                        <option value="Selesai">Selesai</option>
                        <option value="Sesuai">Sesuai</option>
                        <option value="Dalam Proses">Dalam Proses</option>
                        <option value="Perlu Tindak Lanjut">
                          Perlu Tindak Lanjut
                        </option>
                        <option value="Terlambat">Terlambat</option>
                      </select>
                      <input
                        type="text"
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Catatan verifikasi kelengkapan dokumen/TTE..."
                        className={`sm:col-span-2 h-9 px-3 rounded-lg border outline-none ${inputSurface}`}
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={verifying}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 font-semibold text-white shadow-sm transition-all hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60"
                      >
                        {verifying && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        Simpan Verifikasi
                      </button>
                    </div>
                  </form>
                )}

                {onDeleteRecord && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(selectedRecord);
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Data Ini
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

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
