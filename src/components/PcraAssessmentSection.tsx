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
  HardHat,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  CONSTRUCTION_LOCATIONS,
  PCRA_ASSESSMENT_SUBCATEGORY,
  PCRA_OFFICIAL_10_DOMAINS,
  PCRA_PATIENT_RISK_GROUPS,
  PCRA_WORK_TYPES,
  computePcraRiskMatrix,
  computePcraRiskMatrixSummary,
  createDefaultPcraParameters,
  createDefaultPcraRiskRows,
  getPcraRiskScoreBand,
  isPcraRiskAssessmentRecord,
  resolvePcraRiskRows,
} from '../data/constructionRenovationConfig';
import type {
  HseRecord,
  PcraPatientRiskGroup,
  PcraRiskClass,
  PcraRiskMatrixRow,
  PcraRiskMatrixStatus,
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
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface PcraAssessmentHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PcraAssessmentSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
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

function getRiskScoreCellClass(score: number): string {
  const band = getPcraRiskScoreBand(score);
  if (band === 'high') {
    return 'bg-[#DC2626] text-white font-bold';
  }
  if (band === 'medium') {
    return 'bg-[#FACC15] text-slate-900 font-bold';
  }
  return 'bg-[#00A651] text-white font-bold';
}

function getRiskBadgeClass(score: number): string {
  const band = getPcraRiskScoreBand(score);
  if (band === 'high') {
    return 'bg-red-600 text-white';
  }
  if (band === 'medium') {
    return 'bg-yellow-400 text-slate-900';
  }
  return 'bg-emerald-600 text-white';
}

export const PcraAssessmentSection = forwardRef<PcraAssessmentHandle, PcraAssessmentSectionProps>(
  function PcraAssessmentSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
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

    // Create modal state (aligned with official MHKN 10-Domain PCRA Matrix)
    const [formOpen, setFormOpen] = useState(false);
    const [projectName, setProjectName] = useState('');
    const [contractorName, setContractorName] = useState('');
    const [contractorPic, setContractorPic] = useState('');
    const [location, setLocation] = useState(CONSTRUCTION_LOCATIONS[0]);
    const [impactedAreas, setImpactedAreas] = useState('');
    const [workType, setWorkType] = useState<PcraWorkType>('Tipe C');
    const [patientRiskGroup, setPatientRiskGroup] = useState<PcraPatientRiskGroup>('Sangat Tinggi');
    const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [endDate, setEndDate] = useState(() => {
      const d = new Date();
      d.setDate(d.getDate() + 14);
      return d.toISOString().slice(0, 10);
    });
    const [executionPeriod, setExecutionPeriod] = useState('');
    const [signDateLabel, setSignDateLabel] = useState(() => {
      const now = new Date();
      return `Jakarta, ${now.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`;
    });
    const [preparedByName, setPreparedByName] = useState('Dedi Handoko');
    const [preparedByRole, setPreparedByRole] = useState('Unit Head HSE');
    const [approvedByName, setApprovedByName] = useState('Suwari');
    const [approvedByRole, setApprovedByRole] = useState('Kadept FMSGA');
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [riskRows, setRiskRows] = useState<PcraRiskMatrixRow[]>(() =>
      createDefaultPcraRiskRows()
    );
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal state
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const pcraMatrixWrapRef = useRef<HTMLDivElement | null>(null);
    const scrollPcraMatrixBy = (dir: 1 | -1) => {
      const wrap = pcraMatrixWrapRef.current;
      if (!wrap) return;
      wrap.scrollBy({
        left: dir * Math.max(240, wrap.clientWidth * 0.6),
        behavior: 'smooth',
      });
    };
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

    const computedMatrix = useMemo(
      () => computePcraRiskMatrix(workType, patientRiskGroup),
      [workType, patientRiskGroup]
    );
    const computedRiskSummary = useMemo(
      () => computePcraRiskMatrixSummary(riskRows),
      [riskRows]
    );

    const summary = useMemo(() => {
      const kelasIV = assessmentRecords.filter(
        (r) => (r.pcraData?.riskClass || r.documentRef) === 'Kelas IV'
      ).length;
      const kelasIII = assessmentRecords.filter(
        (r) => (r.pcraData?.riskClass || r.documentRef) === 'Kelas III'
      ).length;
      const totalClosedDomains = assessmentRecords.reduce((acc, rec) => {
        const rows = resolvePcraRiskRows(rec);
        return acc + rows.filter((r) => r.status === 'Closed (Selesai)').length;
      }, 0);
      const totalDomains = assessmentRecords.reduce(
        (acc, rec) => acc + resolvePcraRiskRows(rec).length,
        0
      );
      return {
        total: assessmentRecords.length,
        kelasIV,
        kelasIII,
        totalClosedDomains,
        totalDomains,
      };
    }, [assessmentRecords]);

    const ym = useYearMonthFilter(assessmentRecords, (rec) => rec.date);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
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
    }, [ym.filtered, riskClassFilter, searchQuery]);

    const resetForm = () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      const end = new Date();
      end.setDate(end.getDate() + 14);
      const endIso = end.toISOString().slice(0, 10);
      setProjectName('');
      setContractorName('');
      setContractorPic('');
      setLocation(CONSTRUCTION_LOCATIONS[0]);
      setImpactedAreas('');
      setWorkType('Tipe C');
      setPatientRiskGroup('Sangat Tinggi');
      setStartDate(todayIso);
      setEndDate(endIso);
      setExecutionPeriod('');
      setSignDateLabel(
        `Jakarta, ${new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}`
      );
      setPreparedByName('Dedi Handoko');
      setPreparedByRole('Unit Head HSE');
      setApprovedByName('Suwari');
      setApprovedByRole('Kadept FMSGA');
      setPic(user.name);
      setNotes('');
      setRiskRows(createDefaultPcraRiskRows(`${todayIso} s/d ${endIso}`));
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

    const updateRiskRow = (idx: number, patch: Partial<PcraRiskMatrixRow>) => {
      setRiskRows((prev) =>
        prev.map((row, i) => {
          if (i !== idx) return row;
          const next = { ...row, ...patch };
          next.initialR = next.initialD * next.initialP;
          next.residualR = next.residualD * next.residualP;
          return next;
        })
      );
    };

    const handleAddCustomRiskRow = () => {
      setRiskRows((prev) => [
        ...prev,
        {
          no: prev.length + 1,
          formPemeriksaan: '',
          identifikasiBahaya: '',
          konsekuensiDampak: '',
          initialD: 3,
          initialP: 3,
          initialR: 9,
          jenisPengendali: 'Rekayasa Teknik, Administrasi, APD',
          langkahPerbaikan: '',
          residualD: 1,
          residualP: 1,
          residualR: 1,
          pic: contractorName ? `Kontraktor (${contractorName}), K3RS (${pic})` : `K3RS (${pic})`,
          tanggalPenyelesaian: executionPeriod || `${startDate} s/d ${endDate}`,
          status: 'Open (Proses)',
        },
      ]);
    };

    const handleRemoveRiskRow = (idx: number) => {
      setRiskRows((prev) =>
        prev.filter((_, i) => i !== idx).map((row, i) => ({ ...row, no: i + 1 }))
      );
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!projectName.trim() || !contractorName.trim()) {
        setFormError('Nama proyek dan nama kontraktor pelaksana wajib diisi.');
        return;
      }
      const cleanedRows = riskRows
        .filter((r) => r.formPemeriksaan.trim() || r.identifikasiBahaya.trim())
        .map((r, idx) => ({
          ...r,
          no: idx + 1,
          formPemeriksaan: r.formPemeriksaan.trim() || `Pemeriksaan #${idx + 1}`,
          initialR: r.initialD * r.initialP,
          residualR: r.residualD * r.residualP,
        }));
      if (cleanedRows.length === 0) {
        setFormError('Minimal 1 baris Form Pemeriksaan PCRA wajib diisi.');
        return;
      }

      const matrixSummary = computePcraRiskMatrixSummary(cleanedRows);
      const assessmentYear = Number((startDate || new Date().toISOString().slice(0, 10)).slice(0, 4)) || 2025;
      const periodDisplay =
        executionPeriod.trim() || (endDate ? `${startDate} s/d ${endDate}` : startDate);

      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_konstruksi_renovasi',
          subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
          title: projectName.trim(),
          reportTitle: `IDENTIFIKASI RISIKO PRE CONSTRUCTION RISK ASSESSMENT (PCRA) TAHUN ${assessmentYear} — ${projectName.trim()}`,
          location,
          date: startDate,
          dueDate: endDate || undefined,
          status:
            matrixSummary.openCount === 0
              ? 'Sesuai'
              : user.role === 'ADMIN'
                ? 'Dalam Proses'
                : 'Menunggu Verifikasi',
          riskLevel: computedMatrix.riskLevel,
          pic: pic.trim() || user.name,
          documentRef: computedMatrix.riskClass,
          numericValue: matrixSummary.reductionPct,
          numericUnit: '%',
          notes:
            notes.trim() ||
            `Identifikasi Risiko PCRA (${cleanedRows.length} Form Pemeriksaan · ${computedMatrix.riskClass} · ${computedMatrix.riskLevel}) untuk ${projectName.trim()} (${contractorName.trim()}).`,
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
            executionPeriod: periodDisplay,
            assessmentYear,
            signDateLabel: signDateLabel.trim(),
            preparedByName: preparedByName.trim() || 'Dedi Handoko',
            preparedByRole: preparedByRole.trim() || 'Unit Head HSE',
            approvedByName: approvedByName.trim() || 'Suwari',
            approvedByRole: approvedByRole.trim() || 'Kadept FMSGA',
            impactedAreas: impactedAreas.trim() || location,
            parameters: createDefaultPcraParameters(),
            riskRows: cleanedRows,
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

    const inspectRows = inspectRecord ? resolvePcraRiskRows(inspectRecord) : [];
    const inspectSummary = computePcraRiskMatrixSummary(inspectRows);

    return (
      <div className="space-y-4">
        {/* KPI Overview Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Dokumen PCRA
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              10 Form Pemeriksaan resmi MHKN
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ICRA Kelas IV (Risiko Tertinggi)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
              {summary.kelasIV}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Barrier ketat, HEPA & tekanan negatif
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ICRA Kelas III (Risiko Tinggi)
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
              Domain Risiko Closed (Selesai)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.totalClosedDomains}/{summary.totalDomains}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Verifikasi langkah perbaikan D×P=R
            </p>
          </div>
        </div>

        {/* 10-Domain Official MHKN Scope Reference Banner */}
        <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <HardHat className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                10 Form Pemeriksaan Identifikasi Risiko PCRA — Mayapada Hospital Kuningan
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Matriks R = D × P (1–4):</span>
              <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white">Tinggi ≥ 12</span>
              <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-slate-900">Sedang 5–11</span>
              <span className="px-1.5 py-0.5 rounded bg-[#00A651] text-white">Rendah 1–4</span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PCRA_OFFICIAL_10_DOMAINS.map((domain) => (
              <div
                key={domain.no}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                  isDark ? 'bg-slate-900/70 border-slate-700/70' : 'bg-white border-slate-200'
                }`}
              >
                <div className="font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                  {domain.no}. {domain.shortLabel}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Toolbar & Main Table */}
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
                <option value="ALL">Semua Kelas ICRA</option>
                <option value="Kelas IV">ICRA Kelas IV (Risiko Tertinggi)</option>
                <option value="Kelas III">ICRA Kelas III (Risiko Tinggi)</option>
                <option value="Kelas II">ICRA Kelas II (Sedang)</option>
                <option value="Kelas I">ICRA Kelas I (Rendah)</option>
              </select>
              <YearMonthFilter
                idPrefix="pcra-assessment"
                year={ym.year}
                month={ym.month}
                onYearChange={ym.setYear}
                onMonthChange={ym.setMonth}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={filteredRecords.length}
                countNoun="penilaian"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Rekap
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Asesmen PCRA
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode &amp; Pelaksanaan</th>
                  <th className="py-2.5 px-3">Pekerjaan &amp; Kontraktor</th>
                  <th className="py-2.5 px-3">Tipe &amp; ICRA</th>
                  <th className="py-2.5 px-3">Penilaian Resiko (D×P=R)</th>
                  <th className="py-2.5 px-3">Status Penyelesaian</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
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
                    const rows = resolvePcraRiskRows(rec);
                    const stats = computePcraRiskMatrixSummary(rows);
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                            {p?.executionPeriod || rec.date}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-sm">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {p?.projectName || rec.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Kontraktor: <span className="font-medium text-slate-700 dark:text-slate-300">{p?.contractorName || '-'}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Lokasi: {rec.location}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getRiskClassBadge(
                              rc
                            )}`}
                          >
                            {p?.workType || 'Tipe C'} · ICRA {rc}
                          </span>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Risiko: {p?.patientRiskGroup || rec.riskLevel || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          {rows.length > 0 ? (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {rows.map((r) => (
                                  <span
                                    key={r.no}
                                    title={`${r.no}. ${r.formPemeriksaan}: Awal ${r.initialD}×${r.initialP}=${r.initialR} → Sisa ${r.residualD}×${r.residualP}=${r.residualR}`}
                                    className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1 rounded text-[10px] font-mono font-bold ${getRiskBadgeClass(
                                      r.initialR
                                    )}`}
                                  >
                                    {r.initialR}
                                  </span>
                                ))}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                                Awal maks <strong>R={stats.maxInitialR}</strong> → Setelah perbaikan{' '}
                                <strong className="text-emerald-700 dark:text-emerald-400">
                                  R≤{stats.maxResidualR}
                                </strong>{' '}
                                ({stats.highCount} Merah · {stats.mediumCount} Kuning · {stats.lowCount} Hijau)
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                              stats.openCount === 0 && stats.totalRows > 0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/40'
                            }`}
                          >
                            {stats.closedCount}/{stats.totalRows} Closed (Selesai)
                          </span>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Dibuat: {p?.preparedByName || rec.pic}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Matriks PCRA
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPrintReport(buildSinglePcraRiskAssessmentReport(rec, user.name))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0054A6]/30 text-[11px] font-medium text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10 cursor-pointer"
                              title="Export Dokumen PCRA"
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

        {/* Create Modal — Full 10-Domain Official MHKN PCRA Risk Matrix */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/65 backdrop-blur-xs">
            <div
              className={`w-full max-w-[96vw] xl:max-w-[1360px] max-h-[94vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div>
                  <h3 className="text-sm font-bold">
                    IDENTIFIKASI RISIKO PRE CONSTRUCTION RISK ASSESSMENT (PCRA) — Format Resmi MHKN
                  </h3>
                  <p className="text-[11px] text-sky-100">
                    10 Form Pemeriksaan · Penilaian Resiko (D × P = R) · Jenis Pengendali · Langkah Perbaikan · Setelah Perbaikan · PIC · Status
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                {/* Project Identity */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">
                      Judul Pekerjaan / Proyek Konstruksi *
                    </label>
                    <input
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Contoh: Pekerjaan Instalasi Mesin Autoclave & Renovasi Partisi di Ruang CSSD"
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
                      Kontraktor Pelaksana *
                    </label>
                    <input
                      type="text"
                      required
                      value={contractorName}
                      onChange={(e) => setContractorName(e.target.value)}
                      placeholder="PT. Paramount Bed Indonesia & PT. Nusa Daya Engineering"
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
                    <label className="block text-[11px] font-semibold mb-1">
                      Pelaksanaan (Teks Tampil di Header)
                    </label>
                    <input
                      type="text"
                      value={executionPeriod}
                      onChange={(e) => setExecutionPeriod(e.target.value)}
                      placeholder="Contoh: 14 - 22 Juli 2025"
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
                      placeholder="Ruang Penyimpanan Steril, OT (lantai atas), Ruang Linen..."
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Risk Matrix Selector */}
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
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
                          Klasifikasi ICRA &amp; Reduksi
                        </div>
                        <div className="text-sm font-bold text-[#0054A6] dark:text-sky-400">
                          {workType} · ICRA {computedMatrix.riskClass}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        -{computedRiskSummary.reductionPct}% Risiko
                      </span>
                    </div>
                  </div>
                </div>

                {/* Official 10-Domain Matrix Editor */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Tabel Matriks Identifikasi Risiko PCRA ({riskRows.length} Baris Pemeriksaan)
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddCustomRiskRow}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold hover:bg-[#0054A6]/10 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Baris Pemeriksaan
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full min-w-[1480px] text-left border-collapse text-[11px]">
                      <thead>
                        <tr>
                          <th rowSpan={2} className="py-2 px-2 w-10 sticky left-0 z-20 bg-slate-100 dark:bg-slate-800">No</th>
                          <th rowSpan={2} className="py-2 px-2 w-40 sticky left-10 z-20 bg-slate-100 dark:bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">Form Pemeriksaan</th>
                          <th rowSpan={2} className="py-2 px-2 w-60">Identifikasi Bahaya</th>
                          <th rowSpan={2} className="py-2 px-2 w-52">Konsekuensi / Dampak</th>
                          <th colSpan={3} className="py-1.5 px-2">Penilaian Resiko</th>
                          <th rowSpan={2} className="py-2 px-2 w-40">Jenis Pengendali</th>
                          <th rowSpan={2} className="py-2 px-2 w-64">Langkah Perbaikan</th>
                          <th colSpan={3} className="py-1.5 px-2">Setelah Perbaikan</th>
                          <th rowSpan={2} className="py-2 px-2 w-40">PIC</th>
                          <th rowSpan={2} className="py-2 px-2 w-28">Tanggal Penyelesaian</th>
                          <th rowSpan={2} className="py-2 px-2 w-32">Status</th>
                          <th rowSpan={2} className="py-2 px-1.5 w-9"></th>
                        </tr>
                        <tr>
                          <th className="py-1 px-1 w-12">D</th>
                          <th className="py-1 px-1 w-12">P</th>
                          <th className="py-1 px-1 w-11">R</th>
                          <th className="py-1 px-1 w-12">D</th>
                          <th className="py-1 px-1 w-12">P</th>
                          <th className="py-1 px-1 w-11">R</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {riskRows.map((row, idx) => (
                          <tr key={`${row.no}-${idx}`} className="align-top">
                            <td className="py-2 px-2 text-center font-mono font-bold sticky left-0 z-10 bg-white dark:bg-[#111C2E]">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-1.5 sticky left-10 z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                              <textarea
                                rows={3}
                                value={row.formPemeriksaan}
                                onChange={(e) =>
                                  updateRiskRow(idx, { formPemeriksaan: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <textarea
                                rows={3}
                                value={row.identifikasiBahaya}
                                onChange={(e) =>
                                  updateRiskRow(idx, { identifikasiBahaya: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <textarea
                                rows={3}
                                value={row.konsekuensiDampak}
                                onChange={(e) =>
                                  updateRiskRow(idx, { konsekuensiDampak: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            {/* Penilaian Resiko D / P / R */}
                            <td className="py-1.5 px-1 text-center">
                              <select
                                value={row.initialD}
                                onChange={(e) =>
                                  updateRiskRow(idx, {
                                    initialD: Number(e.target.value) as 1 | 2 | 3 | 4,
                                  })
                                }
                                className="w-11 h-7 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-mono font-semibold text-[11px]"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <select
                                value={row.initialP}
                                onChange={(e) =>
                                  updateRiskRow(idx, {
                                    initialP: Number(e.target.value) as 1 | 2 | 3 | 4,
                                  })
                                }
                                className="w-11 h-7 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-mono font-semibold text-[11px]"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <span
                                className={`inline-flex items-center justify-center w-8 h-7 rounded font-mono text-xs ${getRiskScoreCellClass(
                                  row.initialR
                                )}`}
                              >
                                {row.initialR}
                              </span>
                            </td>
                            <td className="py-1.5 px-1.5">
                              <textarea
                                rows={3}
                                value={row.jenisPengendali}
                                onChange={(e) =>
                                  updateRiskRow(idx, { jenisPengendali: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <textarea
                                rows={3}
                                value={row.langkahPerbaikan}
                                onChange={(e) =>
                                  updateRiskRow(idx, { langkahPerbaikan: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            {/* Setelah Perbaikan D / P / R */}
                            <td className="py-1.5 px-1 text-center">
                              <select
                                value={row.residualD}
                                onChange={(e) =>
                                  updateRiskRow(idx, {
                                    residualD: Number(e.target.value) as 1 | 2 | 3 | 4,
                                  })
                                }
                                className="w-11 h-7 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-mono font-semibold text-[11px]"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <select
                                value={row.residualP}
                                onChange={(e) =>
                                  updateRiskRow(idx, {
                                    residualP: Number(e.target.value) as 1 | 2 | 3 | 4,
                                  })
                                }
                                className="w-11 h-7 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-mono font-semibold text-[11px]"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <span
                                className={`inline-flex items-center justify-center w-8 h-7 rounded font-mono text-xs ${getRiskScoreCellClass(
                                  row.residualR
                                )}`}
                              >
                                {row.residualR}
                              </span>
                            </td>
                            <td className="py-1.5 px-1.5">
                              <textarea
                                rows={3}
                                value={row.pic}
                                onChange={(e) => updateRiskRow(idx, { pic: e.target.value })}
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="text"
                                value={row.tanggalPenyelesaian}
                                onChange={(e) =>
                                  updateRiskRow(idx, { tanggalPenyelesaian: e.target.value })
                                }
                                placeholder="14 - 23 Juli 2025"
                                className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <select
                                value={row.status}
                                onChange={(e) =>
                                  updateRiskRow(idx, {
                                    status: e.target.value as PcraRiskMatrixStatus,
                                  })
                                }
                                className="w-full h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                              >
                                <option value="Open (Proses)">Open (Proses)</option>
                                <option value="Closed (Selesai)">Closed (Selesai)</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              {riskRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRiskRow(idx)}
                                  title="Hapus baris"
                                  className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Official Signatories Section */}
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Tanggal Pengesahan</label>
                      <input
                        type="text"
                        value={signDateLabel}
                        onChange={(e) => setSignDateLabel(e.target.value)}
                        placeholder="Jakarta, 11 Juli 2025"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Dibuat Oleh (Nama)</label>
                      <input
                        type="text"
                        value={preparedByName}
                        onChange={(e) => setPreparedByName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Jabatan Pembuat</label>
                      <input
                        type="text"
                        value={preparedByRole}
                        onChange={(e) => setPreparedByRole(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Diketahui Oleh (Nama)</label>
                      <input
                        type="text"
                        value={approvedByName}
                        onChange={(e) => setApprovedByName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Jabatan Mengetahui</label>
                      <input
                        type="text"
                        value={approvedByRole}
                        onChange={(e) => setApprovedByRole(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Catatan Koordinasi Lintas Unit (PPI, FMSGA, Security, Unit Klinis)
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
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Asesmen PCRA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Inspect Modal — Official MHKN PCRA Matrix Document Layout */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/65 backdrop-blur-xs">
            <div
              className={`w-full max-w-[96vw] xl:max-w-[1400px] max-h-[93vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                      {inspectRecord.code}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs font-semibold">
                      {inspectRecord.pcraData?.workType || 'Tipe C'} · ICRA{' '}
                      {inspectRecord.pcraData?.riskClass || inspectRecord.documentRef} (
                      {inspectSummary.closedCount}/{inspectSummary.totalRows} Closed)
                    </span>
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.pcraData?.projectName || inspectRecord.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Cetak Matriks
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildSinglePcraRiskAssessmentReport(inspectRecord, user.name))
                    }
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Export PDF / Word
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectRecord(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Official MHKN PCRA Document Sheet Preview */}
                <div className="print-only-sheet rounded-xl border border-slate-300 bg-white text-slate-900 p-4 sm:p-5 shadow-xs space-y-4">
                  {/* Official Document Letterhead matching uploaded PDF */}
                  <div className="flex flex-col sm:flex-row items-center gap-4 border-b border-slate-200 pb-3">
                    <img
                      src={OFFICIAL_MAYAPADA_LOGO_URL}
                      alt="Mayapada Hospital"
                      className="h-11 w-auto object-contain shrink-0"
                    />
                    <div className="flex-1 text-center">
                      <h2 className="font-display font-extrabold text-sm sm:text-base tracking-wide text-slate-900 uppercase">
                        IDENTIFIKASI RISIKO PRE CONSTRUCTION RISK ASSESSMENT (PCRA) TAHUN{' '}
                        {inspectRecord.pcraData?.assessmentYear ||
                          Number(inspectRecord.date.slice(0, 4)) ||
                          2025}
                      </h2>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {inspectRecord.pcraData?.projectName || inspectRecord.title}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                        (Kontraktor: {inspectRecord.pcraData?.contractorName || '-'} | Pelaksanaan:{' '}
                        {inspectRecord.pcraData?.executionPeriod ||
                          `${inspectRecord.pcraData?.startDate || inspectRecord.date} s/d ${
                            inspectRecord.pcraData?.endDate || inspectRecord.dueDate || '-'
                          }`}{' '}
                        | {inspectRecord.pcraData?.workType || 'Tipe C'}, Risiko{' '}
                        {inspectRecord.pcraData?.patientRiskGroup === 'Sangat Tinggi'
                          ? 'Tertinggi'
                          : inspectRecord.pcraData?.patientRiskGroup || inspectRecord.riskLevel || '-'}
                        , ICRA {inspectRecord.pcraData?.riskClass || inspectRecord.documentRef || '-'})
                      </p>
                    </div>
                  </div>

                  {/* Official 15-Column Matrix Table matching uploaded PDF */}
                  <div className="no-print flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 mb-1">
                    <span>Matriks Penilaian Risiko (15 Kolom)</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span>← Geser ke samping untuk melihat seluruh kolom →</span>
                      <button
                        type="button"
                        onClick={() => scrollPcraMatrixBy(-1)}
                        aria-label="Geser tabel matriks PCRA ke kiri"
                        className="min-h-[32px] px-2 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Kiri
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollPcraMatrixBy(1)}
                        aria-label="Geser tabel matriks PCRA ke kanan"
                        className="min-h-[32px] px-2 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        Kanan
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </div>
                  <div
                    ref={pcraMatrixWrapRef}
                    tabIndex={0}
                    role="region"
                    aria-label="Tabel matriks PCRA, dapat digeser ke samping untuk melihat seluruh kolom"
                    className="overflow-x-auto pb-2 preview-horizontal-scroll max-w-full rounded-sm focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40"
                  >
                    <table
                      data-excel-filter-ignore="true"
                      className="w-full min-w-[1320px] print:min-w-0 border-collapse border border-slate-800 text-[11px] leading-snug text-slate-900"
                    >
                      <thead>
                        <tr className="bg-[#1F4E78] text-white text-center font-bold">
                          <th rowSpan={2} className="border border-slate-800 px-1.5 py-2 w-8">No</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-32">Form Pemeriksaan</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-56">Identifikasi Bahaya</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-48">Konsekuensi / Dampak</th>
                          <th colSpan={3} className="border border-slate-800 px-1.5 py-1.5">Penilaian Resiko</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-36">Jenis Pengendali</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-64">Langkah Perbaikan</th>
                          <th colSpan={3} className="border border-slate-800 px-1.5 py-1.5">Setelah Perbaikan</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-36">PIC</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-24">Tanggal Penyelesaian</th>
                          <th rowSpan={2} className="border border-slate-800 px-2 py-2 w-24">Status</th>
                        </tr>
                        <tr className="bg-[#1F4E78] text-white text-center font-bold">
                          <th className="border border-slate-800 px-1.5 py-1 w-8">D</th>
                          <th className="border border-slate-800 px-1.5 py-1 w-8">P</th>
                          <th className="border border-slate-800 px-1.5 py-1 w-9">R</th>
                          <th className="border border-slate-800 px-1.5 py-1 w-8">D</th>
                          <th className="border border-slate-800 px-1.5 py-1 w-8">P</th>
                          <th className="border border-slate-800 px-1.5 py-1 w-9">R</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inspectRows.map((row) => (
                          <tr key={row.no} className="align-top bg-white">
                            <td className="border border-slate-800 px-1.5 py-2 text-center font-bold">
                              {row.no}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 font-bold text-slate-900">
                              {row.formPemeriksaan}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 whitespace-pre-line">
                              {row.identifikasiBahaya}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 whitespace-pre-line">
                              {row.konsekuensiDampak}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-2 text-center align-middle font-mono">
                              {row.initialD}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-2 text-center align-middle font-mono">
                              {row.initialP}
                            </td>
                            <td
                              className={`border border-slate-800 px-1.5 py-2 text-center align-middle font-mono ${getRiskScoreCellClass(
                                row.initialR
                              )}`}
                            >
                              {row.initialR}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 text-center align-middle">
                              {row.jenisPengendali}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 whitespace-pre-line">
                              {row.langkahPerbaikan}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-2 text-center align-middle font-mono">
                              {row.residualD}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-2 text-center align-middle font-mono">
                              {row.residualP}
                            </td>
                            <td
                              className={`border border-slate-800 px-1.5 py-2 text-center align-middle font-mono ${getRiskScoreCellClass(
                                row.residualR
                              )}`}
                            >
                              {row.residualR}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 align-middle">
                              {row.pic}
                            </td>
                            <td className="border border-slate-800 px-2 py-2 text-center align-middle whitespace-nowrap">
                              {row.tanggalPenyelesaian}
                            </td>
                            <td
                              className={`border border-slate-800 px-2 py-2 text-center align-middle font-semibold ${
                                row.status === 'Closed (Selesai)'
                                  ? 'bg-[#E2EFDA] text-emerald-900'
                                  : 'bg-amber-50 text-amber-900'
                              }`}
                            >
                              {row.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Official Signatories Block matching uploaded PDF */}
                  <div className="pt-2 text-xs text-slate-900">
                    <p className="font-semibold mb-3">
                      {inspectRecord.pcraData?.signDateLabel || `Jakarta, ${inspectRecord.date}`}
                    </p>
                    <div className="grid grid-cols-2 gap-8 max-w-3xl mx-auto text-center">
                      <div>
                        <p className="font-semibold">Dibuat Oleh:</p>
                        <div className="h-14" />
                        <p className="font-bold underline">
                          {inspectRecord.pcraData?.preparedByName || inspectRecord.pic || 'Dedi Handoko'}
                        </p>
                        <p className="text-[11px] text-slate-700">
                          {inspectRecord.pcraData?.preparedByRole || 'Unit Head HSE'}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold">Diketahui Oleh:</p>
                        <div className="h-14" />
                        <p className="font-bold underline">
                          {inspectRecord.pcraData?.approvedByName || 'Suwari'}
                        </p>
                        <p className="text-[11px] text-slate-700">
                          {inspectRecord.pcraData?.approvedByRole || 'Kadept FMSGA'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {inspectRecord.notes && (
                  <div className={`no-print rounded-xl border p-3 text-xs ${subtleSurface}`}>
                    <span className="font-semibold">Catatan Koordinasi: </span>
                    {inspectRecord.notes}
                  </div>
                )}

                {canVerify && (
                  <div className={`no-print rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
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
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Setujui / Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Minta Revisi Mitigasi
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Dalam Proses')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-600 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Tunda / Dalam Proses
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
