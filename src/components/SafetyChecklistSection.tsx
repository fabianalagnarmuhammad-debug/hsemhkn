import { ChecklistDocumentationPhotos, ChecklistDocumentationGallery } from './ChecklistDocumentationPhotos';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';
import type { ChecklistDocumentationPhoto } from '../types/hse';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import { DataVerificationControl } from './DataVerificationControl';
import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
import {
  AlertTriangle,
  BriefcaseMedical,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  MapPin,
  Paperclip,
  Plus,
  Search,
  Store,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  FIRST_AID_BOX_TYPES,
  INSPEKSI_TENANT_ITEMS,
  INSPEKSI_TENANT_SUBCATEGORY,
  KOTAK_P3K_ITEMS,
  KOTAK_P3K_SUBCATEGORY,
  RONDE_FASILITAS_ITEMS,
  RONDE_FASILITAS_SUBCATEGORY,
  SAFETY_LOCATIONS,
  computeSafetyChecklistScore,
  createChecklistFromTemplate,
  evaluateP3kExpiryStatus,
  isInspeksiTenantRecord,
  isKotakP3kRecord,
  isRondeFasilitasRecord,
  type FirstAidBoxType,
  type SafetyChecklistTemplateItem,
} from '../data/workSafetyConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildFirstAidKitReport,
  buildSafetyChecklistRekapReport,
  buildSingleSafetyChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';

export type SafetyChecklistMode = 'ronde_fasilitas' | 'inspeksi_tenant' | 'kotak_p3k';

