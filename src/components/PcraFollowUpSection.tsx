import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  Paperclip,
  Plus,
  Search,
  Upload,
  Wrench,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  CONSTRUCTION_LOCATIONS,
  PCRA_FOLLOWUP_SUBCATEGORY,
  PCRA_PARAMETERS,
  PCRA_PARAMETER_MAP,
  isPcraFollowUpRecord,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import type {
  HseRecord,
  PcraParameterKey,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildPcraFollowUpArchiveReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface PcraFollowUpHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PcraFollowUpSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type FollowUpStage = 'Belum Dimulai' | 'Dalam Proses' | 'Selesai' | 'Terverifikasi';

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export const PcraFollowUpSection = forwardRef<PcraFollowUpHandle, PcraFollowUpSectionProps>(
  function PcraFollowUpSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const assessmentProjects = useMemo(
      () => records.filter(isPcraRiskAssessmentRecord),
      [records]
    );

    const followUpRecords = useMemo(
      () =>
        records
          .filter(isPcraFollowUpRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [stageFilter, setStageFilter] = useState<'ALL' | FollowUpStage>('ALL');

    // Form state
    const [formOpen, setFormOpen] = useState(false);
    const [linkedPcraCode, setLinkedPcraCode] = useState('');
    const [projectName, setProjectName] = useState('');
    const [contractorName, setContractorName] = useState('');
    const [title, setTitle] = useState('');
    const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [dueDate, setDueDate] = useState(() => {
      const d = new Date();
      d.setDate(d.getDate() + 7);
      return d.toISOString().slice(0, 10);
    });
    const [pic, setPic] = useState(user.name);
    const [riskLevel, setRiskLevel] = useState<RiskLevel>('Tinggi');
    const [impactedParameters, setImpactedParameters] = useState<PcraParameterKey[]>([
      'kualitas_udara',
      'ppi',
    ]);
    const [followUpStage, setFollowUpStage] = useState<FollowUpStage>('Dalam Proses');
    const [progressPct, setProgressPct] = useState('50');
    const [mitigationSummary, setMitigationSummary] = useState('');
    const [notes, setNotes] = useState('');
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Detail modal
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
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

    const summary = useMemo(() => {
      const completed = followUpRecords.filter((r) => {
        const st = r.pcraData?.followUpStage;
        return st === 'Selesai' || st === 'Terverifikasi' || r.status === 'Selesai' || r.status === 'Sesuai';
      }).length;
      const inProgress = followUpRecords.length - completed;
      const avgProgress =
        followUpRecords.length > 0
          ? Math.round(
              followUpRecords.reduce(
                (acc, r) => acc + (r.pcraData?.progressPct ?? r.numericValue ?? 0),
                0
              ) / followUpRecords.length
            )
          : 0;
      return { total: followUpRecords.length, completed, inProgress, avgProgress };
    }, [followUpRecords]);

    const ym = useYearMonthFilter(followUpRecords, (rec) => rec.date || rec.dueDate);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        const st = (rec.pcraData?.followUpStage ||
          (rec.status === 'Selesai' ? 'Selesai' : 'Dalam Proses')) as FollowUpStage;
        if (stageFilter !== 'ALL' && st !== stageFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.pcraData?.linkedPcraCode ?? rec.documentRef ?? '',
          rec.pcraData?.projectName ?? '',
          rec.pcraData?.mitigationSummary ?? '',
          rec.location,
          rec.pic,
          rec.notes ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, searchQuery, stageFilter]);

    const resetForm = () => {
      const firstProj = assessmentProjects[0];
      setLinkedPcraCode(firstProj?.code || '');
      setProjectName(firstProj?.pcraData?.projectName || '');
      setContractorName(firstProj?.pcraData?.contractorName || '');
      setLocation(firstProj?.location || CONSTRUCTION_LOCATIONS[0]);
      setTitle('');
      setDate(new Date().toISOString().slice(0, 10));
      const d = new Date();
      d.setDate(d.getDate() + 7);
      setDueDate(d.toISOString().slice(0, 10));
      setPic(user.name);
      setRiskLevel('Tinggi');
      setImpactedParameters(['kualitas_udara', 'ppi']);
      setFollowUpStage('Dalam Proses');
      setProgressPct('50');
      setMitigationSummary('');
      setNotes('');
      setAttachment(undefined);
      setFormError('');
    };

    const handleSelectProject = (code: string) => {
      setLinkedPcraCode(code);
      const found = assessmentProjects.find((p) => p.code === code);
      if (found) {
        setProjectName(found.pcraData?.projectName || found.title);
        setContractorName(found.pcraData?.contractorName || '');
        setLocation(found.location);
      }
    };

    const toggleParam = (key: PcraParameterKey) => {
      setImpactedParameters((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran file bukti dokumentasi maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
            dataUrl: reader.result,
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExportAll = () => {
      onOpenPrintReport(buildPcraFollowUpArchiveReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExportAll,
    }));

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !mitigationSummary.trim()) {
        setFormError('Judul tindak lanjut dan uraian mitigasi wajib diisi.');
        return;
      }
      const pctNum = Math.max(0, Math.min(100, Number(progressPct) || 0));
      const derivedStatus: RecordStatus =
        followUpStage === 'Selesai' || followUpStage === 'Terverifikasi'
          ? 'Selesai'
          : 'Perlu Tindak Lanjut';

      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_konstruksi_renovasi',
          subCategory: PCRA_FOLLOWUP_SUBCATEGORY,
          title: title.trim(),
          reportTitle: `Dokumentasi Tindak Lanjut Mitigasi PCRA — ${title.trim()}`,
          location,
          date,
          dueDate: dueDate || undefined,
          status: derivedStatus,
          riskLevel,
          pic: pic.trim() || user.name,
          documentRef: linkedPcraCode || undefined,
          numericValue: pctNum,
          numericUnit: '%',
          rcaSummary: mitigationSummary.trim(),
          notes: notes.trim() || undefined,
          attachment,
          pcraData: {
            kind: 'pcra_followup',
            linkedPcraCode: linkedPcraCode || undefined,
            projectName: projectName.trim() || title.trim(),
            contractorName: contractorName.trim() || '-',
            impactedParameters,
            mitigationSummary: mitigationSummary.trim(),
            followUpStage,
            progressPct: pctNum,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan tindak lanjut PCRA.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          status,
          verifyNote.trim() || `Verifikasi tindak lanjut mitigasi PCRA oleh ${user.name}`
        );
        setInspectRecord(null);
        setVerifyNote('');
      } finally {
        setVerifying(false);
      }
    };

    const surface = isDark
      ? 'bg-slate-900 border-slate-800 text-slate-100'
      : 'bg-white border-slate-200 text-slate-900';
    const subtleSurface = isDark
      ? 'bg-slate-800/60 border-slate-700/80'
      : 'bg-slate-50 border-slate-200/80';
    const inputClass =
      'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

    return (
      <div className="space-y-4">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Tindak Lanjut
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Item mitigasi PCRA tercatat</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Selesai / Terverifikasi
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.completed}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Mitigasi tuntas di lapangan</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Dalam Proses / Open
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.inProgress}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Memerlukan pemantauan tenggat</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Progres
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {summary.avgProgress}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Realisasi pengendalian PCRA</p>
          </div>
        </div>

        {/* Main Table Card */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, ref PCRA, uraian mitigasi, PIC..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'ALL' | FollowUpStage)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Status Pelaksanaan</option>
                <option value="Belum Dimulai">Belum Dimulai</option>
                <option value="Dalam Proses">Dalam Proses</option>
                <option value="Selesai">Selesai</option>
                <option value="Terverifikasi">Terverifikasi</option>
              </select>
              <YearMonthFilter
                idPrefix="pcra-follow-up"
                year={ym.year}
                month={ym.month}
                onYearChange={ym.setYear}
                onMonthChange={ym.setMonth}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={filteredRecords.length}
                countNoun="tindak lanjut"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Rekap
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Tindak Lanjut
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode & Ref PCRA</th>
                  <th className="py-2.5 px-3">Tindak Lanjut & Parameter Terdampak</th>
                  <th className="py-2.5 px-3">PIC & Tenggat</th>
                  <th className="py-2.5 px-3">Progres & Status</th>
                  <th className="py-2.5 px-3">Dokumentasi</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada catatan tindak lanjut mitigasi PCRA.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const pct = rec.pcraData?.progressPct ?? rec.numericValue ?? 0;
                    const stage =
                      rec.pcraData?.followUpStage ||
                      (rec.status === 'Selesai' ? 'Selesai' : 'Dalam Proses');
                    const paramsText = (rec.pcraData?.impactedParameters ?? [])
                      .map((k) => PCRA_PARAMETER_MAP[k]?.shortLabel || k)
                      .join(' · ');
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            Ref: {rec.pcraData?.linkedPcraCode || rec.documentRef || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-md">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {rec.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {rec.pcraData?.mitigationSummary || rec.rcaSummary || rec.notes}
                          </div>
                          {paramsText && (
                            <div className="text-[11px] text-[#0054A6] dark:text-sky-400 font-medium mt-1">
                              Parameter: {paramsText}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {rec.pic}
                          </div>
                          <div className="text-slate-500 mt-0.5 font-mono">
                            Tenggat: {rec.dueDate || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 100
                                    ? 'bg-[#00A651]'
                                    : pct >= 50
                                      ? 'bg-[#0054A6]'
                                      : 'bg-amber-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                            <span className="font-mono font-semibold tabular-nums text-[11px]">
                              {pct}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {stage} · {rec.status}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                          {rec.attachment?.fileName ? (
                            <a
                              href={rec.attachment.dataUrl}
                              download={rec.attachment.fileName}
                              className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 hover:underline font-medium"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                              <span className="max-w-[140px] truncate">{rec.attachment.fileName}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">Verifikasi lapangan</span>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer ml-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4" />
                  <h3 className="text-sm font-bold">Catat Tindak Lanjut & Dokumentasi Mitigasi PCRA</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Referensi Kajian PCRA</label>
                    <select
                      value={linkedPcraCode}
                      onChange={(e) => handleSelectProject(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">-- Tanpa Referensi / Umum --</option>
                      {assessmentProjects.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.code} — {p.pcraData?.projectName || p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Lokasi Proyek</label>
                    <select
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={inputClass}
                    >
                      {CONSTRUCTION_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">
                      Judul Kegiatan Tindak Lanjut / Mitigasi *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Contoh: Pemasangan Partisi Kedap Debu & Uji Tekanan Negatif Anteroom"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">PIC Pelaksana</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kontraktor</label>
                    <input
                      type="text"
                      value={contractorName}
                      onChange={(e) => setContractorName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Pelaksanaan</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Target Tenggat</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Status Pelaksanaan</label>
                    <select
                      value={followUpStage}
                      onChange={(e) => {
                        const val = e.target.value as FollowUpStage;
                        setFollowUpStage(val);
                        if (val === 'Selesai' || val === 'Terverifikasi') setProgressPct('100');
                        if (val === 'Belum Dimulai') setProgressPct('0');
                      }}
                      className={inputClass}
                    >
                      <option value="Belum Dimulai">Belum Dimulai</option>
                      <option value="Dalam Proses">Dalam Proses</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Terverifikasi">Terverifikasi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Progres Realisasi ({progressPct}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={progressPct}
                      onChange={(e) => setProgressPct(e.target.value)}
                      className="w-full accent-[#0054A6]"
                    />
                  </div>
                </div>

                {/* Parameter checkboxes */}
                <div>
                  <label className="block text-[11px] font-semibold mb-1.5">
                    Parameter PCRA yang Dimitigasi
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PCRA_PARAMETERS.map((p) => {
                      const active = impactedParameters.includes(p.key);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => toggleParam(p.key)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors ${
                            active
                              ? 'bg-[#0054A6] text-white border-[#0054A6]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {p.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Uraian Tindakan Mitigasi & Hasil Verifikasi Lapangan *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={mitigationSummary}
                    onChange={(e) => setMitigationSummary(e.target.value)}
                    placeholder="Jelaskan langkah mitigasi yang sudah diterapkan, hasil pengukuran (Pa/dBA), dan kondisi terkini..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Unggah Dokumentasi Bukti Mitigasi (Foto / PDF / Dokumen, maks. 4 MB)
                  </label>
                  <label className={`flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 cursor-pointer ${subtleSurface}`}>
                    <div className="flex items-center gap-2 text-xs">
                      <Upload className="w-4 h-4 text-[#0054A6]" />
                      <span>
                        {attachment ? attachment.fileName : 'Klik untuk memilih foto atau dokumen bukti mitigasi'}
                      </span>
                    </div>
                    <input
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.xlsx"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Catatan Tambahan</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · Ref {inspectRecord.pcraData?.linkedPcraCode || inspectRecord.documentRef || '-'}
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">{inspectRecord.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                <div className={`grid grid-cols-2 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Proyek & Lokasi</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pcraData?.projectName || '-'}
                    </div>
                    <div className="text-slate-500">{inspectRecord.location}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">PIC & Tenggat</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.pic}</div>
                    <div className="text-slate-500">
                      Tenggat: {inspectRecord.dueDate || '-'} · Progres: {inspectRecord.pcraData?.progressPct ?? inspectRecord.numericValue ?? 0}%
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold mb-1">Uraian Mitigasi & Hasil Lapangan</div>
                  <p className={`rounded-xl border p-3 ${subtleSurface}`}>
                    {inspectRecord.pcraData?.mitigationSummary || inspectRecord.rcaSummary || inspectRecord.notes || '-'}
                  </p>
                </div>

                {inspectRecord.attachment?.dataUrl && (
                  <div className={`rounded-xl border p-3 space-y-2 ${subtleSurface}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Dokumentasi Bukti Mitigasi</span>
                      <a
                        href={inspectRecord.attachment.dataUrl}
                        download={inspectRecord.attachment.fileName}
                        className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 font-semibold hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh ({inspectRecord.attachment.fileName})
                      </a>
                    </div>
                    {inspectRecord.attachment.mimeType.startsWith('image/') && (
                      <img
                        src={inspectRecord.attachment.dataUrl}
                        alt={inspectRecord.attachment.fileName}
                        className="max-h-64 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                      />
                    )}
                  </div>
                )}

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Penyelesaian Mitigasi</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi lapangan..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tandai Selesai & Terverifikasi
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                      >
                        Perlu Perbaikan Lanjutan
                      </button>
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
