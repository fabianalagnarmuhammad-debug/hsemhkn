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
  CalendarClock,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  Paperclip,
  Plus,
  Search,
  Stethoscope,
  Upload,
  X,
  XCircle,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  HOSPITAL_HEALTH_UNITS,
  MCU_EXAM_TYPES,
  MCU_FITNESS_RESULTS,
  STAFF_MCU_CHECKLIST_ITEMS,
  STAFF_MCU_SUBCATEGORY,
  computeHealthChecklistScore,
  createHealthChecklist,
  evaluateMcuScheduleStatus,
  isStaffMcuRecord,
  resolveMcuExamType,
  type McuExamType,
  type McuFitnessResult,
} from '../data/occupationalHealthConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildSingleHealthRecordReport,
  buildStaffMcuReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface StaffHealthMonitoringHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface StaffHealthMonitoringSectionProps {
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

export const StaffHealthMonitoringSection = forwardRef<
  StaffHealthMonitoringHandle,
  StaffHealthMonitoringSectionProps
>(function StaffHealthMonitoringSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const mcuRecords = useMemo(
    () =>
      records
        .filter(isStaffMcuRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const ym = useYearMonthFilter(mcuRecords, (rec) => rec.date);

  const [examTypeFilter, setExamTypeFilter] = useState<'ALL' | McuExamType>('ALL');
  const [scheduleFilter, setScheduleFilter] = useState<'ALL' | 'aman' | 'segera' | 'lewat'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [examType, setExamType] = useState<McuExamType>('MCU Berkala Tahunan');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState(HOSPITAL_HEALTH_UNITS[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    return nextYear.toISOString().slice(0, 10);
  });
  const [examinedCount, setExaminedCount] = useState('25');
  const [targetCount, setTargetCount] = useState('25');
  const [fitnessResult, setFitnessResult] = useState<McuFitnessResult>('Fit to Work');
  const [pic, setPic] = useState(user.name);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createHealthChecklist(STAFF_MCU_CHECKLIST_ITEMS, true)
  );
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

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
    let totalStaff = 0;
    let soonOrOverdue = 0;
    let fitCount = 0;
    for (const rec of mcuRecords) {
      if (typeof rec.numericValue === 'number' && rec.numericUnit !== '%') {
        totalStaff += rec.numericValue;
      }
      const sched = evaluateMcuScheduleStatus(rec.dueDate);
      if (sched.state === 'segera' || sched.state === 'lewat') soonOrOverdue += 1;
      if ((rec.rcaSummary || 'Fit to Work').toLowerCase().includes('fit to work')) fitCount += 1;
    }
    return {
      totalPrograms: mcuRecords.length,
      totalStaff,
      soonOrOverdue,
      fitCount,
    };
  }, [mcuRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ym.filtered.filter((rec) => {
      const type = resolveMcuExamType(rec);
      if (examTypeFilter !== 'ALL' && type !== examTypeFilter) return false;
      if (scheduleFilter !== 'ALL') {
        const sched = evaluateMcuScheduleStatus(rec.dueDate);
        if (sched.state !== scheduleFilter) return false;
      }
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.location,
        type,
        rec.rcaSummary ?? '',
        rec.notes ?? '',
        rec.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [ym.filtered, examTypeFilter, scheduleFilter, searchQuery]);

  const openCreateModal = () => {
    setExamType(examTypeFilter !== 'ALL' ? examTypeFilter : 'MCU Berkala Tahunan');
    setTitle('');
    setLocation(HOSPITAL_HEALTH_UNITS[0]);
    const todayIso = new Date().toISOString().slice(0, 10);
    setDate(todayIso);
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setDueDate(nextYear.toISOString().slice(0, 10));
    setExaminedCount('20');
    setTargetCount('20');
    setFitnessResult('Fit to Work');
    setPic(user.name);
    setNotes('');
    setChecklist(createHealthChecklist(STAFF_MCU_CHECKLIST_ITEMS, true));
    setAttachment(undefined);
    setFormError('');
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildStaffMcuReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
  }));

  const formScore = useMemo(() => computeHealthChecklistScore(checklist), [checklist]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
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
      setFormError('Nama program / staf MCU dan unit kerja wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const done = Math.max(0, Number(examinedCount) || 0);
      const target = Math.max(done, Number(targetCount) || done || 1);
      const pct = Math.round((done / target) * 100);
      const needsFollowUp =
        fitnessResult === 'Perlu Tindak Lanjut Medis' || formScore.findings.length > 0 || done < target;

      await onCreateRecord({
        moduleId: 'k3_kesehatan_kerja',
        subCategory: STAFF_MCU_SUBCATEGORY,
        title: title.trim(),
        flowDetail: `${fitnessResult} · ${done}/${target} Staf (${pct}%)`,
        reportTitle: `Rekap ${examType} — ${title.trim()}`,
        location: location.trim(),
        date,
        dueDate: dueDate || undefined,
        pic: pic.trim() || user.name,
        assigneeUnit: 'Human Capital',
        riskLevel: fitnessResult === 'Perlu Tindak Lanjut Medis' ? 'Tinggi' : 'Rendah',
        numericValue: done,
        numericTarget: target,
        numericUnit: 'Staf',
        status: needsFollowUp ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: examType,
        rcaSummary: fitnessResult,
        checklist: checklist.map((c) => ({
          id: c.id,
          label: c.label,
          checked: c.checked,
          note: c.note?.trim() || undefined,
        })),
        notes:
          notes.trim() ||
          `Pelaksanaan ${examType} mencakup ${done}/${target} staf dengan hasil kelaikan kerja: ${fitnessResult}.`,
        attachment,
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data pemeriksaan kesehatan staf.');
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
      {/* Intro Banner */}
      <div
        className={`rounded-xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
          <Stethoscope className="w-4 h-4 shrink-0" />
          <span>Monitoring Pemeriksaan Kesehatan Staf — MCU Berkala &amp; Pemeriksaan Khusus</span>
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
            <span>Export Rekap MCU</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Input Pemeriksaan MCU</span>
          </button>
        </div>
      </div>

      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Program &amp; Rekap MCU Tercatat</p>
          <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
            {summary.totalPrograms} Rekap
          </p>
          <p className={`text-[11px] mt-1 ${subtleText}`}>
            MCU Berkala Tahunan &amp; Pemeriksaan Khusus Unit
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Total Staf Terperiksa (Rekap Khusus)</p>
          <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
            {summary.totalStaff} Staf
          </p>
          <p className={`text-[11px] mt-1 ${subtleText}`}>
            {summary.fitCount}/{summary.totalPrograms} kelompok berstatus Fit to Work
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Pemantauan Jadwal MCU Berikutnya</p>
          <p
            className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
              summary.soonOrOverdue > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-[#00A651] dark:text-emerald-400'
            }`}
          >
            {summary.soonOrOverdue} Jadwal
          </p>
          <p className={`text-[11px] mt-1 ${subtleText}`}>
            {summary.soonOrOverdue === 0
              ? 'Seluruh jadwal MCU dalam batas aman'
              : 'Mendekati jatuh tempo (≤ 60 hari) atau lewat jadwal'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-2">
          <YearMonthFilter
            idPrefix="staff-health-mcu"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={filteredRecords.length}
            countNoun="data"
          />
          <select
            value={examTypeFilter}
            onChange={(e) => setExamTypeFilter(e.target.value as 'ALL' | McuExamType)}
            aria-label="Filter jenis pemeriksaan kesehatan"
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          >
            <option value="ALL">Semua Jenis Pemeriksaan</option>
            {MCU_EXAM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={scheduleFilter}
            onChange={(e) =>
              setScheduleFilter(e.target.value as 'ALL' | 'aman' | 'segera' | 'lewat')
            }
            aria-label="Filter status jadwal MCU"
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          >
            <option value="ALL">Semua Jadwal</option>
            <option value="aman">Jadwal Aman (&gt; 60 hari)</option>
            <option value="segera">Segera MCU (≤ 60 hari)</option>
            <option value="lewat">Lewat Jadwal</option>
          </select>
        </div>

        <div className="relative flex-1 lg:max-w-sm lg:ml-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari unit, program MCU, hasil kelaikan..."
            className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          />
        </div>
      </div>

      {/* MCU Table */}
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
                <th className="py-3 px-3">Jenis Pemeriksaan</th>
                <th className="py-3 px-3">Program / Unit Kerja</th>
                <th className="py-3 px-3">Tgl Periksa</th>
                <th className="py-3 px-3">Jadwal Berikutnya</th>
                <th className="py-3 px-3 text-center">Cakupan</th>
                <th className="py-3 px-3">Hasil Kelaikan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      Belum ada data pemeriksaan kesehatan staf.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const exam = resolveMcuExamType(rec);
                  const sched = evaluateMcuScheduleStatus(rec.dueDate);
                  const coverageText =
                    typeof rec.numericValue === 'number'
                      ? rec.numericTarget && rec.numericUnit !== '%'
                        ? `${rec.numericValue}/${rec.numericTarget} ${rec.numericUnit || 'Staf'}`
                        : `${rec.numericValue}${rec.numericUnit === '%' ? '%' : ` ${rec.numericUnit || 'Staf'}`}`
                      : '-';
                  const fitLabel = rec.rcaSummary || 'Fit to Work';
                  const isFit = fitLabel.toLowerCase().includes('fit to work');

                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#0054A6] dark:text-sky-300">
                        {exam}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{rec.title}</div>
                        <div className={`text-[11px] mt-0.5 ${subtleText}`}>{rec.location}</div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {formatDateId(rec.date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold tabular-nums">
                          {formatDateId(rec.dueDate)}
                        </div>
                        <div
                          className={`text-[11px] font-medium flex items-center gap-1 mt-0.5 ${
                            sched.state === 'lewat'
                              ? 'text-rose-600 dark:text-rose-400'
                              : sched.state === 'segera'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-[#00A651] dark:text-emerald-400'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3 shrink-0" />
                          <span>{sched.label}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-semibold tabular-nums whitespace-nowrap">
                        {coverageText}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            isFit
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-300'
                          }
                        >
                          {fitLabel}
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
                              onOpenPrintReport(
                                buildSingleHealthRecordReport(
                                  `Pemeriksaan Kesehatan Staf (${exam})`,
                                  rec,
                                  user.name
                                )
                              )
                            }
                            aria-label={`Export MCU ${rec.code}`}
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

      {/* CREATE MCU MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Input Pemeriksaan Kesehatan Staf (MCU)"
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Kesehatan Kerja · Monitoring MCU Berkala &amp; Pemeriksaan Khusus
                </p>
                <h3 className="font-display font-bold text-lg">Input Pemeriksaan Kesehatan Staf</h3>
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
                  <label className="block text-xs font-semibold mb-1">Jenis Pemeriksaan *</label>
                  <select
                    value={examType}
                    onChange={(e) => setExamType(e.target.value as McuExamType)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    {MCU_EXAM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Hasil Kelaikan Kerja *</label>
                  <select
                    value={fitnessResult}
                    onChange={(e) => setFitnessResult(e.target.value as McuFitnessResult)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    {MCU_FITNESS_RESULTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Program MCU / Nama Staf *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: MCU Berkala Staf Rawat Inap Tower A"
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit / Bagian Kerja *</label>
                  <input
                    type="text"
                    list="mcu-units-list"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <datalist id="mcu-units-list">
                    {HOSPITAL_HEALTH_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Tanggal Periksa *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Jadwal MCU Berikutnya *</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Staf Diperiksa</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={examinedCount}
                    onChange={(e) => setExaminedCount(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Target Staf</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={targetCount}
                    onChange={(e) => setTargetCount(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">PIC / Koordinator Pemeriksaan</label>
                <input
                  type="text"
                  value={pic}
                  onChange={(e) => setPic(e.target.value)}
                  className={`w-full sm:w-72 h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              {/* 6-item MCU Parameter Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">Kelengkapan Parameter Pemeriksaan</label>
                  <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                    {formScore.passed}/{formScore.total} Terpenuhi
                  </span>
                </div>
                <div className="space-y-2">
                  {checklist.map((item, idx) => {
                    const tpl = STAFF_MCU_CHECKLIST_ITEMS[idx];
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
                              <span>Selesai</span>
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
                              <span>Belum</span>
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
                            placeholder="Catatan tindak lanjut / jadwal susulan pemeriksaan..."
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
                  Ringkasan Hasil &amp; Rekomendasi Medis
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Seluruh staf Fit to Work; 2 staf dengan catatan kolesterol ringan diberikan edukasi gizi."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Lampiran Rekap / Sertifikat MCU (Opsional, maks 4 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-9 px-3 rounded-lg border border-dashed border-[#0054A6]/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-950/30">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Unggah Dokumen MCU</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {attachment && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#00A651] dark:text-emerald-400 font-medium">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span className="truncate max-w-[220px]">{attachment.fileName}</span>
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
                  {submitting ? 'Menyimpan...' : 'Simpan Data MCU'}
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
          aria-label={`Detail MCU ${inspectRecord.code}`}
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {resolveMcuExamType(inspectRecord)}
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
                  <p className={subtleText}>Unit Kerja</p>
                  <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                </div>
                <div>
                  <p className={subtleText}>Tanggal Periksa</p>
                  <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
                </div>
                <div>
                  <p className={subtleText}>Jadwal Berikutnya</p>
                  <p className="font-mono font-semibold mt-0.5">
                    {formatDateId(inspectRecord.dueDate)}
                  </p>
                </div>
                <div>
                  <p className={subtleText}>Hasil Kelaikan</p>
                  <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                    {inspectRecord.rcaSummary || 'Fit to Work'}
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
                        {item.checked ? 'Selesai' : 'Perlu Tindak Lanjut'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {inspectRecord.notes && (
                <div>
                  <p className={`text-[11px] font-semibold ${subtleText}`}>Ringkasan Hasil &amp; Tindak Lanjut</p>
                  <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                </div>
              )}

              {inspectRecord.attachment?.dataUrl && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE7F3] dark:border-slate-800 px-3.5 py-2.5">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <Paperclip className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                    <span className="font-medium truncate">{inspectRecord.attachment.fileName}</span>
                  </div>
                  <a
                    href={inspectRecord.attachment.dataUrl}
                    download={inspectRecord.attachment.fileName}
                    className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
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
                    placeholder="Catatan verifikasi Human Capital / HSE..."
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          buildSingleHealthRecordReport(
                            `Monitoring MCU (${resolveMcuExamType(inspectRecord)})`,
                            inspectRecord,
                            user.name
                          )
                        )
                      }
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export Lembar MCU</span>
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
                        <span>Verifikasi MCU</span>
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
});