export interface SafetyChecklistSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface SafetyChecklistSectionProps {
  mode: SafetyChecklistMode;
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function formatDateId(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

interface ModeMetadata {
  title: string;
  shortTitle: string;
  subtitle: string;
  subCategory: string;
  slug: string;
  ctaLabel: string;
  template: SafetyChecklistTemplateItem[];
  subjectLabel: string;
  subjectPlaceholder: string;
  defaultLocation: string;
}

const MODE_CONFIG: Record<SafetyChecklistMode, ModeMetadata> = {
  ronde_fasilitas: {
    title: 'Ronde Fasilitas — Checklist Inspeksi Keselamatan',
    shortTitle: 'Ronde Fasilitas',
    subtitle:
      'Patroli dan inspeksi rutin kondisi fasilitas fisik rumah sakit (lantai, pencahayaan, handrail, panel listrik, gas medis, jalur evakuasi, dan housekeeping).',
    subCategory: RONDE_FASILITAS_SUBCATEGORY,
    slug: 'ronde-fasilitas-keselamatan',
    ctaLabel: 'Input Ronde Fasilitas',
    template: RONDE_FASILITAS_ITEMS,
    subjectLabel: 'Area / Zona Patroli',
    subjectPlaceholder: 'Contoh: Ronde Lantai 1–3 (IGD, Lobi & Poliklinik)',
    defaultLocation: 'Lobi Utama & Registrasi Lantai 1',
  },
  inspeksi_tenant: {
    title: 'Inspeksi Tenant / Penyewa Lahan',
    shortTitle: 'Inspeksi Tenant',
    subtitle:
      'Pemantauan keselamatan listrik, peralatan masak/gas, APAR tenant, grease trap, pemilahan sampah, higiene, KDM, dan ketertiban koridor penyewa lahan RS.',
    subCategory: INSPEKSI_TENANT_SUBCATEGORY,
    slug: 'inspeksi-tenant-penyewa-lahan',
    ctaLabel: 'Input Inspeksi Tenant',
    template: INSPEKSI_TENANT_ITEMS,
    subjectLabel: 'Nama Tenant & PIC Tenant',
    subjectPlaceholder: 'Contoh: Kafetaria Lower Ground (Booth 1) · PIC: Hendra',
    defaultLocation: 'Area Tenant & Kafetaria Lower Ground',
  },
  kotak_p3k: {
    title: 'Checklist Kotak P3K — Inventaris, Kelengkapan & Kedaluwarsa',
    shortTitle: 'Checklist Kotak P3K',
    subtitle:
      'Inventarisasi dan inspeksi berkala kelengkapan isi Kotak P3K sesuai Permenaker No. 15/2008 serta pemantauan masa kedaluwarsa obat/alkes di setiap unit.',
    subCategory: KOTAK_P3K_SUBCATEGORY,
    slug: 'checklist-kotak-p3k',
    ctaLabel: 'Input Checklist P3K',
    template: KOTAK_P3K_ITEMS,
    subjectLabel: 'Kode Box & Penanggung Jawab Unit',
    subjectPlaceholder: 'Contoh: MHKN-P3K-03 · PJ: Koordinator Unit IGD',
    defaultLocation: 'IGD Lantai 1',
  },
};

export const SafetyChecklistSection = forwardRef<
  SafetyChecklistSectionHandle,
  SafetyChecklistSectionProps
>(function SafetyChecklistSection(
  { mode, user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const meta = MODE_CONFIG[mode];

  const scopedRecords = useMemo(() => {
    const matcher =
      mode === 'ronde_fasilitas'
        ? isRondeFasilitasRecord
        : mode === 'inspeksi_tenant'
          ? isInspeksiTenantRecord
          : isKotakP3kRecord;
    return records
      .filter(matcher)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [records, mode]);

  const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState(meta.defaultLocation);
  const [subjectInfo, setSubjectInfo] = useState('');
  const [boxType, setBoxType] = useState<FirstAidBoxType>('Tipe B (26–50 Pekerja)');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('2027-06-30');
  const [pic, setPic] = useState(user.name);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createChecklistFromTemplate(meta.template, true)
  );
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [documentationPhotos, setDocumentationPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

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

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.location,
        rec.pic,
        rec.rcaSummary ?? '',
        rec.documentRef ?? '',
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scopedRecords, statusFilter, searchQuery]);

  // Saringan Tahun+Bulan hanya menyaring daftar yang terlihat; KPI dan
  // Export Rekap tetap memakai cakupan filteredRecords/scopedRecords.
  const ym = useYearMonthFilter(filteredRecords, (r) => r.date || r.createdAt);

  const openCreateModal = () => {
    setTitle('');
    setLocation(meta.defaultLocation);
    setSubjectInfo('');
    setBoxType('Tipe B (26–50 Pekerja)');
    setDate(new Date().toISOString().slice(0, 10));
    setExpiryDate('2027-06-30');
    setPic(user.name);
    setNotes('');
    setChecklist(createChecklistFromTemplate(meta.template, true));
    setAttachment(undefined);
    setDocumentationPhotos([]);
    setFormError('');
    setFormOpen(true);
  };

  const openExportReport = () => {
    if (mode === 'kotak_p3k') {
      onOpenPrintReport(buildFirstAidKitReport(filteredRecords, user.name));
      return;
    }
    onOpenPrintReport(
      buildSafetyChecklistRekapReport(meta.title, meta.slug, filteredRecords, user.name)
    );
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
  }));

  const handleAttachmentChange = (file?: File) => {
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFormError('Ukuran file lampiran maksimal 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataUrl: reader.result,
          uploadedAt: new Date().toISOString(),
        });
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const formScore = useMemo(() => computeSafetyChecklistScore(checklist), [checklist]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      setFormError('Lokasi / unit inspeksi wajib diisi.');
      return;
    }
    const pengisiError = validatePengisiSigner(pengisi, user);
    if (pengisiError) {
      setFormError(pengisiError);
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const hasFindings = formScore.findings.length > 0;
      const expCheck = mode === 'kotak_p3k' ? evaluateP3kExpiryStatus(expiryDate) : null;
      const needsAction =
        hasFindings || expCheck?.status === 'EXPIRED' || expCheck?.status === 'EXPIRING_SOON';

      const computedTitle =
        title.trim() ||
        (mode === 'kotak_p3k'
          ? `Checklist Kotak P3K ${location.trim()}`
          : mode === 'inspeksi_tenant'
            ? `Inspeksi Tenant — ${subjectInfo.trim() || location.trim()}`
            : `Ronde Fasilitas Keselamatan — ${location.trim()}`);

      await onCreateRecord({
        moduleId: 'k3_keselamatan_kerja',
        subCategory: meta.subCategory,
        title: computedTitle,
        reportTitle: `${meta.shortTitle} — ${computedTitle}`,
        location: location.trim(),
        date,
        dueDate: mode === 'kotak_p3k' ? expiryDate || undefined : undefined,
        pic: pic.trim() || user.name,
        riskLevel: needsAction ? 'Sedang' : 'Rendah',
        status: needsAction ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: mode === 'kotak_p3k' ? boxType : undefined,
        rcaSummary: subjectInfo.trim() || undefined,
        checklist: checklist.map((c) => ({
          id: c.id,
          label: c.label,
          checked: c.checked,
          note: c.note?.trim() || undefined,
        })),
        notes:
          notes.trim() ||
          (hasFindings
            ? `Ditemukan ${formScore.findings.length} indikator belum sesuai pada ${location.trim()}.`
            : `Seluruh ${formScore.total} indikator ${meta.shortTitle} terpenuhi 100%.`),
        attachment,
        documentationPhotos,
        pengisi: normalizePengisiSigner(pengisi, user),
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan lembar checklist.');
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

  const kpis = useMemo(() => {
    const total = scopedRecords.length;
    const compliant = scopedRecords.filter(
      (r) => r.status === 'Sesuai' || r.status === 'Selesai'
    ).length;
    const findingsCount = scopedRecords.filter((r) => r.status === 'Perlu Tindak Lanjut').length;
    const expWarningCount =
      mode === 'kotak_p3k'
        ? scopedRecords.filter((r) => {
            const st = evaluateP3kExpiryStatus(r.dueDate).status;
            return st === 'EXPIRED' || st === 'EXPIRING_SOON';
          }).length
        : 0;
    const avgPct =
      total > 0
        ? Math.round(
            scopedRecords.reduce((acc, r) => acc + computeSafetyChecklistScore(r.checklist).pct, 0) /
              total
          )
        : 100;
    return { total, compliant, findingsCount, expWarningCount, avgPct };
  }, [scopedRecords, mode]);

  const cardSurface = isDark
    ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
    : 'bg-white border-[#DCE7F3] text-slate-900';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  const BannerIcon =
    mode === 'kotak_p3k'
      ? BriefcaseMedical
      : mode === 'inspeksi_tenant'
        ? Store
        : ClipboardCheck;

  return (
    <div className="space-y-4">
      {/* Intro Banner */}
      <div
        className={`rounded-xl border px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
            <BannerIcon className="w-4 h-4 shrink-0" />
            <span>{meta.title}</span>
          </div>
          <p className={`text-xs leading-relaxed max-w-3xl ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {meta.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openExportReport}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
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
            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{meta.ctaLabel}</span>
          </button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>
            {mode === 'kotak_p3k' ? 'Total Kotak P3K Terinspeksi' : `Total Lembar ${meta.shortTitle}`}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">{kpis.total}</span>
            <span className={`text-xs ${subtleText}`}>
              {kpis.compliant} sesuai standar
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Rata-rata Kepatuhan Checklist</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {kpis.avgPct}%
            </span>
            <span className={`text-xs ${subtleText}`}>
              {meta.template.length} indikator per pemeriksaan
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>
            {mode === 'kotak_p3k' ? 'Peringatan Kedaluwarsa ≤ 90 Hari' : 'Temuan Perlu Tindak Lanjut'}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                (mode === 'kotak_p3k' ? kpis.expWarningCount : kpis.findingsCount) > 0
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-[#0054A6] dark:text-sky-300'
              }`}
            >
              {mode === 'kotak_p3k' ? kpis.expWarningCount : kpis.findingsCount}
            </span>
            <span className={`text-xs ${subtleText}`}>
              {mode === 'kotak_p3k'
                ? 'Perlu penggantian obat/alkes'
                : 'Menunggu penyelesaian perbaikan'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 ${cardSurface}`}>
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Cari kode, lokasi, petugas, atau catatan ${meta.shortTitle}...`}
            className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
          aria-label="Filter status checklist"
          className={`h-9 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
        >
          <option value="ALL">Semua Status</option>
          <option value="Sesuai">Sesuai</option>
          <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
          <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
          <option value="Selesai">Selesai</option>
        </select>

        <YearMonthFilter
          idPrefix={`safety-checklist-${mode}`}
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

      {/* Table */}
      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px] text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                    : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                }`}
              >
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Lokasi &amp; Identitas</th>
                {mode === 'kotak_p3k' && <th className="py-3 px-3">Tipe &amp; Masa Kedaluwarsa</th>}
                <th className="py-3 px-3">Kepatuhan</th>
                <th className="py-3 px-3">Petugas</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={mode === 'kotak_p3k' ? 8 : 7} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      Belum ada data {meta.shortTitle}.
                    </p>
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const score = computeSafetyChecklistScore(rec.checklist);
                  const expiry = mode === 'kotak_p3k' ? evaluateP3kExpiryStatus(rec.dueDate) : null;
                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {formatDateId(rec.date)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{rec.title}</div>
                        <div className={`text-[11px] mt-0.5 flex items-center gap-1 ${subtleText}`}>
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{rec.location}</span>
                        </div>
                        {rec.rcaSummary && (
                          <div className={`text-[11px] mt-0.5 ${subtleText}`}>{rec.rcaSummary}</div>
                        )}
                      </td>
                      {mode === 'kotak_p3k' && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-medium text-[#0054A6] dark:text-sky-300">
                            {rec.documentRef || 'Tipe B (26–50 Pekerja)'}
                          </div>
                          <div className="flex items-center gap-1 mt-0.5 font-mono text-[11px] tabular-nums">
                            <CalendarClock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>Exp: {formatDateId(rec.dueDate)}</span>
                            {expiry && expiry.status !== 'UNKNOWN' && (
                              <span
                                className={`font-sans font-semibold ml-1 ${
                                  expiry.status === 'EXPIRED'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : expiry.status === 'EXPIRING_SOON'
                                      ? 'text-amber-600 dark:text-amber-300'
                                      : 'text-[#00A651] dark:text-emerald-400'
                                }`}
                              >
                                · {expiry.label}
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {score.total > 0 ? (
                          <span
                            className={`font-semibold ${
                              score.pct === 100
                                ? 'text-[#00A651] dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {score.passed}/{score.total} ({score.pct}%)
                          </span>
                        ) : (
                          <span className={subtleText}>Tercatat</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{rec.pic}</td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            rec.status === 'Sesuai' || rec.status === 'Selesai'
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : rec.status === 'Perlu Tindak Lanjut'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-[#0054A6] dark:text-sky-300'
                          }
                        >
                          {rec.status}
                        </span>
                        <div className="mt-1">
                          <DataVerificationControl dataKind="record" dataId={rec.id} user={user} compact />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleSafetyChecklistReport(meta.title, rec, user.name)
                              )
                            }
                            aria-label={`Export checklist ${rec.code}`}
                            className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'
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
                              className="h-8 px-2.5 rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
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

      {/* CREATE MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={meta.ctaLabel}
        >
          <div
            className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Keselamatan Kerja · {meta.shortTitle}
                </p>
                <h3 className="font-display font-bold text-lg">{meta.ctaLabel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Lokasi / Unit *</label>
                  <input
                    type="text"
                    list={`safety-loc-${mode}`}
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <datalist id={`safety-loc-${mode}`}>
                    {SAFETY_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{meta.subjectLabel}</label>
                  <input
                    type="text"
                    value={subjectInfo}
                    onChange={(e) => setSubjectInfo(e.target.value)}
                    placeholder={meta.subjectPlaceholder}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Judul / Keterangan Singkat</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`Otomatis dari lokasi ${meta.shortTitle}`}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tahun &amp; Tanggal Inspeksi *</label>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Tahun Inspeksi"
                      value={Number((date || '').slice(0, 4)) || new Date().getFullYear()}
                      onChange={(e) => setDate((prev) => replaceIsoDateYear(prev, Number(e.target.value)))}
                      className={`w-24 shrink-0 h-9 px-2 rounded-lg border text-xs font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                    >
                      {getDynamicChecklistYears([Number((date || '').slice(0, 4)) || 2026]).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`flex-1 min-w-0 h-9 px-2.5 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Petugas Inspeksi</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              {mode === 'kotak_p3k' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Tipe Kotak P3K (Permenaker 15/2008)
                    </label>
                    <select
                      value={boxType}
                      onChange={(e) => setBoxType(e.target.value as FirstAidBoxType)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    >
                      {FIRST_AID_BOX_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Tanggal Kedaluwarsa Terdekat Isi Kotak P3K *
                    </label>
                    <input
                      type="date"
                      required
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                </div>
              )}

              {/* Interactive Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    Indikator Pemeriksaan ({meta.template.length} Poin)
                  </label>
                  <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                    {formScore.passed}/{formScore.total} ({formScore.pct}%)
                  </span>
                </div>

                <div className="space-y-2">
                  {checklist.map((item, idx) => {
                    const tpl = meta.template[idx];
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 space-y-2 ${
                          item.checked
                            ? isDark
                              ? 'bg-slate-900/60 border-slate-800'
                              : 'bg-[#F8FBFE] border-[#DCE7F3]'
                            : isDark
                              ? 'bg-amber-950/20 border-amber-800/60'
                              : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold">
                              {idx + 1}. {item.label}
                            </p>
                            {tpl && <p className={`text-[11px] mt-0.5 ${subtleText}`}>{tpl.criterion}</p>}
                          </div>
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setChecklist((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, checked: true } : c))
                                )
                              }
                              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                item.checked
                                  ? 'bg-[#00A651] text-white'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              <span>Sesuai</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setChecklist((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, checked: false } : c))
                                )
                              }
                              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                !item.checked
                                  ? 'bg-[#003B73] text-white'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <XCircle className="w-3 h-3" />
                              <span>Temuan</span>
                            </button>
                          </div>
                        </div>
                        {!item.checked && (
                          <input
                            type="text"
                            value={item.note ?? ''}
                            onChange={(e) =>
                              setChecklist((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, note: e.target.value } : c))
                              )
                            }
                            placeholder="Jelaskan detail temuan / item kurang atau kedaluwarsa..."
                            className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <ChecklistDocumentationPhotos
                photos={documentationPhotos}
                onChange={setDocumentationPhotos}
              />
              {/* Optional Attachment */}
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Foto Bukti / Lampiran Dokumen (Opsional, maks. 4 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => handleAttachmentChange(e.target.files?.[0])}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                        : 'border-[#CBDCEB] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{attachment ? 'Ganti Lampiran' : 'Unggah Bukti'}</span>
                  </button>
                  {attachment && (
                    <span className="text-xs font-medium text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{attachment.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setAttachment(undefined)}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        aria-label="Hapus lampiran"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Catatan &amp; Rekomendasi Tindak Lanjut</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ringkasan hasil inspeksi atau tindak lanjut perbaikan..."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Checklist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {inspectRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${inspectRecord.code}`}
        >
          <div
            className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {meta.shortTitle}
                </p>
                <h3 className="font-display font-bold text-base mt-0.5">{inspectRecord.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                aria-label="Tutup detail"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className={subtleText}>Lokasi</p>
                  <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                </div>
                <div>
                  <p className={subtleText}>Tanggal Inspeksi</p>
                  <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
                </div>
                {mode === 'kotak_p3k' ? (
                  <div>
                    <p className={subtleText}>Kedaluwarsa Terdekat</p>
                    <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.dueDate)}</p>
                  </div>
                ) : (
                  <div>
                    <p className={subtleText}>Petugas</p>
                    <p className="font-semibold mt-0.5">{inspectRecord.pic}</p>
                  </div>
                )}
                <div>
                  <p className={subtleText}>Status</p>
                  <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                    {inspectRecord.status}
                  </p>
                </div>
              </div>

              {inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                  {inspectRecord.checklist.map((item, idx) => (
                    <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {idx + 1}. {item.label}
                        </p>
                        {item.note && <p className={`text-[11px] mt-0.5 ${subtleText}`}>{item.note}</p>}
                      </div>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          item.checked
                            ? 'text-[#00A651] dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {item.checked ? 'Sesuai' : 'Temuan'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {inspectRecord.notes && (
                <div>
                  <p className={`text-[11px] font-semibold ${subtleText}`}>Catatan Pemeriksaan</p>
                  <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                </div>
              )}

              <ChecklistDocumentationGallery photos={inspectRecord.documentationPhotos ?? []} />
              {inspectRecord.attachment && (
                <div className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="w-4 h-4 text-[#0054A6] shrink-0" />
                    <span className="font-medium truncate">{inspectRecord.attachment.fileName}</span>
                  </div>
                  <a
                    href={inspectRecord.attachment.dataUrl}
                    download={inspectRecord.attachment.fileName}
                    className="min-h-[34px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </a>
                </div>
              )}

              {canVerify && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi..."
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          buildSingleSafetyChecklistReport(meta.title, inspectRecord, user.name)
                        )
                      }
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export Lembar Checklist</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="min-h-[36px] px-3.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Perlu Tindak Lanjut
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verifikasi Sesuai</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {onDeleteRecord && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(inspectRecord);
                    }}
                    className="min-h-[36px] px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Data Ini</span>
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
});
