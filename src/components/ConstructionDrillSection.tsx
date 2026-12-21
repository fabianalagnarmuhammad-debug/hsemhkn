import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileDown,
  Lock,
  Paperclip,
  Plus,
  Search,
  Siren,
  Upload,
  Users,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  CONSTRUCTION_DRILL_CATEGORIES,
  CONSTRUCTION_DRILL_SUBCATEGORY,
  CONSTRUCTION_LOCATIONS,
  computeConstructionDrillScore,
  createConstructionDrillChecklist,
  isConstructionDisasterDrillRecord,
  isPcraRiskAssessmentRecord,
  type ConstructionDrillCategory,
} from '../data/constructionRenovationConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildConstructionDrillArchiveReport,
  buildSingleConstructionDrillReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface ConstructionDrillHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface ConstructionDrillSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export const ConstructionDrillSection = forwardRef<
  ConstructionDrillHandle,
  ConstructionDrillSectionProps
>(function ConstructionDrillSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const isAdmin = user.role === 'ADMIN';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const assessmentProjects = useMemo(
    () => records.filter(isPcraRiskAssessmentRecord),
    [records]
  );

  const drillRecords = useMemo(
    () =>
      records
        .filter(isConstructionDisasterDrillRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ConstructionDrillCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Admin Create/Upload modal state
  const [formOpen, setFormOpen] = useState(false);
  const [linkedPcraCode, setLinkedPcraCode] = useState('');
  const [projectName, setProjectName] = useState('');
  const [contractorName, setContractorName] = useState('');
  const [category, setCategory] = useState<ConstructionDrillCategory>(
    CONSTRUCTION_DRILL_CATEGORIES[0]
  );
  const [title, setTitle] = useState('');
  const [scenarioDetail, setScenarioDetail] = useState('');
  const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [responseMinutes, setResponseMinutes] = useState('4.2');
  const [participants, setParticipants] = useState('24');
  const [pic, setPic] = useState(user.name);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createConstructionDrillChecklist(true)
  );
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Inspect modal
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
    const withDocs = drillRecords.filter((r) => Boolean(r.attachment?.fileName)).length;
    const totalParticipants = drillRecords.reduce(
      (acc, r) => acc + (typeof r.numericTarget === 'number' ? r.numericTarget : 0),
      0
    );
    const avgResponse =
      drillRecords.length > 0
        ? (
            drillRecords.reduce(
              (acc, r) => acc + (typeof r.numericValue === 'number' ? r.numericValue : 0),
              0
            ) / drillRecords.length
          ).toFixed(1)
        : '0.0';
    return { total: drillRecords.length, withDocs, totalParticipants, avgResponse };
  }, [drillRecords]);

  const ym = useYearMonthFilter(drillRecords, (rec) => rec.date);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ym.filtered.filter((rec) => {
      const cat = (rec.pcraData?.drillScenarioCategory ||
        rec.documentRef ||
        CONSTRUCTION_DRILL_CATEGORIES[0]) as ConstructionDrillCategory;
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        cat,
        rec.pcraData?.projectName ?? '',
        rec.pcraData?.contractorName ?? '',
        rec.location,
        rec.rcaSummary ?? '',
        rec.attachment?.fileName ?? '',
        rec.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, ym.filtered, searchQuery]);

  const resetForm = () => {
    const firstProj = assessmentProjects[0];
    setLinkedPcraCode(firstProj?.code || '');
    setProjectName(firstProj?.pcraData?.projectName || '');
    setContractorName(firstProj?.pcraData?.contractorName || '');
    setLocation(firstProj?.location || CONSTRUCTION_LOCATIONS[0]);
    setCategory(CONSTRUCTION_DRILL_CATEGORIES[0]);
    setTitle('');
    setScenarioDetail('');
    setDate(new Date().toISOString().slice(0, 10));
    setResponseMinutes('4.2');
    setParticipants('24');
    setPic(user.name);
    setNotes('');
    setChecklist(createConstructionDrillChecklist(true));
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

  const openCreate = () => {
    if (!isAdmin) return;
    resetForm();
    setFormOpen(true);
  };

  const handleExportAll = () => {
    onOpenPrintReport(buildConstructionDrillArchiveReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: openCreate,
    openExportReport: handleExportAll,
  }));

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFormError('Ukuran dokumen Laporan Simulasi maksimal 4 MB.');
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

  const toggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c))
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!title.trim()) {
      setFormError('Judul Laporan Simulasi Kedaruratan Konstruksi wajib diisi.');
      return;
    }
    const score = computeConstructionDrillScore(checklist);
    setSubmitting(true);
    setFormError('');
    try {
      await onCreateRecord({
        moduleId: 'k3_konstruksi_renovasi',
        subCategory: CONSTRUCTION_DRILL_SUBCATEGORY,
        title: title.trim(),
        reportTitle: `Laporan Simulasi Kedaruratan Konstruksi — ${title.trim()}`,
        location,
        date,
        status: score.percentage >= 80 ? 'Selesai' : 'Perlu Tindak Lanjut',
        riskLevel: score.percentage >= 85 ? 'Rendah' : 'Sedang',
        pic: pic.trim() || user.name,
        documentRef: category,
        numericValue: Number(responseMinutes) || 0,
        numericTarget: Number(participants) || 0,
        numericUnit: 'Menit',
        rcaSummary: scenarioDetail.trim() || undefined,
        checklist,
        notes: notes.trim() || undefined,
        attachment,
        pcraData: {
          kind: 'construction_drill',
          linkedPcraCode: linkedPcraCode || undefined,
          projectName: projectName.trim() || title.trim(),
          contractorName: contractorName.trim() || '-',
          drillScenarioCategory: category,
        },
      });
      setFormOpen(false);
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan laporan simulasi.');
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
        verifyNote.trim() || `Verifikasi Laporan Simulasi Konstruksi oleh ${user.name}`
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
            Arsip Laporan Simulasi
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Skenario masa konstruksi</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Peserta Terlatih
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
            {summary.totalParticipants}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Staf RS & pekerja kontraktor</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rata-rata Waktu Respons
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.avgResponse} <span className="text-xs font-normal text-slate-500">mnt</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Target tanggap darurat &lt; 5 mnt</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Dokumen Terlampir
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {summary.withDocs}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Arsip PDF / DOCX / Foto</p>
        </div>
      </div>

      {/* Archive Panel */}
      <div className={`rounded-xl border p-3.5 ${surface}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari laporan simulasi, proyek, kontraktor..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'ALL' | ConstructionDrillCategory)
              }
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="ALL">Semua Skenario Simulasi</option>
              {CONSTRUCTION_DRILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <YearMonthFilter
              idPrefix="construction-drill"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="laporan"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Arsip
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat / Unggah Laporan Simulasi
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                <Lock className="w-3.5 h-3.5" />
                Input khusus Admin HSE
              </span>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3">Kode & Tanggal</th>
                <th className="py-2.5 px-3">Judul & Skenario Simulasi</th>
                <th className="py-2.5 px-3">Proyek & Kontraktor</th>
                <th className="py-2.5 px-3">Respons & Peserta</th>
                <th className="py-2.5 px-3">Evaluasi & Dokumen</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada arsip laporan simulasi wabah & kedaruratan masa konstruksi.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const score = computeConstructionDrillScore(rec.checklist);
                  const cat =
                    rec.pcraData?.drillScenarioCategory ||
                    rec.documentRef ||
                    'Simulasi Kedaruratan Konstruksi';
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">{rec.date}</div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-sm">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {rec.title}
                        </div>
                        <div className="text-[11px] text-[#0054A6] dark:text-sky-400 mt-0.5 font-medium">
                          {cat}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-xs">
                        <div className="font-medium">{rec.pcraData?.projectName || '-'}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rec.pcraData?.contractorName || '-'} · {rec.location}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-[11px] font-mono tabular-nums">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {rec.numericValue ?? '-'} {rec.numericUnit || 'Menit'}
                        </div>
                        <div className="flex items-center gap-1 text-slate-500 mt-0.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {rec.numericTarget ?? '-'} Peserta
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                        <div className="font-mono font-semibold text-[#00A651] dark:text-emerald-400">
                          {score.passed}/{score.total} Indikator ({score.percentage}%)
                        </div>
                        <div className="mt-0.5">
                          {rec.attachment?.fileName ? (
                            <a
                              href={rec.attachment.dataUrl}
                              download={rec.attachment.fileName}
                              className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 hover:underline"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span className="max-w-[140px] truncate">{rec.attachment.fileName}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">{rec.status}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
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
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(buildSingleConstructionDrillReport(rec, user.name))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0054A6]/30 text-[11px] font-medium text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10"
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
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

      {/* Admin Create / Upload Modal */}
      {formOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
              <div className="flex items-center gap-2">
                <Siren className="w-4 h-4" />
                <div>
                  <h3 className="text-sm font-bold">
                    Catat / Unggah Laporan Simulasi Kedaruratan Konstruksi (Admin)
                  </h3>
                  <p className="text-[11px] text-sky-100">
                    Arsip laporan simulasi wabah & kedaruratan bencana selama masa konstruksi/renovasi
                  </p>
                </div>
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
                  <label className="block text-[11px] font-semibold mb-1">Referensi Proyek PCRA</label>
                  <select
                    value={linkedPcraCode}
                    onChange={(e) => handleSelectProject(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">-- Input Manual --</option>
                    {assessmentProjects.map((p) => (
                      <option key={p.id} value={p.code}>
                        {p.code} — {p.pcraData?.projectName || p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Skenario Simulasi *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ConstructionDrillCategory)}
                    className={inputClass}
                  >
                    {CONSTRUCTION_DRILL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">
                    Judul Laporan Simulasi *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Simulasi Code Red & Evakuasi Area Renovasi Ruang Isolasi ICU"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Kontraktor Terlibat</label>
                  <input
                    type="text"
                    value={contractorName}
                    onChange={(e) => setContractorName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Lokasi Simulasi</label>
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
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Tanggal Pelaksanaan</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Respons (Menit)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={responseMinutes}
                      onChange={(e) => setResponseMinutes(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Peserta (Orang)</label>
                    <input
                      type="number"
                      min="0"
                      value={participants}
                      onChange={(e) => setParticipants(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Ringkasan Skenario & Kronologi Simulasi
                </label>
                <textarea
                  rows={2}
                  value={scenarioDetail}
                  onChange={(e) => setScenarioDetail(e.target.value)}
                  placeholder="Jelaskan skenario kedaruratan selama proyek, respons pekerja kontraktor & unit sekitar..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {/* 8-item Evaluation Checklist */}
              <div>
                <label className="block text-[11px] font-semibold mb-1.5">
                  Indikator Evaluasi Simulasi Kedaruratan Konstruksi
                </label>
                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklist(item.id)}
                      className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg border text-left text-xs transition-colors ${
                        item.checked
                          ? 'border-[#00A651]/40 bg-[#00A651]/5 dark:bg-[#00A651]/10'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded shrink-0 ${
                          item.checked
                            ? 'bg-[#00A651] text-white'
                            : 'border border-slate-400 dark:border-slate-600'
                        }`}
                      >
                        {item.checked && <Check className="w-3 h-3" />}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Upload Laporan Simulasi */}
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Unggah Dokumen Laporan Simulasi (PDF / DOCX / XLSX / Foto, maks. 4 MB)
                </label>
                <label
                  className={`flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 cursor-pointer ${subtleSurface}`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <Upload className="w-4 h-4 text-[#0054A6]" />
                    <span>
                      {attachment
                        ? attachment.fileName
                        : 'Klik untuk memilih dokumen Laporan Simulasi Kedaruratan Konstruksi'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.xlsx,.xls,image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Catatan Evaluasi & Rekomendasi Perbaikan
                </label>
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
                  {submitting ? 'Menyimpan...' : 'Simpan & Arsipkan Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Modal */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {inspectRecord.pcraData?.drillScenarioCategory || inspectRecord.documentRef}
                </div>
                <h3 className="text-sm font-bold mt-0.5">{inspectRecord.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(buildSingleConstructionDrillReport(inspectRecord, user.name))
                  }
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0054A6] text-white text-xs font-semibold"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Proyek & Kontraktor</div>
                  <div className="font-semibold mt-0.5">{inspectRecord.pcraData?.projectName || '-'}</div>
                  <div className="text-slate-500">{inspectRecord.pcraData?.contractorName || '-'}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Lokasi & Tanggal</div>
                  <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                  <div className="text-slate-500 font-mono">{inspectRecord.date}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Waktu Respons</div>
                  <div className="font-semibold font-mono mt-0.5">
                    {inspectRecord.numericValue ?? '-'} {inspectRecord.numericUnit || 'Menit'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Peserta</div>
                  <div className="font-semibold font-mono mt-0.5">
                    {inspectRecord.numericTarget ?? '-'} Orang
                  </div>
                </div>
              </div>

              {inspectRecord.rcaSummary && (
                <div>
                  <div className="text-[11px] font-semibold mb-1">Ringkasan Skenario</div>
                  <p className={`rounded-xl border p-3 ${subtleSurface}`}>
                    {inspectRecord.rcaSummary}
                  </p>
                </div>
              )}

              {(inspectRecord.checklist?.length ?? 0) > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3">Indikator Evaluasi</th>
                        <th className="py-2 px-3 w-28 text-center">Hasil</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {inspectRecord.checklist!.map((c, idx) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 text-center font-mono">{idx + 1}</td>
                          <td className="py-2 px-3">
                            <div>{c.label}</div>
                            {c.note && (
                              <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                                Catatan: {c.note}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-semibold">
                            <span
                              className={
                                c.checked
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {c.checked ? 'Terlaksana' : 'Perbaikan'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {inspectRecord.attachment?.dataUrl && (
                <div className={`rounded-xl border p-3 flex items-center justify-between ${subtleSurface}`}>
                  <div className="flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-[#0054A6]" />
                    <span className="font-semibold">{inspectRecord.attachment.fileName}</span>
                  </div>
                  <a
                    href={inspectRecord.attachment.dataUrl}
                    download={inspectRecord.attachment.fileName}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0054A6] text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh Arsip
                  </a>
                </div>
              )}

              {canVerify && (
                <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                  <div className="font-semibold">Verifikasi Arsip Simulasi</div>
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi..."
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleVerify('Selesai')}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verifikasi & Tutup Arsip
                  </button>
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
});
