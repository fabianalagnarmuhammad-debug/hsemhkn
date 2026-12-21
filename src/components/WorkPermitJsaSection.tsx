import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  FileText,
  Flame,
  Layers,
  MapPin,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
  XCircle,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  SAFETY_LOCATIONS,
  WORK_PERMIT_SUBCATEGORY,
  WORK_PERMIT_TYPES,
  computeSafetyChecklistScore,
  createChecklistFromTemplate,
  isWorkPermitRecord,
  resolveWorkPermitSubType,
  type WorkPermitSubType,
} from '../data/workSafetyConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildSingleWorkPermitReport,
  buildWorkPermitRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface WorkPermitJsaHandle {
  openCreateModal: (defaultType?: WorkPermitSubType) => void;
  openExportReport: () => void;
}

interface WorkPermitJsaSectionProps {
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

export const WorkPermitJsaSection = forwardRef<WorkPermitJsaHandle, WorkPermitJsaSectionProps>(
  function WorkPermitJsaSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const jsaRecords = useMemo(
      () =>
        records
          .filter(isWorkPermitRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const ym = useYearMonthFilter(jsaRecords, (rec) => rec.date);

    const [permitFilter, setPermitFilter] = useState<'ALL' | WorkPermitSubType>('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

    // Form state
    const [permitType, setPermitType] = useState<WorkPermitSubType>('High Work Permit');
    const [title, setTitle] = useState('');
    const [location, setLocation] = useState('Rooftop Chiller & Helipad Area');
    const [contractor, setContractor] = useState('');
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [pic, setPic] = useState(user.name);
    const [riskLevel, setRiskLevel] = useState<RiskLevel>('Tinggi');
    const [notes, setNotes] = useState('');
    const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
      createChecklistFromTemplate(WORK_PERMIT_TYPES[0].defaultChecklist, true)
    );
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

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

    const activePermitMeta = useMemo(
      () => WORK_PERMIT_TYPES.find((p) => p.type === permitType) ?? WORK_PERMIT_TYPES[0],
      [permitType]
    );

    const countsByType = useMemo(() => {
      const counts: Record<WorkPermitSubType, number> = {
        'High Work Permit': 0,
        'Confined Space Permit': 0,
        'Hot Work Permit': 0,
      };
      for (const rec of jsaRecords) {
        counts[resolveWorkPermitSubType(rec)] += 1;
      }
      return counts;
    }, [jsaRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        const subType = resolveWorkPermitSubType(rec);
        if (permitFilter !== 'ALL' && subType !== permitFilter) return false;
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.location,
          rec.pic,
          rec.rcaSummary ?? '',
          rec.notes ?? '',
          subType,
          rec.attachment?.fileName ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, permitFilter, statusFilter, searchQuery]);

    const handlePermitTypeChange = (next: WorkPermitSubType) => {
      setPermitType(next);
      const found = WORK_PERMIT_TYPES.find((p) => p.type === next) ?? WORK_PERMIT_TYPES[0];
      setChecklist(createChecklistFromTemplate(found.defaultChecklist, true));
    };

    const openCreateModal = (defaultType?: WorkPermitSubType) => {
      const chosenType = defaultType ?? (permitFilter !== 'ALL' ? permitFilter : 'High Work Permit');
      const found = WORK_PERMIT_TYPES.find((p) => p.type === chosenType) ?? WORK_PERMIT_TYPES[0];
      const today = new Date().toISOString().slice(0, 10);
      setPermitType(chosenType);
      setTitle('');
      setLocation(SAFETY_LOCATIONS[0]);
      setContractor('');
      setDate(today);
      setDueDate(today);
      setPic(user.name);
      setRiskLevel('Tinggi');
      setNotes('');
      setChecklist(createChecklistFromTemplate(found.defaultChecklist, true));
      setAttachment(undefined);
      setFormError('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildWorkPermitRekapReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const handleAttachmentChange = (file?: File) => {
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran dokumen JSA maksimal 4 MB.');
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
      if (!title.trim()) {
        setFormError('Judul pekerjaan / uraian aktivitas JSA wajib diisi.');
        return;
      }
      if (!location.trim()) {
        setFormError('Lokasi area kerja wajib diisi.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      try {
        const hasFindings = formScore.findings.length > 0;
        await onCreateRecord({
          moduleId: 'k3_keselamatan_kerja',
          subCategory: WORK_PERMIT_SUBCATEGORY,
          title: title.trim(),
          reportTitle: `JSA & ${permitType} — ${title.trim()}`,
          location: location.trim(),
          date,
          dueDate: dueDate || date,
          pic: pic.trim() || user.name,
          riskLevel,
          status: hasFindings ? 'Perlu Tindak Lanjut' : 'Menunggu Verifikasi',
          documentRef: permitType,
          rcaSummary: contractor.trim() || `Pelaksana Internal · Pengawas: ${pic.trim() || user.name}`,
          checklist: checklist.map((c) => ({
            id: c.id,
            label: c.label,
            checked: c.checked,
            note: c.note?.trim() || undefined,
          })),
          notes:
            notes.trim() ||
            (hasFindings
              ? `${formScore.findings.length} persyaratan keselamatan JSA belum terpenuhi.`
              : `Seluruh ${formScore.total} persyaratan keselamatan ${permitType} terpenuhi.`),
          attachment,
        });
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan dokumen JSA & Izin Kerja.');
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
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

    const verifiedCount = jsaRecords.filter((r) => r.status === 'Sesuai' || r.status === 'Selesai').length;
    const withArchiveCount = jsaRecords.filter((r) => Boolean(r.attachment)).length;

    return (
      <div className="space-y-4">
        {/* Intro Banner + 3 Sub-Category Quick Selectors */}
        <div
          className={`rounded-xl border px-5 py-4 space-y-3.5 ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
              <FileText className="w-4 h-4 shrink-0" />
              <span>Izin Kerja (Work Permit) · Arsip &amp; Pengelolaan Dokumen JSA</span>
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
                <span>Export Rekap JSA</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Input JSA &amp; Izin Kerja</span>
              </button>
            </div>
          </div>

          {/* 3 Special Work Permit Sub-Category Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORK_PERMIT_TYPES.map((item) => {
              const selected = permitFilter === item.type;
              const Icon =
                item.type === 'High Work Permit'
                  ? Layers
                  : item.type === 'Confined Space Permit'
                    ? ShieldCheck
                    : Flame;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setPermitFilter((prev) => (prev === item.type ? 'ALL' : item.type))}
                  className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0054A6] text-white border-[#0054A6]'
                      : isDark
                        ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                        : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                        }`}
                      />
                      <span>{item.type}</span>
                    </span>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        selected ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                      }`}
                    >
                      {countsByType[item.type]} Dok.
                    </span>
                  </div>
                  <p
                    className={`text-[11px] font-medium mt-0.5 ${
                      selected ? 'text-sky-100' : 'text-[#0054A6] dark:text-sky-300'
                    }`}
                  >
                    {item.indonesianLabel}
                  </p>
                  <p
                    className={`text-[11px] mt-1 line-clamp-2 leading-relaxed ${
                      selected ? 'text-sky-100/90' : subtleText
                    }`}
                  >
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Total Dokumen JSA &amp; PTW</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{jsaRecords.length}</span>
              <span className={`text-xs ${subtleText}`}>
                High ({countsByType['High Work Permit']}) · Confined ({countsByType['Confined Space Permit']}) · Hot ({countsByType['Hot Work Permit']})
              </span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Disetujui / Terverifikasi</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {verifiedCount}/{jsaRecords.length}
              </span>
              <span className={`text-xs ${subtleText}`}>Izin kerja dinyatakan aman</span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Arsip File JSA Terunggah</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                {withArchiveCount}
              </span>
              <span className={`text-xs ${subtleText}`}>Lampiran digital PDF / Word / Foto</span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', ...WORK_PERMIT_TYPES.map((w) => w.type)] as Array<'ALL' | WorkPermitSubType>).map(
              (item) => {
                const active = permitFilter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPermitFilter(item)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0054A6] text-white'
                        : isDark
                          ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                          : 'bg-[#F3F8FC] text-slate-600 hover:bg-[#E4F0FA] hover:text-[#0054A6]'
                    }`}
                  >
                    {item === 'ALL' ? 'Semua Sub-Kategori JSA' : item}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <YearMonthFilter
              idPrefix="work-permit-jsa"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="dokumen"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
              aria-label="Filter status izin kerja"
              className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Status</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Sesuai">Sesuai</option>
              <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
              <option value="Selesai">Selesai</option>
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode JSA, pekerjaan, lokasi..."
                className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        {/* JSA & Work Permit Archive Table */}
        <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px] text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                  }`}
                >
                  <th className="py-3 px-4">Kode JSA</th>
                  <th className="py-3 px-3">Periode</th>
                  <th className="py-3 px-3">Sub-Kategori Izin Kerja</th>
                  <th className="py-3 px-3">Uraian Pekerjaan &amp; Lokasi</th>
                  <th className="py-3 px-3">Checklist JSA</th>
                  <th className="py-3 px-3">Arsip Dokumen</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center">
                      <p className={`text-sm font-medium ${subtleText}`}>
                        Belum ada dokumen JSA / Izin Kerja.
                      </p>
                      <button
                        type="button"
                        onClick={() => openCreateModal()}
                        className="mt-3 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Input JSA Pertama</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const subType = resolveWorkPermitSubType(rec);
                    const score = computeSafetyChecklistScore(rec.checklist);
                    return (
                      <tr
                        key={rec.id}
                        className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                          {rec.code}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                          <div>{formatDateId(rec.date)}</div>
                          {rec.dueDate && rec.dueDate !== rec.date && (
                            <div className={`text-[11px] ${subtleText}`}>s/d {formatDateId(rec.dueDate)}</div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                            {subType}
                          </div>
                          <div className={`text-[11px] ${subtleText}`}>
                            {WORK_PERMIT_TYPES.find((w) => w.type === subType)?.indonesianLabel}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold">{rec.title}</div>
                          <div className={`text-[11px] mt-0.5 flex items-center gap-1 ${subtleText}`}>
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[260px]">{rec.location}</span>
                          </div>
                          {rec.rcaSummary && (
                            <div className={`text-[11px] truncate max-w-[280px] ${subtleText}`}>
                              {rec.rcaSummary}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                          {score.total > 0 ? (
                            <span
                              className={`font-semibold ${
                                score.pct === 100
                                  ? 'text-[#00A651] dark:text-emerald-400'
                                  : 'text-[#003B73] dark:text-sky-300'
                              }`}
                            >
                              {score.passed}/{score.total} ({score.pct}%)
                            </span>
                          ) : (
                            <span className={subtleText}>Arsip Manual</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {rec.attachment ? (
                            <a
                              href={rec.attachment.dataUrl}
                              download={rec.attachment.fileName}
                              className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 hover:underline font-medium max-w-[150px] truncate"
                            >
                              <Paperclip className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{rec.attachment.fileName}</span>
                            </a>
                          ) : (
                            <span className={subtleText}>Formulir Digital</span>
                          )}
                        </td>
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
                                onOpenPrintReport(buildSingleWorkPermitReport(rec, user.name))
                              }
                              aria-label={`Export JSA ${rec.code}`}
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
                                aria-label={`Hapus ${rec.code}`}
                                className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isDark
                                    ? 'border-red-800 text-red-300 hover:bg-red-950/40'
                                    : 'border-red-200 text-red-600 hover:bg-red-50'
                                }`}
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

        {/* CREATE JSA & WORK PERMIT MODAL */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Input Dokumen JSA & Izin Kerja"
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
                    Izin Kerja (Work Permit) · Job Safety Analysis (JSA)
                  </p>
                  <h3 className="font-display font-bold text-lg">
                    Input &amp; Arsip Dokumen JSA Baru
                  </h3>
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

                {/* 3 Special Work Permit Sub-Category Selector */}
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Pilih Sub-Kategori Izin Kerja Khusus (JSA) *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {WORK_PERMIT_TYPES.map((item) => {
                      const active = permitType === item.type;
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => handlePermitTypeChange(item.type)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0054A6] text-white border-[#0054A6]'
                              : isDark
                                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500'
                                : 'bg-white border-[#CBDCEB] text-slate-800 hover:border-[#0054A6]'
                          }`}
                        >
                          <div className="text-xs font-bold">{item.type}</div>
                          <div
                            className={`text-[11px] mt-0.5 ${
                              active ? 'text-sky-100' : subtleText
                            }`}
                          >
                            {item.indonesianLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Judul Pekerjaan / Uraian Aktivitas *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Perawatan Chiller Rooftop / Pengelasan Pipa Medis / Pembersihan GWT"
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Lokasi Kerja *</label>
                    <input
                      type="text"
                      list="jsa-locations"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    <datalist id="jsa-locations">
                      {SAFETY_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Kontraktor / Tim Pelaksana
                    </label>
                    <input
                      type="text"
                      value={contractor}
                      onChange={(e) => setContractor(e.target.value)}
                      placeholder="Nama vendor/kontraktor & jumlah pekerja"
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal Mulai *</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Berlaku Sampai</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Pengawas HSE / PIC</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tingkat Risiko</label>
                    <select
                      value={riskLevel}
                      onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    >
                      <option value="Tinggi">Tinggi</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Rendah">Rendah</option>
                    </select>
                  </div>
                </div>

                {/* Dynamic JSA Safety Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                      <span>Checklist Persyaratan JSA — {activePermitMeta.type}</span>
                    </label>
                    <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                      {formScore.passed}/{formScore.total} ({formScore.pct}%)
                    </span>
                  </div>

                  <div className="space-y-2">
                    {checklist.map((item, idx) => {
                      const meta = activePermitMeta.defaultChecklist[idx];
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
                            <div className="min-w-0">
                              <p className="text-xs font-semibold">
                                {idx + 1}. {item.label}
                              </p>
                              {meta && (
                                <p className={`text-[11px] mt-0.5 ${subtleText}`}>{meta.criterion}</p>
                              )}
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
                              placeholder="Catat temuan / syarat pengendalian yang wajib dipenuhi..."
                              className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Upload JSA Document Archive */}
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Unggah Dokumen JSA / Lampiran Izin Kerja (PDF, Word, Excel, Gambar ≤ 4 MB)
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
                      <span>{attachment ? 'Ganti Dokumen JSA' : 'Pilih File Dokumen JSA'}</span>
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
                  <label className="block text-xs font-semibold mb-1">
                    Ringkasan Identifikasi Bahaya &amp; Langkah Pengendalian JSA
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Uraikan potensi bahaya utama, APD khusus, prosedur LOTO, atau catatan pengawasan..."
                    className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>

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
                    {submitting ? 'Menyimpan...' : 'Simpan Dokumen JSA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DETAIL & VERIFICATION MODAL */}
        {inspectRecord && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail JSA ${inspectRecord.code}`}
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
                    {inspectRecord.code} · {resolveWorkPermitSubType(inspectRecord)}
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
                    <p className={subtleText}>Periode Kerja</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {formatDateId(inspectRecord.date)}
                      {inspectRecord.dueDate ? ` – ${formatDateId(inspectRecord.dueDate)}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className={subtleText}>Pengawas / PIC</p>
                    <p className="font-semibold mt-0.5">{inspectRecord.pic}</p>
                  </div>
                  <div>
                    <p className={subtleText}>Status</p>
                    <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                      {inspectRecord.status}
                    </p>
                  </div>
                </div>

                {inspectRecord.rcaSummary && (
                  <div className={`rounded-xl border p-3 ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'}`}>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Pelaksana / Kontraktor</p>
                    <p className="mt-0.5 font-medium">{inspectRecord.rcaSummary}</p>
                  </div>
                )}

                {inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Rincian Checklist Persyaratan JSA
                    </p>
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
                  </div>
                )}

                {inspectRecord.notes && (
                  <div>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Catatan Analisis Bahaya (JSA)</p>
                    <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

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
                      <span>Unduh Arsip</span>
                    </a>
                  </div>
                )}

                {canVerify && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Verifikasi &amp; Persetujuan Izin Kerja
                    </p>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi HSE / FMSGA..."
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(buildSingleWorkPermitReport(inspectRecord, user.name))
                        }
                        className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Export Lembar JSA</span>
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
                          <span>Setujui &amp; Verifikasi</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {onDeleteRecord && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(inspectRecord);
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
);
