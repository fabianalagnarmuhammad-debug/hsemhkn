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
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileDown,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Siren,
  Upload,
  Users,
  X,
  XCircle,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  DISASTER_DRILL_CATEGORIES,
  DISASTER_DRILL_CHECKLIST_ITEMS,
  DISASTER_DRILL_SUBCATEGORY,
  DISASTER_LOCATIONS,
  computeDrillScore,
  createDrillChecklist,
  isDisasterDrillRecord,
  resolveDisasterDrillCategory,
  type DisasterDrillCategory,
} from '../data/emergencyDisasterConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildDisasterDrillArchiveReport,
  buildDisasterDrillReportFormReport,
  buildSingleDisasterDrillReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { DisasterDrillReportFormModal } from './DisasterDrillReportFormModal';
import {
  DISASTER_DRILL_CONCLUSION_AREAS,
  DISASTER_DRILL_EVALUATION_AREAS,
  DISASTER_DRILL_REPORT_FORM_CODE,
  countDisasterDrillEvaluation,
  isDisasterDrillActionPlanFilled,
} from '../utils/disasterDrillReportForm';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface DisasterDrillHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface DisasterDrillSectionProps {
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

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DisasterDrillSection = forwardRef<DisasterDrillHandle, DisasterDrillSectionProps>(
  function DisasterDrillSection(
    {
      user,
      theme,
      records,
      onCreateRecord,
      onUpdateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onOpenPrintReport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const isAdmin = user.role === 'ADMIN';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const drillRecords = useMemo(
      () =>
        records
          .filter(isDisasterDrillRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [categoryFilter, setCategoryFilter] = useState<'ALL' | DisasterDrillCategory>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Form state
    const [formOpen, setFormOpen] = useState(false);
    const [category, setCategory] = useState<DisasterDrillCategory>(
      'Simulasi Penanggulangan Wabah / KLB'
    );
    const [title, setTitle] = useState('');
    const [scenarioDetail, setScenarioDetail] = useState('');
    const [location, setLocation] = useState(DISASTER_LOCATIONS[1]);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [responseMinutes, setResponseMinutes] = useState('6.5');
    const [participants, setParticipants] = useState('40');
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [checklist, setChecklist] = useState<ChecklistItem[]>(() => createDrillChecklist(true));
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Formulir Laporan Drill Emergency Bencana (MHKN/K3/034/2025-00)
    const [reportFormOpen, setReportFormOpen] = useState(false);
    const [editingReport, setEditingReport] = useState<HseRecord | null>(null);

    // Detail modal state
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
      const wabahCount = drillRecords.filter(
        (r) => resolveDisasterDrillCategory(r) === 'Simulasi Penanggulangan Wabah / KLB'
      ).length;
      const withDocCount = drillRecords.filter((r) => Boolean(r.attachment?.fileName)).length;
      const totalParticipants = drillRecords.reduce(
        (acc, r) => acc + (typeof r.numericTarget === 'number' ? r.numericTarget : 0),
        0
      );
      return {
        total: drillRecords.length,
        wabahCount,
        withDocCount,
        totalParticipants,
      };
    }, [drillRecords]);

    const ym = useYearMonthFilter(drillRecords, (rec) => rec.date);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        const cat = resolveDisasterDrillCategory(rec);
        if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
        if (!q) return true;
        const d = rec.disasterDrillReportData;
        const payloadHay = d
          ? [
              DISASTER_DRILL_REPORT_FORM_CODE,
              d.koordinatorSimulasi,
              d.tipeSimulasi,
              d.deskripsiSimulasi,
              d.lokasi,
              d.unitKerjaTerlibat,
              d.tujuanUmum,
              d.namaPetugasPencatat,
              d.catatanPenting,
              d.simpulanSingkat,
              d.namaK3l ?? '',
              d.namaKadeptFmsga ?? '',
              d.namaHospitalDirector ?? '',
              ...Object.values(d.evaluasi ?? {}).flatMap((entry: { value: string; keterangan: string }) => [
                entry.value,
                entry.keterangan,
              ]),
              ...Object.values(d.rencanaAksi ?? {}).flatMap((plan: { isu: string; rencana: string; pic: string; deadline: string; keterangan: string }) => [
                plan.isu,
                plan.rencana,
                plan.pic,
                plan.deadline,
                plan.keterangan,
              ]),
            ]
          : [];
        return [
          rec.code,
          rec.title,
          rec.subCategory,
          rec.flowDetail ?? '',
          rec.location,
          cat,
          rec.rcaSummary ?? '',
          rec.notes ?? '',
          rec.attachment?.fileName ?? '',
          rec.pic,
          ...payloadHay,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, categoryFilter, searchQuery]);

    // Aksi utama: formulir Laporan Drill Emergency Bencana.
    const openCreateModal = () => {
      setCategory(
        categoryFilter !== 'ALL' ? categoryFilter : 'Simulasi Penanggulangan Wabah / KLB'
      );
      setEditingReport(null);
      setReportFormOpen(true);
    };

    const openEditReportModal = (rec: HseRecord) => {
      setCategory(resolveDisasterDrillCategory(rec));
      setEditingReport(rec);
      setReportFormOpen(true);
    };

    // Modal lama: input/unggah arsip simulasi.
    const openArchiveModal = () => {
      setCategory(
        categoryFilter !== 'ALL' ? categoryFilter : 'Simulasi Penanggulangan Wabah / KLB'
      );
      setTitle('');
      setScenarioDetail('');
      setLocation(DISASTER_LOCATIONS[1]);
      setDate(new Date().toISOString().slice(0, 10));
      setResponseMinutes('6.5');
      setParticipants('40');
      setPic(user.name);
      setNotes('');
      setChecklist(createDrillChecklist(true));
      setAttachment(undefined);
      setFormError('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildDisasterDrillArchiveReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const formScore = useMemo(() => computeDrillScore(checklist), [checklist]);

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran dokumen laporan simulasi maksimal 4 MB.');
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

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !location.trim()) {
        setFormError('Judul laporan simulasi dan lokasi pelaksanaan wajib diisi.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      try {
        const hasFinding = formScore.findings.length > 0;
        const resp = Number(responseMinutes);
        const part = Math.max(0, Math.round(Number(participants) || 0));
        await onCreateRecord({
          moduleId: 'k3_kedaruratan_bencana',
          subCategory: DISASTER_DRILL_SUBCATEGORY,
          title: title.trim(),
          flowDetail: scenarioDetail.trim() || category,
          reportTitle: `Laporan Simulasi (${category}) — ${title.trim()}`,
          location: location.trim(),
          date,
          pic: pic.trim() || user.name,
          assigneeUnit: 'QR',
          riskLevel: hasFinding ? 'Sedang' : 'Rendah',
          numericValue: Number.isFinite(resp) ? resp : 0,
          numericTarget: part,
          numericUnit: 'Menit',
          status: hasFinding ? 'Perlu Tindak Lanjut' : 'Selesai',
          documentRef: category,
          rcaSummary:
            scenarioDetail.trim() || `Pelaksanaan ${category} di ${location.trim()}.`,
          checklist: checklist.map((c) => ({
            id: c.id,
            label: c.label,
            checked: c.checked,
            note: c.note?.trim() || undefined,
          })),
          notes:
            notes.trim() ||
            (hasFinding
              ? `${formScore.findings.length} poin evaluasi simulasi memerlukan tindak lanjut perbaikan.`
              : `Simulasi terlaksana dengan ${part} peserta dan waktu respons ${resp || '-'} menit.`),
          attachment,
        });
        setFormOpen(false);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Gagal menyimpan arsip laporan simulasi.'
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
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

    return (
      <div className="space-y-4">
        {/* Banner */}
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
            <Siren className="w-4 h-4 shrink-0" />
            <span>Pelaksanaan Simulasi Wabah &amp; Kedaruratan Bencana (Disaster Drill Archive)</span>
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
              <span>Export Rekap Simulasi</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openArchiveModal}
                className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                    : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Input / Unggah Arsip Simulasi</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Isi Laporan Drill Bencana</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Total Laporan Simulasi Terarsip</p>
            <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
              {summary.total} Laporan
            </p>
            <p className={`text-[11px] mt-1 ${subtleText}`}>
              {summary.wabahCount} Simulasi Wabah/KLB · {summary.total - summary.wabahCount} Bencana &amp; Code Drill
            </p>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Total Peserta Terlibat</p>
            <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
              {summary.totalParticipants} Orang
            </p>
            <p className={`text-[11px] mt-1 ${subtleText}`}>
              Lintas unit klinis, keperawatan, FMSGA &amp; sekuriti
            </p>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Dokumen Lampiran Terunggah</p>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {summary.withDocCount} Berkas
            </p>
            <p className={`text-[11px] mt-1 ${subtleText}`}>
              {isAdmin
                ? 'Admin dapat mengunggah laporan PDF/Word/Foto hingga 4 MB'
                : 'Tersedia untuk diunduh dan dievaluasi tim verifikator'}
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 ${cardSurface}`}>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | DisasterDrillCategory)}
            aria-label="Filter kategori simulasi bencana"
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          >
            <option value="ALL">Semua Kategori Simulasi ({drillRecords.length})</option>
            {DISASTER_DRILL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <YearMonthFilter
            idPrefix="disaster-drill"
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

          <div className="relative flex-1 min-w-[200px] lg:max-w-sm lg:ml-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari skenario wabah, Code Green/Yellow, lokasi..."
              className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            />
          </div>
        </div>

        {/* Archive Table */}
        <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px] text-xs">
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
                  <th className="py-3 px-3">Kategori &amp; Judul Laporan Simulasi</th>
                  <th className="py-3 px-3">Peserta &amp; Respons</th>
                  <th className="py-3 px-3">Evaluasi</th>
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
                        Belum ada laporan simulasi bencana.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const cat = resolveDisasterDrillCategory(rec);
                    const score = computeDrillScore(rec.checklist);
                    const reportData = rec.disasterDrillReportData;
                    const evalCounts = reportData
                      ? countDisasterDrillEvaluation(reportData.evaluasi)
                      : null;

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
                          <div className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-300">
                            {cat}
                          </div>
                          <div className="font-semibold mt-0.5">{rec.title}</div>
                          {reportData && (
                            <span className="inline-block mt-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                              Laporan Drill · {DISASTER_DRILL_REPORT_FORM_CODE}
                            </span>
                          )}
                          <div className={`text-[11px] mt-0.5 ${subtleText}`}>{rec.location}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                          {reportData ? (
                            <>
                              <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                                <Clock className="w-3 h-3 text-[#0054A6] dark:text-sky-400" />
                                <span>
                                  {reportData.pukulMulai
                                    ? `${reportData.pukulMulai}${reportData.pukulSelesai ? `–${reportData.pukulSelesai}` : ''}`
                                    : reportData.tipeSimulasi || '-'}
                                </span>
                              </div>
                              {reportData.koordinatorSimulasi && (
                                <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${subtleText}`}>
                                  <Users className="w-3 h-3" />
                                  <span>{reportData.koordinatorSimulasi}</span>
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                                <Clock className="w-3 h-3 text-[#0054A6] dark:text-sky-400" />
                                <span>
                                  {typeof rec.numericValue === 'number'
                                    ? `${rec.numericValue} ${rec.numericUnit || 'Menit'}`
                                    : '-'}
                                </span>
                              </div>
                              {typeof rec.numericTarget === 'number' && rec.numericTarget > 0 && (
                                <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${subtleText}`}>
                                  <Users className="w-3 h-3" />
                                  <span>{rec.numericTarget} Peserta</span>
                                </div>
                              )}
                            </>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                          {evalCounts ? (
                            <>
                              <span
                                className={`font-semibold ${
                                  evalCounts.tidak === 0 && evalCounts.sebagian === 0
                                    ? 'text-[#00A651] dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-300'
                                }`}
                              >
                                {evalCounts.yaLengkap}/{evalCounts.total} Ya, Lengkap
                              </span>
                              {(evalCounts.sebagian > 0 || evalCounts.tidak > 0) && (
                                <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                                  {evalCounts.sebagian} Sebagian · {evalCounts.tidak} Tidak
                                </div>
                              )}
                            </>
                          ) : score.total > 0 ? (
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
                            <span className={subtleText}>Terarsip</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {rec.attachment?.dataUrl ? (
                            <a
                              href={rec.attachment.dataUrl}
                              download={rec.attachment.fileName}
                              className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 hover:underline font-medium max-w-[160px]"
                              title={rec.attachment.fileName}
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{rec.attachment.fileName}</span>
                            </a>
                          ) : (
                            <span className={subtleText}>Laporan Digital</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-semibold">
                          <span
                            className={
                              rec.status === 'Selesai' || rec.status === 'Sesuai'
                                ? 'text-[#00A651] dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-300'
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
                            {reportData && (
                              <button
                                type="button"
                                onClick={() => openEditReportModal(rec)}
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
                                onOpenPrintReport(
                                  reportData
                                    ? buildDisasterDrillReportFormReport(rec, user.name)
                                    : buildSingleDisasterDrillReport(rec, user.name)
                                )
                              }
                              aria-label={`Export laporan simulasi ${rec.code}`}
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

        {/* CREATE / UPLOAD DISASTER DRILL MODAL */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Input & Arsip Laporan Simulasi Bencana"
          >
            <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Arsip Disaster Drill · Penanggulangan Wabah &amp; Kedaruratan Bencana
                  </p>
                  <h3 className="font-display font-bold text-lg">
                    Input &amp; Unggah Laporan Simulasi Bencana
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Kategori Simulasi *</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as DisasterDrillCategory)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    >
                      {DISASTER_DRILL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Lokasi / Unit Terlibat *</label>
                    <input
                      type="text"
                      list="drill-locs-list"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    <datalist id="drill-locs-list">
                      {DISASTER_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Judul Laporan Simulasi *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Laporan Simulasi Penanggulangan Wabah & Aktivasi Isolasi Semester II 2026"
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tgl Pelaksanaan *</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Waktu Respons (Menit)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={300}
                      value={responseMinutes}
                      onChange={(e) => setResponseMinutes(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Jumlah Peserta</label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      value={participants}
                      onChange={(e) => setParticipants(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Koordinator / PIC</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Ringkasan Skenario Simulasi *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={scenarioDetail}
                    onChange={(e) => setScenarioDetail(e.target.value)}
                    placeholder="Contoh: Skenario penerimaan pasien suspek wabah airborne di IGD hingga transfer ke ruang isolasi tekanan negatif..."
                    className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>

                {/* Upload Archive File */}
                <div
                  className={`rounded-xl border border-dashed p-3.5 space-y-2 ${
                    isDark ? 'border-sky-700/70 bg-sky-950/20' : 'border-[#0054A6]/40 bg-[#F4F9FD]'
                  }`}
                >
                  <label className="block text-xs font-semibold text-[#0054A6] dark:text-sky-300">
                    Unggah Dokumen Laporan Simulasi (PDF, Word, Excel, atau Foto — Maks. 4 MB)
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Pilih File Dokumen</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                    {attachment ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#00A651] dark:text-emerald-400 font-semibold">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[260px]">
                          {attachment.fileName} ({formatBytes(attachment.sizeBytes)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAttachment(undefined)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          aria-label="Hapus berkas"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ) : (
                      <span className={`text-[11px] ${subtleText}`}>
                        Belum ada file dipilih (opsional, tetap tersimpan sebagai arsip digital).
                      </span>
                    )}
                  </div>
                </div>

                {/* 6-Item Drill Evaluation Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">Indikator Evaluasi Pelaksanaan Simulasi</label>
                    <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                      {formScore.passed}/{formScore.total} Terlaksana
                    </span>
                  </div>
                  <div className="space-y-2">
                    {checklist.map((item, idx) => {
                      const tpl = DISASTER_DRILL_CHECKLIST_ITEMS[idx];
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
                                <span>Baik</span>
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
                                <span>Perbaikan</span>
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
                              placeholder="Catat temuan / rekomendasi perbaikan pasca-simulasi..."
                              className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Hasil Debriefing &amp; Rencana Tindak Lanjut
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Waktu evakuasi sesuai target; rekomendasi penambahan rambu jalur isolasi dan briefing shift malam."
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
                    {submitting ? 'Menyimpan...' : 'Simpan Arsip Simulasi'}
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
            aria-label={`Detail Simulasi ${inspectRecord.code}`}
          >
            <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · {resolveDisasterDrillCategory(inspectRecord)}
                    {inspectRecord.disasterDrillReportData &&
                      ` · Laporan Drill · ${DISASTER_DRILL_REPORT_FORM_CODE}`}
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
                    <p className={subtleText}>Tanggal</p>
                    <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
                  </div>
                  <div>
                    <p className={subtleText}>Waktu Respons</p>
                    <p className="font-mono font-semibold mt-0.5 tabular-nums">
                      {typeof inspectRecord.numericValue === 'number'
                        ? `${inspectRecord.numericValue} ${inspectRecord.numericUnit || 'Menit'}`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className={subtleText}>Jumlah Peserta</p>
                    <p className="font-mono font-semibold mt-0.5 tabular-nums">
                      {typeof inspectRecord.numericTarget === 'number' && inspectRecord.numericTarget > 0
                        ? `${inspectRecord.numericTarget} Orang`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className={subtleText}>Status</p>
                    <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                      {inspectRecord.status}
                    </p>
                  </div>
                </div>

                {inspectRecord.rcaSummary && (
                  <div
                    className={`rounded-xl border p-3 ${
                      isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'
                    }`}
                  >
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Skenario Simulasi</p>
                    <p className="mt-0.5 leading-relaxed">{inspectRecord.rcaSummary}</p>
                  </div>
                )}

                {inspectRecord.disasterDrillReportData &&
                  (() => {
                    const d = inspectRecord.disasterDrillReportData;
                    const counts = countDisasterDrillEvaluation(d.evaluasi);
                    const filledPlans = DISASTER_DRILL_CONCLUSION_AREAS.filter((area) =>
                      isDisasterDrillActionPlanFilled(d.rencanaAksi?.[area.id])
                    );
                    const infoRows: Array<[string, string]> = [
                      ['Tanggal simulasi', formatDateId(d.tanggalSimulasi)],
                      ['Koordinator simulasi', d.koordinatorSimulasi],
                      [
                        'Tipe simulasi',
                        [d.tipeSimulasi, d.deskripsiSimulasi].filter(Boolean).join(' — '),
                      ],
                      ['Melibatkan komunitas secara luas', d.melibatkanKomunitas],
                      ['Melibatkan pimpinan-pimpinan tertinggi', d.melibatkanPimpinan],
                      ['Lokasi', d.lokasi],
                      ['Unit kerja yang terlibat', d.unitKerjaTerlibat],
                      [
                        'Waktu simulasi',
                        [
                          d.estimasiMulai && `Estimasi mulai ${d.estimasiMulai}`,
                          d.pukulMulai && `Dimulai pukul ${d.pukulMulai}`,
                          d.estimasiSelesai && `Estimasi selesai ${d.estimasiSelesai}`,
                          d.pukulSelesai && `Selesai pukul ${d.pukulSelesai}`,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      ],
                      ['Tujuan umum simulasi', d.tujuanUmum],
                      ['Nama petugas pencatat', d.namaPetugasPencatat],
                      ['Catatan-catatan penting', d.catatanPenting],
                    ];
                    return (
                      <div className="space-y-3">
                        <div
                          className={`rounded-xl border p-3 space-y-1.5 ${
                            isDark
                              ? 'border-slate-800 bg-slate-900/60'
                              : 'border-[#DCE7F3] bg-[#F8FBFE]'
                          }`}
                        >
                          <p className={`text-[11px] font-semibold ${subtleText}`}>
                            Informasi Latar Belakang · {DISASTER_DRILL_REPORT_FORM_CODE}
                          </p>
                          {infoRows
                            .filter(([, value]) => value.trim() !== '')
                            .map(([label, value]) => (
                              <p key={label} className="leading-relaxed">
                                <span className={`font-semibold ${subtleText}`}>{label}: </span>
                                {value}
                              </p>
                            ))}
                        </div>

                        <div
                          className={`rounded-xl border p-3 space-y-1.5 ${
                            isDark
                              ? 'border-slate-800 bg-slate-900/60'
                              : 'border-[#DCE7F3] bg-[#F8FBFE]'
                          }`}
                        >
                          <p className={`text-[11px] font-semibold ${subtleText}`}>
                            Evaluasi Simulasi
                          </p>
                          <p className="font-mono tabular-nums">
                            {counts.yaLengkap}/{counts.total} Ya, Lengkap · {counts.sebagian}{' '}
                            Sebagian · {counts.tidak} Tidak · {counts.na} N/A ·{' '}
                            {counts.belumDiisi} Belum diisi
                          </p>
                          {DISASTER_DRILL_EVALUATION_AREAS.map((area) => {
                            const areaYa = area.items.filter(
                              (item) => d.evaluasi?.[item.id]?.value === 'Ya, Lengkap'
                            ).length;
                            return (
                              <p
                                key={area.id}
                                className="flex items-center justify-between gap-3"
                              >
                                <span>{area.label}</span>
                                <span className="font-mono tabular-nums whitespace-nowrap">
                                  {areaYa}/{area.items.length}
                                </span>
                              </p>
                            );
                          })}
                        </div>

                        {filledPlans.length > 0 && (
                          <div
                            className={`rounded-xl border p-3 space-y-2 ${
                              isDark
                                ? 'border-slate-800 bg-slate-900/60'
                                : 'border-[#DCE7F3] bg-[#F8FBFE]'
                            }`}
                          >
                            <p className={`text-[11px] font-semibold ${subtleText}`}>
                              Rencana Aksi (Simpulan dan Perencanaan Aksi)
                            </p>
                            {filledPlans.map((area) => {
                              const plan = d.rencanaAksi[area.id];
                              return (
                                <div key={area.id}>
                                  <p className="font-semibold">{area.label}</p>
                                  {plan.isu && <p>Isu / Konklusi: {plan.isu}</p>}
                                  {plan.rencana && (
                                    <p>Rencana Tindak Lanjut: {plan.rencana}</p>
                                  )}
                                  {(plan.pic || plan.deadline) && (
                                    <p className={subtleText}>
                                      {plan.pic && `PIC: ${plan.pic}`}
                                      {plan.pic && plan.deadline && ' · '}
                                      {plan.deadline &&
                                        `Deadline: ${formatDateId(plan.deadline)}`}
                                    </p>
                                  )}
                                  {plan.keterangan && <p>Keterangan: {plan.keterangan}</p>}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <p className={subtleText}>
                          Pembuat Laporan (K3L): {d.namaK3l || '-'} · Mengetahui Kadept
                          FMS-GA: {d.namaKadeptFmsga || '-'} · Hospital Director:{' '}
                          {d.namaHospitalDirector || '-'}
                        </p>
                      </div>
                    );
                  })()}

                {inspectRecord.attachment?.dataUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE7F3] dark:border-slate-800 px-3.5 py-2.5">
                    <div className="inline-flex items-center gap-2 min-w-0">
                      <Paperclip className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                      <span className="font-medium truncate">
                        {inspectRecord.attachment.fileName} (
                        {formatBytes(inspectRecord.attachment.sizeBytes)})
                      </span>
                    </div>
                    <a
                      href={inspectRecord.attachment.dataUrl}
                      download={inspectRecord.attachment.fileName}
                      className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Berkas</span>
                    </a>
                  </div>
                )}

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
                          {item.checked ? 'Terlaksana' : 'Perlu Perbaikan'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {inspectRecord.notes && (
                  <div>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>
                      {inspectRecord.disasterDrillReportData
                        ? 'Simpulan Singkat dari Simulasi Kedaruratan'
                        : 'Hasil Debriefing & Tindak Lanjut'}
                    </p>
                    <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  {canVerify && (
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi laporan simulasi..."
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          inspectRecord.disasterDrillReportData
                            ? buildDisasterDrillReportFormReport(inspectRecord, user.name)
                            : buildSingleDisasterDrillReport(inspectRecord, user.name)
                        )
                      }
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export Laporan</span>
                    </button>

                    {canVerify && (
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
                          onClick={() => handleVerify('Selesai')}
                          className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verifikasi Selesai</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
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

        <DisasterDrillReportFormModal
          user={user}
          theme={theme}
          open={reportFormOpen}
          editing={editingReport}
          category={category}
          onCategoryChange={setCategory}
          onClose={() => {
            setReportFormOpen(false);
            setEditingReport(null);
          }}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
        />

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
