import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileDown,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';
import {
  CONSTRUCTION_LOCATIONS,
  CONTRACTOR_AUDIT_CATEGORIES,
  CONTRACTOR_AUDIT_SUBCATEGORY,
  computeContractorAuditSummary,
  createDefaultContractorAuditItems,
  isContractorAuditRecord,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import type {
  ContractorAuditItem,
  ContractorAuditMark,
  HseRecord,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildContractorAuditArchiveReport,
  buildSingleContractorAuditReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface ContractorAuditHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface ContractorAuditSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const ContractorAuditSection = forwardRef<ContractorAuditHandle, ContractorAuditSectionProps>(
  function ContractorAuditSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const assessmentProjects = useMemo(
      () => records.filter(isPcraRiskAssessmentRecord),
      [records]
    );

    const auditRecords = useMemo(
      () =>
        records
          .filter(isContractorAuditRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [searchQuery, setSearchQuery] = useState('');

    // Form state
    const [formOpen, setFormOpen] = useState(false);
    const [linkedPcraCode, setLinkedPcraCode] = useState('');
    const [projectName, setProjectName] = useState('');
    const [contractorName, setContractorName] = useState('');
    const [contractorPic, setContractorPic] = useState('');
    const [workerCount, setWorkerCount] = useState('12');
    const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [auditItems, setAuditItems] = useState<ContractorAuditItem[]>(() =>
      createDefaultContractorAuditItems('S')
    );
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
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

    const tableScrollRef = useRef<HTMLDivElement | null>(null);
    const slideTable = (dx: number) => {
      tableScrollRef.current?.scrollBy({ left: dx, behavior: 'smooth' });
    };

    const liveAuditSummary = useMemo(
      () => computeContractorAuditSummary(auditItems),
      [auditItems]
    );

    const summary = useMemo(() => {
      const avgPct =
        auditRecords.length > 0
          ? Math.round(
              auditRecords.reduce((acc, r) => acc + (r.numericValue ?? 0), 0) /
                auditRecords.length
            )
          : 0;
      const totalFindings = auditRecords.reduce(
        (acc, r) =>
          acc + (r.pcraData?.auditItems?.filter((i) => i.mark === 'TS').length ?? 0),
        0
      );
      const totalWorkers = auditRecords.reduce(
        (acc, r) => acc + (r.pcraData?.workerCount ?? r.secondaryValue ?? 0),
        0
      );
      return { total: auditRecords.length, avgPct, totalFindings, totalWorkers };
    }, [auditRecords]);

    const ym = useYearMonthFilter(auditRecords, (rec) => rec.date);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return ym.filtered;
      return ym.filtered.filter((rec) =>
        [
          rec.code,
          rec.title,
          rec.pcraData?.contractorName ?? '',
          rec.pcraData?.projectName ?? '',
          rec.pcraData?.linkedPcraCode ?? '',
          rec.location,
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }, [ym.filtered, searchQuery]);

    const resetForm = () => {
      const firstProj = assessmentProjects[0];
      setLinkedPcraCode(firstProj?.code || '');
      setProjectName(firstProj?.pcraData?.projectName || '');
      setContractorName(firstProj?.pcraData?.contractorName || '');
      setContractorPic(firstProj?.pcraData?.contractorPic || '');
      setWorkerCount('12');
      setLocation(firstProj?.location || CONSTRUCTION_LOCATIONS[0]);
      setDate(new Date().toISOString().slice(0, 10));
      setPic(user.name);
      setNotes('');
      setAuditItems(createDefaultContractorAuditItems('S'));
      setFormError('');
    };

    const handleSelectProject = (code: string) => {
      setLinkedPcraCode(code);
      const found = assessmentProjects.find((p) => p.code === code);
      if (found) {
        setProjectName(found.pcraData?.projectName || found.title);
        setContractorName(found.pcraData?.contractorName || '');
        setContractorPic(found.pcraData?.contractorPic || '');
        setLocation(found.location);
      }
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExportAll = () => {
      onOpenPrintReport(buildContractorAuditArchiveReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExportAll,
    }));

    const updateAuditItem = (id: string, patch: Partial<ContractorAuditItem>) => {
      setAuditItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!contractorName.trim() || !projectName.trim()) {
        setFormError('Nama kontraktor dan nama proyek wajib diisi.');
        return;
      }
      const workers = Math.max(0, Number(workerCount) || 0);
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_konstruksi_renovasi',
          subCategory: CONTRACTOR_AUDIT_SUBCATEGORY,
          title: `Audit Kepatuhan Kontraktor — ${contractorName.trim()} (${projectName.trim()})`,
          reportTitle: `Checklist Audit Kepatuhan Kontraktor ${contractorName.trim()}`,
          location,
          date,
          status:
            liveAuditSummary.tidakSesuai > 0
              ? 'Perlu Tindak Lanjut'
              : user.role === 'ADMIN'
                ? 'Sesuai'
                : 'Menunggu Verifikasi',
          riskLevel: liveAuditSummary.riskLevel,
          pic: pic.trim() || user.name,
          documentRef: linkedPcraCode || undefined,
          numericValue: liveAuditSummary.compliancePct,
          numericTarget: 100,
          numericUnit: '%',
          secondaryValue: workers,
          secondaryLabel: 'Jumlah Pekerja Aktif',
          checklist: auditItems.map((it) => ({
            id: it.id,
            label: `[${it.category}] ${it.item}`,
            checked: it.mark === 'S',
            note:
              it.mark === 'TS'
                ? `TS — ${it.finding || 'Perlu perbaikan'}`
                : it.mark === 'NA'
                  ? 'N/A'
                  : 'Sesuai',
          })),
          notes:
            notes.trim() ||
            `Skor kepatuhan kontraktor ${contractorName.trim()}: ${liveAuditSummary.compliancePct}% (${liveAuditSummary.sesuai} S, ${liveAuditSummary.tidakSesuai} TS, ${liveAuditSummary.na} N/A).`,
          pcraData: {
            kind: 'contractor_audit',
            linkedPcraCode: linkedPcraCode || undefined,
            projectName: projectName.trim(),
            contractorName: contractorName.trim(),
            contractorPic: contractorPic.trim() || '-',
            workerCount: workers,
            auditItems,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan audit kontraktor.');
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
          verifyNote.trim() || `Verifikasi Audit Kontraktor oleh ${user.name}`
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
              Total Audit Kontraktor
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">24 indikator kepatuhan HSE</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Kepatuhan
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.avgPct}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Target kepatuhan ≥ 95%</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Temuan Tidak Sesuai (TS)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.totalFindings}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Wajib perbaikan kontraktor</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pekerja Kontraktor Terpantau
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {summary.totalWorkers}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Total pekerja pada audit aktif</p>
          </div>
        </div>

        {/* Audit List */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kontraktor, proyek, kode audit, lokasi..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <YearMonthFilter
              idPrefix="contractor-audit"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="audit"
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
                Input Audit Kontraktor
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[900px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode & Tanggal</th>
                  <th className="py-2.5 px-3">Kontraktor & Proyek</th>
                  <th className="py-2.5 px-3">Pekerja</th>
                  <th className="py-2.5 px-3">Ringkasan (S / TS / N/A)</th>
                  <th className="py-2.5 px-3">Skor & Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada laporan audit kepatuhan kontraktor.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const items = rec.pcraData?.auditItems ?? [];
                    const calc = computeContractorAuditSummary(items);
                    const pct = items.length > 0 ? calc.compliancePct : (rec.numericValue ?? 0);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {rec.date} · Ref {rec.pcraData?.linkedPcraCode || rec.documentRef || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {rec.pcraData?.contractorName || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {rec.pcraData?.projectName || rec.title} · {rec.location}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap font-mono text-xs">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            {rec.pcraData?.workerCount ?? rec.secondaryValue ?? '-'}
                          </span>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap font-mono text-[11px] tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {calc.sesuai} S
                          </span>{' '}
                          ·{' '}
                          <span className="text-red-600 dark:text-red-400 font-semibold">
                            {calc.tidakSesuai} TS
                          </span>{' '}
                          · <span className="text-slate-500">{calc.na} N/A</span>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div
                            className={`font-mono font-bold text-sm tabular-nums ${
                              pct >= 95
                                ? 'text-[#00A651]'
                                : pct >= 85
                                  ? 'text-[#0054A6] dark:text-sky-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {pct}%
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {rec.status} · Auditor: {rec.pic}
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
                                onOpenPrintReport(buildSingleContractorAuditReport(rec, user.name))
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
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold cursor-pointer"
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

        {/* Create Contractor Audit Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-[96vw] xl:max-w-7xl max-h-[94vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div>
                  <h3 className="text-sm font-bold">
                    Formulir Checklist Audit Kepatuhan Kontraktor (24 Indikator · 6 Kategori)
                  </h3>
                  <p className="text-[11px] text-sky-100">
                    S = Sesuai · TS = Tidak Sesuai (wajib catat temuan & RTL) · N/A = Tidak Tersedia / Tidak Berlaku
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

                {/* Live Score Bar + Horizontal Slide Controls */}
                <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${subtleSurface}`}>
                  <div className="flex items-center gap-3 text-xs">
                    <ClipboardCheck className="w-5 h-5 text-[#00A651]" />
                    <div>
                      <span className="font-bold font-mono text-sm text-[#0054A6] dark:text-sky-400">
                        Skor Kepatuhan: {liveAuditSummary.compliancePct}%
                      </span>
                      <span className="text-slate-500 ml-2 font-mono">
                        ({liveAuditSummary.sesuai} S · {liveAuditSummary.tidakSesuai} TS · {liveAuditSummary.na} N/A)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => slideTable(-320)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-medium hover:bg-white dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Geser Kiri
                    </button>
                    <button
                      type="button"
                      onClick={() => slideTable(320)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-medium hover:bg-white dark:hover:bg-slate-800"
                    >
                      Geser Kanan
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Referensi PCRA</label>
                    <select
                      value={linkedPcraCode}
                      onChange={(e) => handleSelectProject(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">-- Input Manual --</option>
                      {assessmentProjects.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.code} — {p.pcraData?.contractorName || p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Nama Kontraktor *</label>
                    <input
                      type="text"
                      required
                      value={contractorName}
                      onChange={(e) => setContractorName(e.target.value)}
                      placeholder="PT ..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Nama Proyek *</label>
                    <input
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      className={inputClass}
                    />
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
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">PIC Kontraktor</label>
                    <input
                      type="text"
                      value={contractorPic}
                      onChange={(e) => setContractorPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jumlah Pekerja Aktif</label>
                    <input
                      type="number"
                      min={0}
                      value={workerCount}
                      onChange={(e) => setWorkerCount(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Audit</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Auditor HSE</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Slidable Checklist Table */}
                <div
                  ref={tableScrollRef}
                  className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  <table className="w-full min-w-[1120px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center sticky left-0 z-20 bg-slate-100 dark:bg-slate-800">No</th>
                        <th className="py-2 px-3 w-52 sticky left-10 z-20 bg-slate-100 dark:bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">Item Audit Kontraktor</th>
                        <th className="py-2 px-3 w-72">Kriteria Kepatuhan</th>
                        <th className="py-2 px-3 w-40 text-center">Penilaian (S / TS / N/A)</th>
                        <th className="py-2 px-3 w-56">Temuan Lapangan</th>
                        <th className="py-2 px-3 w-56">Rencana Tindak Lanjut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {CONTRACTOR_AUDIT_CATEGORIES.map((category) => {
                        const group = auditItems.filter((it) => it.category === category);
                        return (
                          <AuditCategoryRows
                            key={category}
                            category={category}
                            items={group}
                            allItems={auditItems}
                            onUpdate={updateAuditItem}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Catatan & Rekomendasi Audit
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ringkasan kepatuhan kontraktor dan tenggat perbaikan temuan..."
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
                    {submitting ? 'Menyimpan...' : 'Simpan Audit Kontraktor'}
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
              className={`w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · {inspectRecord.pcraData?.contractorName || '-'} · Skor {inspectRecord.numericValue ?? 0}%
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.pcraData?.projectName || inspectRecord.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildSingleContractorAuditReport(inspectRecord, user.name))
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
                  <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3 w-44">Kategori</th>
                        <th className="py-2 px-3 w-48">Item Audit</th>
                        <th className="py-2 px-3 w-20 text-center">Hasil</th>
                        <th className="py-2 px-3">Temuan</th>
                        <th className="py-2 px-3">Rencana Tindak Lanjut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {(inspectRecord.pcraData?.auditItems ?? []).map((it, idx) => (
                        <tr key={it.id}>
                          <td className="py-2 px-3 text-center font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 text-[11px] text-slate-500">{it.category}</td>
                          <td className="py-2 px-3 font-medium">{it.item}</td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded font-semibold text-[11px] ${
                                it.mark === 'S'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : it.mark === 'TS'
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {it.mark === 'NA' ? 'N/A' : it.mark || '-'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                            {it.finding || '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                            {it.actionPlan || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="text-xs font-semibold">Verifikasi Audit Kepatuhan Kontraktor</div>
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
                        Minta Perbaikan Kontraktor
                      </button>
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
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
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
          itemName={
            deleteTarget
              ? deleteTarget.pcraData?.projectName || deleteTarget.reportTitle || deleteTarget.title
              : ''
          }
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);

function AuditCategoryRows({
  category,
  items,
  allItems,
  onUpdate,
}: {
  category: string;
  items: ContractorAuditItem[];
  allItems: ContractorAuditItem[];
  onUpdate: (id: string, patch: Partial<ContractorAuditItem>) => void;
}) {
  return (
    <>
      <tr className="bg-[#00A651]/10 dark:bg-[#00A651]/20">
        <td colSpan={6} className="py-1.5 px-3 font-bold text-[11px] text-[#008742] dark:text-emerald-300">
          {category}
        </td>
      </tr>
      {items.map((item) => {
        const globalIdx = allItems.findIndex((x) => x.id === item.id) + 1;
        return (
          <tr key={item.id}>
            <td className="py-2 px-3 text-center font-mono text-slate-500 sticky left-0 z-10 bg-white dark:bg-[#111C2E]">{globalIdx}</td>
            <td className="py-2 px-3 font-semibold sticky left-10 z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">{item.item}</td>
            <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-300">
              {item.criteria}
            </td>
            <td className="py-2 px-2">
              <div className="flex items-center justify-center gap-1">
                {(['S', 'TS', 'NA'] as ContractorAuditMark[]).map((mark) => (
                  <button
                    key={mark}
                    type="button"
                    onClick={() => onUpdate(item.id, { mark })}
                    className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                      item.mark === mark
                        ? mark === 'S'
                          ? 'bg-[#00A651] text-white border-[#00A651]'
                          : mark === 'TS'
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-slate-600 text-white border-slate-600'
                        : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {mark === 'NA' ? 'N/A' : mark}
                  </button>
                ))}
              </div>
            </td>
            <td className="py-1.5 px-2">
              <input
                type="text"
                value={item.finding || ''}
                onChange={(e) => onUpdate(item.id, { finding: e.target.value })}
                placeholder={item.mark === 'TS' ? 'Uraian temuan wajib diisi...' : 'Temuan (opsional)'}
                className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
            </td>
            <td className="py-1.5 px-2">
              <input
                type="text"
                value={item.actionPlan || ''}
                onChange={(e) => onUpdate(item.id, { actionPlan: e.target.value })}
                placeholder="RTL & batas waktu..."
                className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
            </td>
          </tr>
        );
      })}
    </>
  );
}
