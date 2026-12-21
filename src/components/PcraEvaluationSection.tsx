import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Eye,
  FileDown,
  Plus,
  Search,
  ShieldAlert,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  CONSTRUCTION_LOCATIONS,
  PCRA_EVALUATION_SUBCATEGORY,
  PCRA_PARAMETERS,
  PCRA_PARAMETER_MAP,
  computePcraEvaluationSummary,
  createDefaultPcraEvaluationItems,
  isPcraChecklistEvaluationRecord,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import type {
  HseRecord,
  PcraChecklistAnswer,
  PcraEvaluationItem,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildPcraEvaluationArchiveReport,
  buildSinglePcraEvaluationReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface PcraEvaluationHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PcraEvaluationSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const PcraEvaluationSection = forwardRef<PcraEvaluationHandle, PcraEvaluationSectionProps>(
  function PcraEvaluationSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const assessmentProjects = useMemo(
      () => records.filter(isPcraRiskAssessmentRecord),
      [records]
    );

    const evaluationRecords = useMemo(
      () =>
        records
          .filter(isPcraChecklistEvaluationRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [linkedPcraCode, setLinkedPcraCode] = useState('');
    const [projectName, setProjectName] = useState('');
    const [contractorName, setContractorName] = useState('');
    const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [evalItems, setEvalItems] = useState<PcraEvaluationItem[]>(() =>
      createDefaultPcraEvaluationItems()
    );
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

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

    const liveEvalSummary = useMemo(
      () => computePcraEvaluationSummary(evalItems),
      [evalItems]
    );

    const ym = useYearMonthFilter(evaluationRecords, (rec) => rec.date);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return ym.filtered;
      return ym.filtered.filter((rec) =>
        [
          rec.code,
          rec.title,
          rec.pcraData?.projectName ?? '',
          rec.pcraData?.linkedPcraCode ?? '',
          rec.pcraData?.contractorName ?? '',
          rec.location,
          rec.pcraData?.riskClass ?? rec.documentRef ?? '',
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }, [ym.filtered, searchQuery]);

    const summary = useMemo(() => {
      const avgPct =
        evaluationRecords.length > 0
          ? Math.round(
              evaluationRecords.reduce((acc, r) => acc + (r.numericValue ?? 0), 0) /
                evaluationRecords.length
            )
          : 0;
      const highCritical = evaluationRecords.filter(
        (r) => r.riskLevel === 'Tinggi' || r.riskLevel === 'Kritis'
      ).length;
      return { total: evaluationRecords.length, avgPct, highCritical };
    }, [evaluationRecords]);

    const resetForm = () => {
      const firstProj = assessmentProjects[0];
      setLinkedPcraCode(firstProj?.code || '');
      setProjectName(firstProj?.pcraData?.projectName || '');
      setContractorName(firstProj?.pcraData?.contractorName || '');
      setLocation(firstProj?.location || CONSTRUCTION_LOCATIONS[0]);
      setDate(new Date().toISOString().slice(0, 10));
      setPic(user.name);
      setNotes('');
      setEvalItems(createDefaultPcraEvaluationItems());
      setFormError('');
    };

    const handleSelectLinkedProject = (code: string) => {
      setLinkedPcraCode(code);
      const found = assessmentProjects.find((p) => p.code === code);
      if (found) {
        setProjectName(found.pcraData?.projectName || found.title);
        setContractorName(found.pcraData?.contractorName || '');
        setLocation(found.location);
      }
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExportAll = () => {
      onOpenPrintReport(buildPcraEvaluationArchiveReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExportAll,
    }));

    const setAnswer = (id: string, answer: PcraChecklistAnswer) => {
      setEvalItems((prev) => prev.map((it) => (it.id === id ? { ...it, answer } : it)));
    };

    const setItemNote = (id: string, note: string) => {
      setEvalItems((prev) => prev.map((it) => (it.id === id ? { ...it, note } : it)));
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!projectName.trim()) {
        setFormError('Nama proyek konstruksi / renovasi wajib diisi.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_konstruksi_renovasi',
          subCategory: PCRA_EVALUATION_SUBCATEGORY,
          title: `Checklist Penilaian Risiko PCRA — ${projectName.trim()}`,
          reportTitle: `Formulir Penilaian Checklist Risiko PCRA ${projectName.trim()}`,
          location,
          date,
          status: user.role === 'ADMIN' ? 'Sesuai' : 'Menunggu Verifikasi',
          riskLevel: liveEvalSummary.riskLevel,
          pic: pic.trim() || user.name,
          documentRef: liveEvalSummary.riskClass,
          numericValue: liveEvalSummary.riskPercentage,
          numericTarget: liveEvalSummary.maxApplicableScore,
          numericUnit: '%',
          secondaryValue: liveEvalSummary.riskScore,
          secondaryLabel: 'Skor Risiko PCRA',
          checklist: evalItems.map((it) => ({
            id: it.id,
            label: `[${PCRA_PARAMETER_MAP[it.parameter].shortLabel}] ${it.label}`,
            checked: it.answer === 'YA',
            note: `${it.answer}${it.note ? ` — ${it.note}` : ''}`,
          })),
          notes:
            notes.trim() ||
            `Penilaian 24 kriteria PCRA: ${liveEvalSummary.yesCount} risiko aktif (${liveEvalSummary.riskScore}/${liveEvalSummary.maxApplicableScore} poin = ${liveEvalSummary.riskPercentage}%), ditetapkan ${liveEvalSummary.riskClass} (${liveEvalSummary.riskLevel}).`,
          pcraData: {
            kind: 'pcra_evaluation',
            linkedPcraCode: linkedPcraCode || undefined,
            projectName: projectName.trim(),
            contractorName: contractorName.trim() || '-',
            riskClass: liveEvalSummary.riskClass,
            evaluationItems: evalItems,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian PCRA.');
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
          verifyNote.trim() || `Verifikasi Checklist Penilaian PCRA oleh ${user.name}`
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Formulir Penilaian PCRA
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              24 kriteria lintas 8 parameter
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Indeks Risiko
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.avgPct}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Ambang Kelas IV ≥ 70% · Kelas III ≥ 45%
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Proyek Risiko Tinggi / Kritis
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
              {summary.highCritical}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Memerlukan mitigasi & audit harian
            </p>
          </div>
        </div>

        {/* List Panel */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode penilaian, proyek, lokasi, kelas..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <YearMonthFilter
              idPrefix="pcra-evaluation"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="evaluasi"
            />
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
                Isi Checklist Penilaian PCRA
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[880px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode & Ref PCRA</th>
                  <th className="py-2.5 px-3">Proyek & Lokasi</th>
                  <th className="py-2.5 px-3">Hasil Checklist (24 Item)</th>
                  <th className="py-2.5 px-3">Indeks & Kelas Risiko</th>
                  <th className="py-2.5 px-3">Status & Penilai</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada formulir penilaian risiko PCRA.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const items = rec.pcraData?.evaluationItems ?? [];
                    const calc = computePcraEvaluationSummary(items);
                    const pct = items.length > 0 ? calc.riskPercentage : (rec.numericValue ?? 0);
                    const rc = rec.pcraData?.riskClass || rec.documentRef || calc.riskClass;
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                            Ref: {rec.pcraData?.linkedPcraCode || '-'} · {rec.date}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-semibold">{rec.pcraData?.projectName || rec.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {rec.location} · {rec.pcraData?.contractorName || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap font-mono tabular-nums text-[11px]">
                          <div>
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {calc.yesCount} Ya
                            </span>{' '}
                            ·{' '}
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {calc.noCount} Tidak
                            </span>{' '}
                            · <span className="text-slate-500">{calc.naCount} N/A</span>
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            Skor {calc.riskScore}/{calc.maxApplicableScore} poin
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm tabular-nums">{pct}%</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                rc === 'Kelas IV'
                                  ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-400/40'
                                  : rc === 'Kelas III'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-400/40'
                                    : rc === 'Kelas II'
                                      ? 'bg-[#0054A6]/10 text-[#0054A6] dark:text-sky-300 border-[#0054A6]/30'
                                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                              }`}
                            >
                              {rc} ({rec.riskLevel || calc.riskLevel})
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                          <div className="font-semibold">{rec.status}</div>
                          <div className="text-slate-500 mt-0.5">{rec.pic}</div>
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
                              Lihat Checklist
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPrintReport(buildSinglePcraEvaluationReport(rec, user.name))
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

        {/* Create Checklist Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div>
                  <h3 className="text-sm font-bold">
                    Checklist Penilaian Risiko PCRA (24 Kriteria · 8 Parameter)
                  </h3>
                  <p className="text-[11px] text-sky-100">
                    Pilih YA (risiko berlaku), TIDAK, atau N/A untuk menghitung Kelas Risiko Proyek secara otomatis
                  </p>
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

                {/* Live Score Banner */}
                <div className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${subtleSurface}`}>
                  <div className="flex items-center gap-3">
                    <ClipboardList className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
                    <div>
                      <div className="text-[11px] text-slate-500">
                        Skor Penilaian Live ({liveEvalSummary.yesCount} Ya · {liveEvalSummary.noCount} Tidak · {liveEvalSummary.naCount} N/A)
                      </div>
                      <div className="text-sm font-bold font-mono tabular-nums">
                        {liveEvalSummary.riskScore}/{liveEvalSummary.maxApplicableScore} Poin ({liveEvalSummary.riskPercentage}%) —{' '}
                        <span className="text-[#0054A6] dark:text-sky-400">
                          {liveEvalSummary.riskClass} ({liveEvalSummary.riskLevel})
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    &lt;20% Kelas I · 20–44% Kelas II · 45–69% Kelas III · ≥70% Kelas IV
                  </div>
                </div>

                {/* Metadata Fields */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Tautkan Kajian PCRA (Opsional)
                    </label>
                    <select
                      value={linkedPcraCode}
                      onChange={(e) => handleSelectLinkedProject(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">-- Input Manual / Proyek Baru --</option>
                      {assessmentProjects.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.code} — {p.pcraData?.projectName || p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Nama Proyek *</label>
                    <input
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Nama proyek konstruksi/renovasi"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kontraktor</label>
                    <input
                      type="text"
                      value={contractorName}
                      onChange={(e) => setContractorName(e.target.value)}
                      placeholder="Nama kontraktor"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Lokasi</label>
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
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Penilaian</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Penilai HSE</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Grouped Checklist Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3">Kriteria Penilaian Risiko PCRA</th>
                        <th className="py-2 px-2 w-14 text-center">Bobot</th>
                        <th className="py-2 px-3 w-44 text-center">Penilaian (YA / TIDAK / N/A)</th>
                        <th className="py-2 px-3 w-56">Catatan / Mitigasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {PCRA_PARAMETERS.map((param, pIdx) => {
                        const groupItems = evalItems.filter((it) => it.parameter === param.key);
                        return (
                          <FragmentGroup
                            key={param.key}
                            header={`${pIdx + 1}. ${param.label}`}
                            items={groupItems}
                            allItems={evalItems}
                            onSetAnswer={setAnswer}
                            onSetNote={setItemNote}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Kesimpulan & Rekomendasi Penilaian
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ringkasan kelas risiko dan langkah pengendalian wajib..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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
                    {submitting ? 'Menyimpan...' : 'Simpan Checklist Penilaian'}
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
              className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · {inspectRecord.pcraData?.riskClass || inspectRecord.documentRef} ({inspectRecord.riskLevel})
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.pcraData?.projectName || inspectRecord.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildSinglePcraEvaluationReport(inspectRecord, user.name))
                    }
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0054A6] text-white text-xs font-semibold"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Export PDF / Word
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

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[660px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3 w-36">Parameter</th>
                        <th className="py-2 px-3">Kriteria Penilaian</th>
                        <th className="py-2 px-2 w-14 text-center">Bobot</th>
                        <th className="py-2 px-3 w-24 text-center">Hasil</th>
                        <th className="py-2 px-3 w-48">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {(inspectRecord.pcraData?.evaluationItems ?? []).map((item, idx) => (
                        <tr key={item.id}>
                          <td className="py-2 px-3 text-center font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-medium">
                            {PCRA_PARAMETER_MAP[item.parameter]?.shortLabel || item.parameter}
                          </td>
                          <td className="py-2 px-3">{item.label}</td>
                          <td className="py-2 px-2 text-center font-mono">{item.weight}</td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded font-semibold text-[11px] ${
                                item.answer === 'YA'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : item.answer === 'NA'
                                    ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {item.answer}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                            {item.note || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="text-xs font-semibold">Verifikasi Penilaian Risiko PCRA</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={inputClass}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Perlu Tindak Lanjut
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
          itemName={deleteTarget ? deleteTarget.pcraData?.projectName || deleteTarget.reportTitle || deleteTarget.title : ''}
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);

function FragmentGroup({
  header,
  items,
  allItems,
  onSetAnswer,
  onSetNote,
}: {
  header: string;
  items: PcraEvaluationItem[];
  allItems: PcraEvaluationItem[];
  onSetAnswer: (id: string, answer: PcraChecklistAnswer) => void;
  onSetNote: (id: string, note: string) => void;
}) {
  return (
    <>
      <tr className="bg-[#0054A6]/10 dark:bg-[#0054A6]/25">
        <td colSpan={5} className="py-1.5 px-3 font-bold text-[11px] text-[#0054A6] dark:text-sky-300">
          {header}
        </td>
      </tr>
      {items.map((item) => {
        const globalIdx = allItems.findIndex((x) => x.id === item.id) + 1;
        return (
          <tr key={item.id}>
            <td className="py-2 px-3 text-center font-mono text-slate-500">{globalIdx}</td>
            <td className="py-2 px-3">{item.label}</td>
            <td className="py-2 px-2 text-center font-mono font-semibold">{item.weight}</td>
            <td className="py-2 px-2">
              <div className="flex items-center justify-center gap-1">
                {(['YA', 'TIDAK', 'NA'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onSetAnswer(item.id, opt)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                      item.answer === opt
                        ? opt === 'YA'
                          ? 'bg-red-600 text-white border-red-600'
                          : opt === 'TIDAK'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-600 text-white border-slate-600'
                        : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt === 'NA' ? 'N/A' : opt}
                  </button>
                ))}
              </div>
            </td>
            <td className="py-1.5 px-2">
              <input
                type="text"
                value={item.note || ''}
                onChange={(e) => onSetNote(item.id, e.target.value)}
                placeholder="Catatan..."
                className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
            </td>
          </tr>
        );
      })}
    </>
  );
}
