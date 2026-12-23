import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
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
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  WORK_PERMIT_FORMS,
  emptyWorkPermitForm,
  flattenWorkPermitForm,
  getWorkPermitFormDef,
} from '../data/workPermitForms';
import {
  WORK_PERMIT_SUBCATEGORY,
  WORK_PERMIT_TYPES,
  computeSafetyChecklistScore,
  isWorkPermitRecord,
  resolveWorkPermitSubType,
  type WorkPermitSubType,
} from '../data/workSafetyConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WorkPermitFormKind,
  WorkPermitFormPayload,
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
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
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
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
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

    // Form state — tiga formulir izin kerja resmi unggahan pengguna.
    const [formPayload, setFormPayload] = useState<WorkPermitFormPayload>(() =>
      emptyWorkPermitForm('hot')
    );
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<WorkPermitFormPayload> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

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

    const activeFormDef = getWorkPermitFormDef(formPayload.kind);

    const countsByType = useMemo(() => {
      const counts: Record<WorkPermitSubType, number> = {
        'High Work Permit': 0,
        'Confined Space Permit': 0,
        'Hot Work Permit': 0,
        'Izin Kerja Umum': 0,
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
        // Ruang Terbatas lama sudah gabung ke Ketinggian: ikut tampil pada filter gabungan.
        const matchesFilter =
          permitFilter === 'ALL' ||
          subType === permitFilter ||
          (permitFilter === 'High Work Permit' && subType === 'Confined Space Permit');
        if (!matchesFilter) return false;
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

    const DRAFT_KEY = 'mhkn_hse_izin_kerja_draft_v1';
    const fingerprint = JSON.stringify(formPayload);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
    } = useFormDraftAutosave<WorkPermitFormPayload>({
      key: DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => formPayload,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: formPayload }),
    });

    const kindForType = (type: WorkPermitSubType): WorkPermitFormKind =>
      type === 'Izin Kerja Umum' ? 'umum' : type === 'High Work Permit' ? 'height' : 'hot';

    const openCreateModal = (defaultType?: WorkPermitSubType) => {
      const chosenType =
        defaultType ?? (permitFilter !== 'ALL' ? permitFilter : 'Hot Work Permit');
      const next = emptyWorkPermitForm(kindForType(chosenType));
      setEditing(null);
      setFormPayload(next);
      setAttachment(undefined);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<WorkPermitFormPayload>(DRAFT_KEY);
      if (existing && JSON.stringify(existing.data) !== fp) {
        setSavedDraft(existing);
        setDraftBannerVisible(true);
      } else {
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
      setFormOpen(true);
    };

    const openEditModal = (rec: HseRecord) => {
      if (!rec.workPermitFormData) return;
      setEditing(rec);
      setFormPayload({
        ...emptyWorkPermitForm(rec.workPermitFormData.kind),
        ...rec.workPermitFormData,
        values: { ...rec.workPermitFormData.values },
        checks: { ...rec.workPermitFormData.checks },
        selected: { ...rec.workPermitFormData.selected },
      });
      setAttachment(rec.attachment);
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) {
        writeFormDraft(DRAFT_KEY, formPayload);
      }
      setFormOpen(false);
      setEditing(null);
    };

    const setValue = (key: string, value: string) =>
      setFormPayload((prev) => ({ ...prev, values: { ...prev.values, [key]: value } }));
    const toggleSelected = (key: string, option: string) =>
      setFormPayload((prev) => {
        const cur = prev.selected[key] ?? [];
        return {
          ...prev,
          selected: {
            ...prev.selected,
            [key]: cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option],
          },
        };
      });
    const setCheck = (key: string, value: string) =>
      setFormPayload((prev) => ({ ...prev, checks: { ...prev.checks, [key]: value } }));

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

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const def = activeFormDef;
      for (const f of def.fields) {
        if (f.required && !(formPayload.values[f.key] ?? '').trim()) {
          setFormError(`${f.label} wajib diisi.`);
          return;
        }
      }
      const v = formPayload.values;
      const title =
        formPayload.kind === 'hot'
          ? v.namaPekerjaan?.trim()
          : formPayload.kind === 'umum'
            ? v.deskripsiPekerjaan?.trim()
            : v.deskripsiPekerjaan?.trim();
      const location =
        formPayload.kind === 'umum'
          ? v.pemohon?.trim()
          : v.lokasi?.trim();
      const date =
        v.tanggal || v.mulaiTanggal || v.berlakuDariTanggal || new Date().toISOString().slice(0, 10);
      const dueDate =
        v.berlakuSampaiTanggal || v.selesaiTanggal || date;
      const pic =
        v.pemohon?.trim() ||
        v.ttdHso?.trim() ||
        v.melakukanPekerjaan?.trim() ||
        user.name;
      const yaTidak = def.checkGroups
        .filter((g) => g.mode === 'ya-tidak')
        .flatMap((g) => g.items.map((_, idx) => formPayload.checks[`${g.id}-${idx}`] ?? ''));
      const hasTidak = yaTidak.includes('Tidak');
      const payload: Record<string, unknown> = {
        moduleId: 'k3_keselamatan_kerja',
        subCategory: WORK_PERMIT_SUBCATEGORY,
        flowDetail: `K3 → Keselamatan Kerja → Izin Kerja → ${def.title}`,
        title: title || def.title,
        reportTitle: `${def.title} — ${title || def.indonesianLabel}`,
        location: location || 'Mayapada Hospital Kuningan',
        date,
        dueDate,
        pic,
        riskLevel: 'Tinggi',
        status: hasTidak ? 'Perlu Tindak Lanjut' : 'Menunggu Verifikasi',
        documentRef: def.subType,
        rcaSummary:
          v.namaKontraktor?.trim() || v.melakukanPekerjaan?.trim() || v.pemohon?.trim() || '',
        checklist: def.checkGroups.flatMap((g) =>
          g.items.map((item, idx) => ({
            id: `${g.id}-${idx}`,
            label: `${g.title} — ${item}`,
            checked:
              g.mode === 'ya-tidak'
                ? formPayload.checks[`${g.id}-${idx}`] === 'Ya'
                : (formPayload.selected[g.id] ?? []).includes(item),
          }))
        ),
        notes: `${def.title} (${def.formCode})${editing ? ` · Nomor Dokumen ${editing.code}` : ''}`,
        attachment,
        workPermitFormData: formPayload,
      };
      setSubmitting(true);
      setFormError('');
      try {
        if (editing) {
          await onUpdateRecord(editing.id, payload);
        } else {
          await onCreateRecord(payload);
          clearFormDraft(DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan izin kerja.');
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
                <span>Isi Izin Kerja</span>
              </button>
            </div>
          </div>

          {/* 3 Special Work Permit Sub-Category Cards — style warna alur pelaporan insiden */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORK_PERMIT_FORMS.map((formDef) => {
              const item = WORK_PERMIT_TYPES.find((w) => w.type === formDef.subType) ?? WORK_PERMIT_TYPES[0];
              const selected = permitFilter === item.type;
              const Icon =
                formDef.kind === 'height' ? Layers : formDef.kind === 'umum' ? ShieldCheck : Flame;
              // Warna mengikuti makna jenis izin, pola kartu gradasi alur pelaporan insiden:
              // panas = oranye-merah api, umum = biru langit, ketinggian = indigo.
              const tone =
                formDef.kind === 'hot'
                  ? {
                      card: 'bg-gradient-to-br from-orange-50 via-amber-50 to-red-50 dark:from-orange-950/50 dark:via-amber-950/40 dark:to-red-950/50 border-orange-200/80 dark:border-orange-800/60',
                      bar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500',
                      iconTile: 'bg-gradient-to-br from-amber-400 to-red-500',
                      subtitle: 'text-orange-700 dark:text-orange-300',
                      badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-200',
                      ring: 'ring-2 ring-orange-500 border-orange-500 shadow-[0_12px_32px_-16px_rgba(249,115,22,0.55)]',
                    }
                  : formDef.kind === 'umum'
                    ? {
                        card: 'bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-sky-950/50 dark:via-blue-950/40 dark:to-cyan-950/50 border-sky-200/80 dark:border-sky-800/60',
                        bar: 'bg-gradient-to-r from-sky-400 via-[#005EB8] to-cyan-500',
                        iconTile: 'bg-gradient-to-br from-sky-400 to-[#005EB8]',
                        subtitle: 'text-[#0054A6] dark:text-sky-300',
                        badge: 'bg-sky-100 text-[#0054A6] dark:bg-sky-900/60 dark:text-sky-200',
                        ring: 'ring-2 ring-[#005EB8] border-[#005EB8] shadow-[0_12px_32px_-16px_rgba(0,94,184,0.55)]',
                      }
                    : {
                        card: 'bg-gradient-to-br from-indigo-50 via-violet-50 to-emerald-50 dark:from-indigo-950/50 dark:via-violet-950/40 dark:to-emerald-950/50 border-indigo-200/80 dark:border-indigo-800/60',
                        bar: 'bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500',
                        iconTile: 'bg-gradient-to-br from-indigo-500 to-violet-600',
                        subtitle: 'text-indigo-700 dark:text-indigo-300',
                        badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200',
                        ring: 'ring-2 ring-indigo-500 border-indigo-500 shadow-[0_12px_32px_-16px_rgba(99,102,241,0.55)]',
                      };
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setPermitFilter((prev) => (prev === item.type ? 'ALL' : item.type))}
                  className={`text-left rounded-2xl border overflow-hidden cursor-pointer transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(0,84,166,0.35)] ${tone.card} ${
                    selected ? tone.ring : ''
                  }`}
                >
                  <div className={`h-1.5 w-full ${tone.bar}`} />
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <span
                          className={`w-8 h-8 rounded-xl ${tone.iconTile} text-white shadow-sm flex items-center justify-center shrink-0`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span>{formDef.displayTitle}</span>
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${tone.badge}`}
                      >
                        {countsByType[item.type] + (formDef.kind === 'height' ? countsByType['Confined Space Permit'] : 0)} Dok.
                      </span>
                    </div>
                    <p className={`text-[11px] font-semibold mt-1.5 ml-10 ${tone.subtitle}`}>
                      {formDef.displaySubtitle}
                    </p>
                  </div>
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
                Panas ({countsByType['Hot Work Permit']}) · Umum ({countsByType['Izin Kerja Umum']}) · Ketinggian &amp; Ruang Terbatas ({countsByType['High Work Permit'] + countsByType['Confined Space Permit']})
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
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Hot Work Permit', 'Izin Kerja Umum', 'High Work Permit'] as Array<'ALL' | WorkPermitSubType>).map(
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
                    {item === 'ALL' ? 'Semua Izin Kerja' : item === 'Hot Work Permit' ? 'Izin Kerja Panas' : item === 'Izin Kerja Umum' ? 'Formulir Izin Kerja (Umum)' : 'Izin Kerja di Ketinggian dan Ruang Terbatas'}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 lg:ml-auto">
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

            <div className="relative flex-1 min-w-[200px] sm:w-64">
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
                        <span>Isi Izin Kerja Pertama</span>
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
                            {rec.workPermitFormData && (
                              <button
                                type="button"
                                onClick={() => openEditModal(rec)}
                                className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isDark
                                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                    : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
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

        {/* CREATE / EDIT IZIN KERJA — tiga formulir resmi unggahan pengguna */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Input Izin Kerja"
          >
            <div className={`rounded-2xl border w-full max-w-3xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Izin Kerja · {activeFormDef.formCode}
                    {editing ? ` · Nomor Dokumen ${editing.code}` : ' · Nomor dokumen otomatis'}
                  </p>
                  <h3 className="font-display font-bold text-lg">
                    {editing ? 'Edit' : 'Isi'} {activeFormDef.displayTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseForm}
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

                {draftBannerVisible && savedDraft && !editing && (
                  <DraftResumeBanner
                    title="Draf Izin Kerja Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={getWorkPermitFormDef(savedDraft.data.kind).displayTitle}
                    onResume={() => {
                      setFormPayload(savedDraft.data);
                      setDraftBannerVisible(false);
                    }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                )}
                <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Jenis Izin Kerja *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {WORK_PERMIT_FORMS.map((item) => {
                        const active = formPayload.kind === item.kind;
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() => setFormPayload(emptyWorkPermitForm(item.kind))}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                : isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500'
                                  : 'bg-white border-[#CBDCEB] text-slate-800 hover:border-[#0054A6]'
                            }`}
                          >
                            <div className="text-xs font-bold">{item.displayTitle}</div>
                            <div className={`text-[11px] mt-0.5 ${active ? 'text-sky-100' : subtleText}`}>
                              {item.displaySubtitle} · {item.formCode}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeFormDef.intro && (
                  <p className={`text-[11px] leading-relaxed ${subtleText}`}>{activeFormDef.intro}</p>
                )}
                {activeFormDef.multi.map((m) => (
                  <div key={m.key}>
                    <label className="block text-xs font-semibold mb-1.5">{m.label}</label>
                    <div className="flex flex-wrap gap-2">
                      {m.options.map((opt) => {
                        const active = (formPayload.selected[m.key] ?? []).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => toggleSelected(m.key, opt)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                              active
                                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                : isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                                  : 'bg-white border-[#CBDCEB] text-slate-700'
                            }`}
                          >
                            {active ? '☑ ' : '☐ '}{opt}
                          </button>
                        );
                      })}
                    </div>
                    {m.otherKey && (
                      <input
                        type="text"
                        value={formPayload.values[m.otherKey] ?? ''}
                        onChange={(e) => setValue(m.otherKey as string, e.target.value)}
                        placeholder="Lainnya: sebutkan"
                        className={`w-full h-9 px-3 mt-2 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    )}
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeFormDef.fields.map((f) => (
                    <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-semibold mb-1">
                        {f.label}{f.required ? ' *' : ''}
                      </label>
                      {f.type === 'textarea' ? (
                        <textarea
                          rows={3}
                          value={formPayload.values[f.key] ?? ''}
                          onChange={(e) => setValue(f.key, e.target.value)}
                          className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      ) : (
                        <input
                          type={f.type ?? 'text'}
                          value={formPayload.values[f.key] ?? ''}
                          onChange={(e) => setValue(f.key, e.target.value)}
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      )}
                    </div>
                  ))}
                </div>

                {activeFormDef.checkGroups.map((g) => (
                  <div key={g.id} className="space-y-2">
                    <label className="text-xs font-semibold flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                      <span>{g.title}{g.mode === 'ya-tidak' ? ' — YA / TIDAK (N/A)' : ''}</span>
                    </label>
                    {g.items.map((item, idx) => (
                      <div
                        key={`${g.id}-${idx}`}
                        className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                        }`}
                      >
                        <p className="text-xs font-medium min-w-0">
                          {g.mode === 'ya-tidak' ? `${idx + 1}. ` : ''}{item}
                        </p>
                        {g.mode === 'ya-tidak' ? (
                          <div className="inline-flex items-center gap-1 shrink-0">
                            {['Ya', 'Tidak'].map((ans) => {
                              const active = formPayload.checks[`${g.id}-${idx}`] === ans;
                              return (
                                <button
                                  key={ans}
                                  type="button"
                                  onClick={() => setCheck(`${g.id}-${idx}`, active ? '' : ans)}
                                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                    active
                                      ? ans === 'Ya'
                                        ? 'bg-[#00A651] text-white'
                                        : 'bg-[#003B73] text-white'
                                      : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {active ? '☑ ' : '☐ '}{ans === 'Tidak' ? 'Tidak (N/A)' : 'Ya'}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleSelected(g.id, item)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold shrink-0 cursor-pointer ${
                              (formPayload.selected[g.id] ?? []).includes(item)
                                ? 'bg-[#00A651] text-white'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {(formPayload.selected[g.id] ?? []).includes(item) ? '☑ Tercentang' : '☐ Centang'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ))}

                {activeFormDef.trailingFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeFormDef.trailingFields.map((f) => (
                      <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="block text-xs font-semibold mb-1">{f.label}</label>
                        {f.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={formPayload.values[f.key] ?? ''}
                            onChange={(e) => setValue(f.key, e.target.value)}
                            className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        ) : (
                          <input
                            type="text"
                            value={formPayload.values[f.key] ?? ''}
                            onChange={(e) => setValue(f.key, e.target.value)}
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-semibold">Penandatangan (nama)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeFormDef.signers.map((sg) => (
                      <div key={sg.key}>
                        <label className="block text-[11px] font-medium mb-1">{sg.role}</label>
                        <input
                          type="text"
                          value={formPayload.values[sg.key] ?? ''}
                          onChange={(e) => setValue(sg.key, e.target.value)}
                          placeholder="Nama penandatangan"
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                        {sg.extraKey && (
                          <input
                            type="text"
                            value={formPayload.values[sg.extraKey] ?? ''}
                            onChange={(e) => setValue(sg.extraKey as string, e.target.value)}
                            placeholder={sg.extraLabel}
                            className={`w-full h-9 px-3 mt-2 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Lampiran Gambar / Dokumen (PDF, Word, Excel, Gambar ≤ 4 MB)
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
                      <span>{attachment ? 'Ganti Lampiran' : 'Pilih Lampiran'}</span>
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

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleCloseForm}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Izin Kerja'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={draftDiscardOpen}
          itemName="Draf Izin Kerja"
          deleting={false}
          onCancel={() => setDraftDiscardOpen(false)}
          onConfirm={() => {
            clearFormDraft(DRAFT_KEY);
            setSavedDraft(null);
            setDraftBannerVisible(false);
            setDraftDiscardOpen(false);
          }}
        />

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

                {inspectRecord.workPermitFormData && (
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Isian {getWorkPermitFormDef(inspectRecord.workPermitFormData.kind).displayTitle} ({getWorkPermitFormDef(inspectRecord.workPermitFormData.kind).formCode})
                    </p>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                      {flattenWorkPermitForm(inspectRecord.workPermitFormData)
                        .filter((row) => row.value.trim() !== '')
                        .map((row) => (
                          <div key={row.label} className="px-3.5 py-2 flex items-start justify-between gap-3">
                            <p className="font-medium">{row.label}</p>
                            <p className="text-right whitespace-pre-line">{row.value}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {!inspectRecord.workPermitFormData && inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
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
