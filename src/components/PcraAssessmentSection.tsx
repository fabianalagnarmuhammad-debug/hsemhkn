import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileDown,
  HardHat,
  Plus,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import {
  CONSTRUCTION_LOCATIONS,
  PCRA_ASSESSMENT_SUBCATEGORY,
  PCRA_PARAMETERS,
  PCRA_PATIENT_RISK_GROUPS,
  PCRA_WORK_TYPES,
  computePcraParametersAverage,
  computePcraRiskMatrix,
  createDefaultPcraParameters,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import type {
  HseRecord,
  PcraParameterAssessment,
  PcraPatientRiskGroup,
  PcraRiskClass,
  PcraWorkType,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildPcraRiskAssessmentArchiveReport,
  buildSinglePcraRiskAssessmentReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface PcraAssessmentHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PcraAssessmentSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

function getRiskClassBadge(riskClass?: string): string {
  if (riskClass === 'Kelas IV') {
    return 'text-red-700 dark:text-red-300 bg-red-500/10 border-red-400/40';
  }
  if (riskClass === 'Kelas III') {
    return 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-400/40';
  }
  if (riskClass === 'Kelas II') {
    return 'text-[#0054A6] dark:text-sky-300 bg-[#0054A6]/10 border-[#0054A6]/30';
  }
  return 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-400/40';
}

function getImpactTone(score: number): string {
  if (score === 3) return 'bg-red-500 text-white';
  if (score === 2) return 'bg-amber-500 text-white';
  return 'bg-emerald-500 text-white';
}

export const PcraAssessmentSection = forwardRef<PcraAssessmentHandle, PcraAssessmentSectionProps>(
  function PcraAssessmentSection(
    { user, theme, records, onCreateRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const assessmentRecords = useMemo(
      () =>
        records
          .filter(isPcraRiskAssessmentRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [riskClassFilter, setRiskClassFilter] = useState<'ALL' | PcraRiskClass>('ALL');

    // Create modal state
    const [formOpen, setFormOpen] = useState(false);
    const [projectName, setProjectName] = useState('');
    const [contractorName, setContractorName] = useState('');
    const [contractorPic, setContractorPic] = useState('');
    const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
    const [impactedAreas, setImpactedAreas] = useState('');
    const [workType, setWorkType] = useState<PcraWorkType>('Tipe C');
    const [patientRiskGroup, setPatientRiskGroup] = useState<PcraPatientRiskGroup>('Tinggi');
    const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [endDate, setEndDate] = useState(() => {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      return d.toISOString().slice(0, 10);
    });
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [parameters, setParameters] = useState<PcraParameterAssessment[]>(() =>
      createDefaultPcraParameters()
    );
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal state
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    const computedMatrix = useMemo(
      () => computePcraRiskMatrix(workType, patientRiskGroup),
      [workType, patientRiskGroup]
    );
    const computedParamStats = useMemo(
      () => computePcraParametersAverage(parameters),
      [parameters]
    );

    const summary = useMemo(() => {
      const kelasIV = assessmentRecords.filter(
        (r) => (r.pcraData?.riskClass || r.documentRef) === 'Kelas IV'
      ).length;
      const kelasIII = assessmentRecords.filter(
        (r) => (r.pcraData?.riskClass || r.documentRef) === 'Kelas III'
      ).length;
      const pending = assessmentRecords.filter((r) => r.status === 'Menunggu Verifikasi').length;
      return { total: assessmentRecords.length, kelasIV, kelasIII, pending };
    }, [assessmentRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return assessmentRecords.filter((rec) => {
        const rc = (rec.pcraData?.riskClass || rec.documentRef || '') as PcraRiskClass;
        if (riskClassFilter !== 'ALL' && rc !== riskClassFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.pcraData?.projectName ?? '',
          rec.pcraData?.contractorName ?? '',
          rec.location,
          rec.pcraData?.impactedAreas ?? '',
          rec.pic,
          rec.notes ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [assessmentRecords, riskClassFilter, searchQuery]);

    const resetForm = () => {
      setProjectName('');
      setContractorName('');
      setContractorPic('');
      setLocation(CONSTRUCTION_LOCATIONS[0]);
      setImpactedAreas('');
      setWorkType('Tipe C');
      setPatientRiskGroup('Tinggi');
      setStartDate(new Date().toISOString().slice(0, 10));
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setEndDate(d.toISOString().slice(0, 10));
      setPic(user.name);
      setNotes('');
      setParameters(createDefaultPcraParameters());
      setFormError('');
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExportAll = () => {
      onOpenPrintReport(buildPcraRiskAssessmentArchiveReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExportAll,
    }));

    const updateParam = (
      idx: number,
      patch: Partial<PcraParameterAssessment>
    ) => {
      setParameters((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!projectName.trim() || !contractorName.trim()) {
        setFormError('Nama proyek dan nama kontraktor pelaksana wajib diisi.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_konstruksi_renovasi',
          subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
          title: `Asesmen Risiko PCRA — ${projectName.trim()}`,
          reportTitle: `Kajian Risiko Pra-Konstruksi (PCRA 8 Parameter) ${projectName.trim()}`,
          location,
          date: startDate,
          dueDate: endDate || undefined,
          status: user.role === 'ADMIN' ? 'Sesuai' : 'Menunggu Verifikasi',
          riskLevel: computedMatrix.riskLevel,
          pic: pic.trim() || user.name,
          documentRef: computedMatrix.riskClass,
          numericValue: computedParamStats.percentage,
          numericUnit: '%',
          notes:
            notes.trim() ||
            `Kajian 8 parameter PCRA (${computedMatrix.riskClass} · ${computedMatrix.riskLevel}) untuk ${projectName.trim()} oleh ${contractorName.trim()}.`,
          pcraData: {
            kind: 'pcra_assessment',
            projectName: projectName.trim(),
            contractorName: contractorName.trim(),
            contractorPic: contractorPic.trim() || '-',
            workType,
            patientRiskGroup,
            riskClass: computedMatrix.riskClass,
            startDate,
            endDate,
            impactedAreas: impactedAreas.trim() || location,
            parameters,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan asesmen PCRA.');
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
          verifyNote.trim() || `Verifikasi Asesmen PCRA oleh ${user.name}`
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
        {/* KPI Overview Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Kajian PCRA
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              8 parameter standar MHKN
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Proyek Kelas IV (Kritis)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
              {summary.kelasIV}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Wajib ICRA ketat & tekanan negatif
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Proyek Kelas III (Tinggi)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.kelasIII}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Partisi kedap debu & kontrol bising
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Menunggu Verifikasi
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.pending}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Tinjauan PPI & FMSGA
            </p>
          </div>
        </div>

        {/* 8-Parameter Scope Reference Banner */}
        <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <HardHat className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                8 Parameter Wajib Asesmen Risiko Pra-Konstruksi (PCRA)
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Skala Dampak: 1 Rendah · 2 Sedang · 3 Tinggi
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PCRA_PARAMETERS.map((param, idx) => (
              <div
                key={param.key}
                className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                  isDark ? 'bg-slate-900/70 border-slate-700/70' : 'bg-white border-slate-200'
                }`}
              >
                <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {idx + 1}. {param.shortLabel}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                  {param.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Toolbar */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari proyek, kode PCRA, kontraktor, lokasi..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <select
                value={riskClassFilter}
                onChange={(e) => setRiskClassFilter(e.target.value as 'ALL' | PcraRiskClass)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Semua Kelas Risiko</option>
                <option value="Kelas IV">Kelas IV (Kritis)</option>
                <option value="Kelas III">Kelas III (Tinggi)</option>
                <option value="Kelas II">Kelas II (Sedang)</option>
                <option value="Kelas I">Kelas I (Rendah)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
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
                Buat Asesmen PCRA
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode & Tanggal</th>
                  <th className="py-2.5 px-3">Proyek & Kontraktor</th>
                  <th className="py-2.5 px-3">Tipe / Risiko Pasien</th>
                  <th className="py-2.5 px-3">Profil 8 Parameter</th>
                  <th className="py-2.5 px-3">Kelas & Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      Belum ada kajian PCRA.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const p = rec.pcraData;
                    const rc = p?.riskClass || rec.documentRef || 'Kelas II';
                    const params = p?.parameters ?? [];
                    const stats = computePcraParametersAverage(params);
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                            {rec.date}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {p?.projectName || rec.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {p?.contractorName || '-'} · {rec.location}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {p?.workType || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Pasien: {p?.patientRiskGroup || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          {params.length > 0 ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1">
                                {params.map((pm) => (
                                  <span
                                    key={pm.key}
                                    title={`${pm.label}: Skor ${pm.impactScore}/3`}
                                    className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-mono font-bold ${getImpactTone(
                                      pm.impactScore
                                    )}`}
                                  >
                                    {pm.impactScore}
                                  </span>
                                ))}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {stats.highImpactCount}/8 dampak tinggi · Indeks {stats.percentage}%
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getRiskClassBadge(
                              rc
                            )}`}
                          >
                            {rc} · {rec.riskLevel || 'Sedang'}
                          </span>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            {rec.status} · PIC: {rec.pic}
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPrintReport(buildSinglePcraRiskAssessmentReport(rec, user.name))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0054A6]/30 text-[11px] font-medium text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10"
                              title="Export Dokumen PCRA"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              Export
                            </button>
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

        {/* Create Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div>
                  <h3 className="text-sm font-bold">
                    Formulir Asesmen Risiko Pra-Konstruksi (PCRA — 8 Parameter)
                  </h3>
                  <p className="text-[11px] text-sky-100">
                    Kajian Kualitas Udara, PPI, Utilitas, Kebisingan, Getaran, B3, Keselamatan Kebakaran & Prosedur/Layanan Darurat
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

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
                {formError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                {/* Project Identity */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">
                      Nama Proyek Konstruksi / Renovasi *
                    </label>
                    <input
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Contoh: Renovasi Ruang Tindakan Endoskopi Lantai 3"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Lokasi / Unit RS *</label>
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
                    <label className="block text-[11px] font-semibold mb-1">
                      Nama Kontraktor / Pihak Ketiga *
                    </label>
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
                    <label className="block text-[11px] font-semibold mb-1">PIC Kontraktor</label>
                    <input
                      type="text"
                      value={contractorPic}
                      onChange={(e) => setContractorPic(e.target.value)}
                      placeholder="Nama Pengawas Lapangan"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">PIC HSE / Penilai</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Estimasi Selesai</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Area Sekitar Terdampak</label>
                    <input
                      type="text"
                      value={impactedAreas}
                      onChange={(e) => setImpactedAreas(e.target.value)}
                      placeholder="Unit atas, bawah, kiri, kanan"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Risk Matrix Selector */}
                <div className={`rounded-xl border p-4 ${subtleSurface}`}>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Tipe Pekerjaan Konstruksi (A–D)
                      </label>
                      <select
                        value={workType}
                        onChange={(e) => setWorkType(e.target.value as PcraWorkType)}
                        className={inputClass}
                      >
                        {PCRA_WORK_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Kelompok Risiko Pasien / Area
                      </label>
                      <select
                        value={patientRiskGroup}
                        onChange={(e) => setPatientRiskGroup(e.target.value as PcraPatientRiskGroup)}
                        className={inputClass}
                      >
                        {PCRA_PATIENT_RISK_GROUPS.map((g) => (
                          <option key={g.value} value={g.value}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="rounded-lg border border-[#0054A6]/30 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Hasil Matriks PCRA
                        </div>
                        <div className="text-sm font-bold text-[#0054A6] dark:text-sky-400">
                          {computedMatrix.riskClass} ({computedMatrix.riskLevel})
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Indeks {computedParamStats.percentage}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* 8 Parameters Table */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                    Kajian Detail 8 Parameter Risiko PCRA
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                          <th className="py-2 px-3 w-48">Parameter PCRA</th>
                          <th className="py-2 px-3 w-36 text-center">Skor Dampak (1–3)</th>
                          <th className="py-2 px-3">Potensi Bahaya / Dampak</th>
                          <th className="py-2 px-3">Rencana Mitigasi & Pengendalian</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {parameters.map((param, idx) => (
                          <tr key={param.key}>
                            <td className="py-2.5 px-3 align-top font-semibold text-slate-800 dark:text-slate-100">
                              {idx + 1}. {param.label}
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="flex items-center justify-center gap-1">
                                {([1, 2, 3] as const).map((score) => (
                                  <button
                                    key={score}
                                    type="button"
                                    onClick={() => updateParam(idx, { impactScore: score })}
                                    className={`w-8 h-7 rounded-md text-xs font-mono font-bold border transition-colors ${
                                      param.impactScore === score
                                        ? getImpactTone(score) + ' border-transparent'
                                        : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    {score}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="py-2 px-2 align-top">
                              <textarea
                                rows={2}
                                value={param.potentialHazard}
                                onChange={(e) =>
                                  updateParam(idx, { potentialHazard: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              />
                            </td>
                            <td className="py-2 px-2 align-top">
                              <textarea
                                rows={2}
                                value={param.mitigationPlan}
                                onChange={(e) =>
                                  updateParam(idx, { mitigationPlan: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Catatan Koordinasi Lintas Unit (PPI, FMS, Security, Unit Klinis)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Kesepakatan jam kerja, izin shut-down utilitas, atau syarat khusus sebelum pekerjaan dimulai..."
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
                    {submitting ? 'Menyimpan...' : 'Simpan Asesmen PCRA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Inspect Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                      {inspectRecord.code}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs font-semibold">
                      {inspectRecord.pcraData?.riskClass || inspectRecord.documentRef} ({inspectRecord.riskLevel})
                    </span>
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.pcraData?.projectName || inspectRecord.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildSinglePcraRiskAssessmentReport(inspectRecord, user.name))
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
                <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border p-3.5 text-xs ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Kontraktor</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pcraData?.contractorName || '-'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      PIC: {inspectRecord.pcraData?.contractorPic || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Lokasi & Area Terdampak</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                    <div className="text-[11px] text-slate-500">
                      {inspectRecord.pcraData?.impactedAreas || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Matriks Risiko</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pcraData?.workType || '-'} × Pasien {inspectRecord.pcraData?.patientRiskGroup || '-'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Periode: {inspectRecord.pcraData?.startDate || inspectRecord.date} s/d {inspectRecord.pcraData?.endDate || inspectRecord.dueDate || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Status & Penilai</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.status}</div>
                    <div className="text-[11px] text-slate-500">PIC HSE: {inspectRecord.pic}</div>
                  </div>
                </div>

                {/* 8 Parameters Detail Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3 w-44">Parameter PCRA</th>
                        <th className="py-2 px-3 w-24 text-center">Dampak</th>
                        <th className="py-2 px-3">Potensi Bahaya</th>
                        <th className="py-2 px-3">Rencana Mitigasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {(inspectRecord.pcraData?.parameters ?? []).map((pm, idx) => (
                        <tr key={pm.key}>
                          <td className="py-2.5 px-3 text-center font-mono">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-semibold">{pm.label}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-flex items-center justify-center px-2 py-0.5 rounded font-mono text-[11px] font-bold ${getImpactTone(
                                pm.impactScore
                              )}`}
                            >
                              {pm.impactScore}/3
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {pm.potentialHazard}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                            {pm.mitigationPlan}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {inspectRecord.notes && (
                  <div className={`rounded-xl border p-3 text-xs ${subtleSurface}`}>
                    <span className="font-semibold">Catatan: </span>
                    {inspectRecord.notes}
                  </div>
                )}

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <ClipboardCheck className="w-4 h-4 text-[#00A651]" />
                      Verifikasi Kajian PCRA ({user.role})
                    </div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi / syarat izin mulai pekerjaan..."
                      className={inputClass}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Setujui / Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Minta Revisi Mitigasi
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Dalam Proses')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-600 hover:bg-slate-700 text-white text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Tunda / Dalam Proses
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);
