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
  Bug,
  CheckCircle2,
  Clock,
  Eye,
  FileDown,
  GitBranch,
  Paperclip,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  PEST_COMPLAINT_SUBCATEGORY,
  PEST_FINDING_INDICATORS,
  PEST_FINDING_SUBCATEGORY,
  PEST_HOSPITAL_UNITS,
  PEST_INSPECTOR_SOURCES,
  PEST_MONTHLY_TARGET_MAX,
  PEST_TREATMENT_METHODS,
  PEST_TYPES,
  formatPestMonthLabel,
  getPestCaseCount,
  isPestComplaintRecord,
  isPestFindingRecord,
} from '../data/pestControlConfig';
import type {
  HseRecord,
  PestInspectorSource,
  PestType,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildPestComplaintReport,
  buildPestFindingReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface PestSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

export interface PestRcaPrefill {
  unit: string;
  dominantPest: PestType;
  evaluationPeriod: string;
  relatedCasesCount: number;
  problemHint?: string;
}

interface PestSourceSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onStartRcaForPrefill: (prefill: PestRcaPrefill) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

function readPhotoAttachment(
  file: File,
  onLoaded: (att: ReportAttachment) => void,
  onError: (msg: string) => void
) {
  if (file.size > MAX_PHOTO_BYTES) {
    onError('Ukuran lampiran maksimal 4 MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    onLoaded({
      fileName: file.name,
      mimeType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      dataUrl: String(reader.result || ''),
      uploadedAt: new Date().toISOString(),
    });
  };
  reader.onerror = () => onError('Gagal membaca file lampiran.');
  reader.readAsDataURL(file);
}

function statusBadgeClass(status: RecordStatus): string {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'Perlu Tindak Lanjut':
    case 'Terlambat':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    case 'Dalam Proses':
      return 'bg-sky-500/15 text-[#0054A6] dark:text-sky-300';
    default:
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-300';
  }
}

function riskBadgeClass(risk?: RiskLevel): string {
  switch (risk) {
    case 'Kritis':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
    case 'Tinggi':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    case 'Sedang':
      return 'bg-sky-500/15 text-[#0054A6] dark:text-sky-300';
    default:
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  }
}

// ============================================================================
// 1. REKAP KOMPLAIN UNIT HARIAN
// ============================================================================
export const PestComplaintSection = forwardRef<PestSectionHandle, PestSourceSectionProps>(
  function PestComplaintSection(
    {
      user,
      theme,
      records,
      onCreateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onStartRcaForPrefill,
      onOpenPrintReport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const complaintRecords = useMemo(
      () =>
        records
          .filter(isPestComplaintRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const unitOptions = useMemo(() => {
      const set = new Set([...PEST_HOSPITAL_UNITS, ...complaintRecords.map((r) => r.location)]);
      return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [complaintRecords]);

    const [searchQuery, setSearchQuery] = useState('');
    const [unitFilter, setUnitFilter] = useState('ALL');
    const [pestFilter, setPestFilter] = useState('ALL');

    // Create modal state
    const [formOpen, setFormOpen] = useState(false);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [reportTime, setReportTime] = useState('09:00');
    const [unit, setUnit] = useState(PEST_HOSPITAL_UNITS[0]);
    const [specificSpot, setSpecificSpot] = useState('');
    const [reporterName, setReporterName] = useState('');
    const [pestType, setPestType] = useState<PestType>('Semut');
    const [caseCount, setCaseCount] = useState('1');
    const [riskLevel, setRiskLevel] = useState<RiskLevel>('Sedang');
    const [responseHours, setResponseHours] = useState('4');
    const [initialAction, setInitialAction] = useState('');
    const [pic, setPic] = useState(user.name);
    const [status, setStatus] = useState<RecordStatus>('Selesai');
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal state
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const searchedRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return complaintRecords.filter((rec) => {
        if (unitFilter !== 'ALL' && rec.location !== unitFilter) return false;
        if (pestFilter !== 'ALL' && (rec.pestData?.pestType ?? 'Lainnya') !== pestFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.location,
          rec.pestData?.specificSpot ?? '',
          rec.pestData?.pestType ?? '',
          rec.pestData?.reporterName ?? '',
          rec.pestData?.initialAction ?? '',
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [complaintRecords, pestFilter, searchQuery, unitFilter]);

    // Saringan Tahun+Bulan menggantikan dropdown periode "YYYY-MM" lama:
    // menyaring tanggal laporan (rec.date) dan tetap menjadi dasar ringkasan
    // serta ekspor komplain, sama seperti perilaku saringan periode sebelumnya.
    const ym = useYearMonthFilter(searchedRecords, (r) => r.date);
    const filteredRecords = ym.filtered;

    const summary = useMemo(() => {
      const totalCases = filteredRecords.reduce((acc, r) => acc + getPestCaseCount(r), 0);
      const within24 = filteredRecords.filter((r) => r.pestData?.responseWithin24h !== false).length;
      const slaPct = filteredRecords.length > 0 ? Math.round((within24 / filteredRecords.length) * 100) : 100;
      const byUnit = new Map<string, number>();
      for (const r of filteredRecords) {
        byUnit.set(r.location, (byUnit.get(r.location) ?? 0) + getPestCaseCount(r));
      }
      let topUnit = '-';
      let topCount = 0;
      for (const [u, c] of byUnit.entries()) {
        if (c > topCount) {
          topCount = c;
          topUnit = u;
        }
      }
      return {
        reportCount: filteredRecords.length,
        totalCases,
        slaPct,
        topUnit,
        topCount,
      };
    }, [filteredRecords]);

    const resetForm = () => {
      setDate(new Date().toISOString().slice(0, 10));
      setReportTime(new Date().toTimeString().slice(0, 5));
      setUnit(PEST_HOSPITAL_UNITS[0]);
      setSpecificSpot('');
      setReporterName('');
      setPestType('Semut');
      setCaseCount('1');
      setRiskLevel('Sedang');
      setResponseHours('4');
      setInitialAction('');
      setPic(user.name);
      setStatus('Selesai');
      setAttachment(undefined);
      setFormError('');
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExport = () => {
      onOpenPrintReport(buildPestComplaintReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExport,
    }));

    const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setFormError('');
      readPhotoAttachment(file, setAttachment, setFormError);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!unit.trim() || !specificSpot.trim() || !initialAction.trim()) {
        setFormError('Unit pelapor, lokasi spesifik, dan tindakan penanganan wajib diisi.');
        return;
      }
      const countNum = Math.max(1, Math.round(Number(caseCount) || 1));
      const respNum = Math.max(0.5, Number(responseHours) || 1);
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'ling_pest_control',
          subCategory: PEST_COMPLAINT_SUBCATEGORY,
          title: `Komplain ${pestType} — ${unit} (${specificSpot.trim()})`,
          reportTitle: `Rekap Komplain Harian Pest Control — ${unit}`,
          location: unit,
          date,
          status,
          riskLevel,
          pic: pic.trim() || user.name,
          assigneeUnit: 'FMSGA',
          numericValue: countNum,
          numericTarget: PEST_MONTHLY_TARGET_MAX,
          numericUnit: 'Kasus',
          notes: initialAction.trim(),
          attachment,
          pestData: {
            kind: 'pest_complaint',
            pestType,
            caseCount: countNum,
            specificSpot: specificSpot.trim(),
            reportTime,
            reporterName: reporterName.trim() || `Staf ${unit}`,
            responseWithin24h: respNum <= 24,
            responseTimeHours: respNum,
            initialAction: initialAction.trim(),
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan komplain unit harian.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (nextStatus: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          nextStatus,
          verifyNote.trim() || `Verifikasi Rekap Komplain Pest Control oleh ${user.name}`
        );
        setInspectRecord(null);
        setVerifyNote('');
      } finally {
        setVerifying(false);
      }
    };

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
              Laporan Komplain Harian
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.reportCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Entri keluhan unit terdaftar</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Kasus / Titik Hama
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {summary.totalCases}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Terintegrasi ke Grafik Pemantauan</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              SLA Respon &lt; 24 Jam
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.slaPct}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Penanganan cepat keluhan unit</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Unit Komplain Tertinggi
            </p>
            <p className="mt-1 text-sm font-bold text-amber-600 dark:text-amber-400 truncate" title={summary.topUnit}>
              {summary.topUnit}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 font-mono">
              {summary.topCount > 0 ? `${summary.topCount} kasus tercatat` : 'Belum ada kasus'}
            </p>
          </div>
        </div>

        {/* Filter & Table Card */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, unit, lokasi, hama, pelapor..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <YearMonthFilter
                idPrefix="pest-complaint"
                year={ym.year}
                month={ym.month}
                onYearChange={ym.setYear}
                onMonthChange={ym.setMonth}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={ym.shownCount}
                countNoun="laporan"
              />
              <select
                value={pestFilter}
                onChange={(e) => setPestFilter(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Jenis Hama</option>
                {PEST_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[210px]"
              >
                <option value="ALL">Semua Unit</option>
                {unitOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Komplain
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Input Komplain Harian
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[940px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode &amp; Tanggal</th>
                  <th className="py-2.5 px-3">Unit &amp; Lokasi Spesifik</th>
                  <th className="py-2.5 px-3">Jenis Hama &amp; Jumlah</th>
                  <th className="py-2.5 px-3">Pelapor &amp; Respon</th>
                  <th className="py-2.5 px-3">Tindakan Awal &amp; Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada laporan komplain unit.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const d = rec.pestData;
                    const count = getPestCaseCount(rec);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {rec.date} {d?.reportTime ? `· ${d.reportTime}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {rec.location}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {d?.specificSpot || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Bug className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                            <span>{d?.pestType || 'Lainnya'}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              {count} Kasus
                            </span>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${riskBadgeClass(rec.riskLevel)}`}>
                              {rec.riskLevel || 'Sedang'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {d?.reporterName || rec.createdBy}
                          </div>
                          <div className="mt-0.5 inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <Clock className="w-3 h-3" />
                            <span>
                              {d?.responseTimeHours ? `${d.responseTimeHours} jam` : '< 24 jam'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {d?.initialAction || rec.notes || '-'}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(rec.status)}`}>
                              {rec.status}
                            </span>
                            <span className="text-[10px] text-slate-500">PIC: {rec.pic}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onStartRcaForPrefill({
                                  unit: rec.location,
                                  dominantPest: d?.pestType || 'Lainnya',
                                  evaluationPeriod: formatPestMonthLabel(rec.date.slice(0, 7), true),
                                  relatedCasesCount: count,
                                  problemHint: `Tindak lanjut komplain harian ${d?.pestType || 'hama'} di ${rec.location} (${d?.specificSpot || '-'}).`,
                                })
                              }
                              title="Buat Analisis RCA untuk unit ini"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#00A651]/40 text-[#007A3D] dark:text-emerald-300 hover:bg-[#00A651]/10 text-[11px] font-semibold cursor-pointer"
                            >
                              <GitBranch className="w-3.5 h-3.5" />
                              RCA
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

        {/* Create Complaint Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div className={`w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div className="flex items-center gap-2">
                  <Bug className="w-4 h-4" />
                  <h3 className="text-sm font-bold">Input Rekap Komplain Unit Harian (Pest Control)</h3>
                </div>
                <button type="button" onClick={() => setFormOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer">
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
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Laporan *</label>
                    <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jam Laporan</label>
                    <input type="time" value={reportTime} onChange={(e) => setReportTime(e.target.value)} className={inputClass} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Unit / Area Pelapor *</label>
                    <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
                      {unitOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Lokasi Spesifik *</label>
                    <input
                      type="text"
                      required
                      value={specificSpot}
                      onChange={(e) => setSpecificSpot(e.target.value)}
                      placeholder="Contoh: Pantry Perawat / Bawah Sink Tenant"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Nama Pelapor</label>
                    <input
                      type="text"
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Nama perawat / PIC unit"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jenis Hama / Vektor *</label>
                    <select value={pestType} onChange={(e) => setPestType(e.target.value as PestType)} className={inputClass}>
                      {PEST_TYPES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jumlah Kejadian / Titik *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={caseCount}
                      onChange={(e) => setCaseCount(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Tingkat Risiko</label>
                    <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value as RiskLevel)} className={inputClass}>
                      <option value="Rendah">Rendah</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Tinggi">Tinggi</option>
                      <option value="Kritis">Kritis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Waktu Respon Penanganan (Jam)</label>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={responseHours}
                      onChange={(e) => setResponseHours(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">PIC Penanganan</label>
                    <input type="text" value={pic} onChange={(e) => setPic(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Status Penanganan</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value as RecordStatus)} className={inputClass}>
                      <option value="Selesai">Selesai</option>
                      <option value="Sesuai">Sesuai</option>
                      <option value="Dalam Proses">Dalam Proses</option>
                      <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Tindakan Penanganan Awal / Treatment *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={initialAction}
                    onChange={(e) => setInitialAction(e.target.value)}
                    placeholder="Jelaskan tindakan cepat oleh Lingkungan / vendor pest control (mis. gel baiting, spraying, sealing)..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Dokumentasi Foto (Opsional, maks 4 MB)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#0054A6]" />
                      <span>Unggah Foto Bukti</span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    {attachment && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                        <Paperclip className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{attachment.fileName}</span>
                        <button type="button" onClick={() => setAttachment(undefined)} className="hover:text-rose-600 cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button type="button" onClick={() => setFormOpen(false)} className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" disabled={submitting} className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                    {submitting ? 'Menyimpan...' : 'Simpan Komplain Harian'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · Rekap Komplain Unit Harian
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">{inspectRecord.title}</h3>
                </div>
                <button type="button" onClick={() => setInspectRecord(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                <div className={`grid grid-cols-2 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Tanggal &amp; Jam</div>
                    <div className="font-semibold font-mono mt-0.5">
                      {inspectRecord.date} {inspectRecord.pestData?.reportTime || ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Unit &amp; Lokasi Spesifik</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                    <div className="text-slate-500">{inspectRecord.pestData?.specificSpot || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Jenis Hama &amp; Jumlah</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pestData?.pestType || 'Lainnya'} ({getPestCaseCount(inspectRecord)} Kasus)
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Pelapor &amp; Respon</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pestData?.reporterName || inspectRecord.createdBy} ·{' '}
                      {inspectRecord.pestData?.responseTimeHours
                        ? `${inspectRecord.pestData.responseTimeHours} jam`
                        : '< 24 jam'}
                    </div>
                  </div>
                </div>

                <div className={`rounded-xl border p-3.5 space-y-1 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase font-semibold text-slate-500">
                    Tindakan Penanganan Awal
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {inspectRecord.pestData?.initialAction || inspectRecord.notes || '-'}
                  </p>
                </div>

                {inspectRecord.attachment?.dataUrl && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <img
                      src={inspectRecord.attachment.dataUrl}
                      alt={inspectRecord.attachment.fileName}
                      className="max-h-64 w-full object-contain bg-slate-100 dark:bg-slate-950"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectRecord;
                      setInspectRecord(null);
                      onStartRcaForPrefill({
                        unit: target.location,
                        dominantPest: target.pestData?.pestType || 'Lainnya',
                        evaluationPeriod: formatPestMonthLabel(target.date.slice(0, 7), true),
                        relatedCasesCount: getPestCaseCount(target),
                        problemHint: `Tindak lanjut komplain ${target.pestData?.pestType || 'hama'} di ${target.location}.`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                  >
                    <GitBranch className="w-4 h-4" />
                    Buat Analisis RCA untuk Unit Ini
                  </button>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Laporan Komplain</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Selesai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Perlu Tindak Lanjut
                      </button>
                    </div>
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
          itemDetail={
            deleteTarget ? `${deleteTarget.code} · ${deleteTarget.date}` : undefined
          }
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);

// ============================================================================
// 2. TEMUAN PETUGAS (INSPEKSI LANGSUNG HSE / VENDOR PEST CONTROL)
// ============================================================================
export const PestFindingSection = forwardRef<PestSectionHandle, PestSourceSectionProps>(
  function PestFindingSection(
    {
      user,
      theme,
      records,
      onCreateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onStartRcaForPrefill,
      onOpenPrintReport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const findingRecords = useMemo(
      () =>
        records
          .filter(isPestFindingRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const unitOptions = useMemo(() => {
      const set = new Set([...PEST_HOSPITAL_UNITS, ...findingRecords.map((r) => r.location)]);
      return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [findingRecords]);

    const [searchQuery, setSearchQuery] = useState('');
    const [sourceFilter, setSourceFilter] = useState<'ALL' | PestInspectorSource>('ALL');
    const [pestFilter, setPestFilter] = useState('ALL');
    const [unitFilter, setUnitFilter] = useState('ALL');

    // Create modal state
    const [formOpen, setFormOpen] = useState(false);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [inspectorSource, setInspectorSource] = useState<PestInspectorSource>('Vendor Pest Control');
    const [vendorName, setVendorName] = useState('PT Rentokil Indonesia');
    const [inspectorName, setInspectorName] = useState(user.name);
    const [unit, setUnit] = useState(PEST_HOSPITAL_UNITS[0]);
    const [specificSpot, setSpecificSpot] = useState('');
    const [pestType, setPestType] = useState<PestType>('Tikus / Rodent');
    const [caseCount, setCaseCount] = useState('1');
    const [findingIndicator, setFindingIndicator] = useState(PEST_FINDING_INDICATORS[0]);
    const [treatmentMethod, setTreatmentMethod] = useState(PEST_TREATMENT_METHODS[0]);
    const [deviceStatus, setDeviceStatus] = useState<
      'Normal / Berfungsi' | 'Perlu Penggantian / Refill' | 'Tidak Tersedia'
    >('Normal / Berfungsi');
    const [unitRecommendation, setUnitRecommendation] = useState('');
    const [riskLevel, setRiskLevel] = useState<RiskLevel>('Sedang');
    const [status, setStatus] = useState<RecordStatus>('Selesai');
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

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return findingRecords.filter((rec) => {
        if (sourceFilter !== 'ALL' && rec.pestData?.inspectorSource !== sourceFilter) return false;
        if (pestFilter !== 'ALL' && (rec.pestData?.pestType ?? 'Lainnya') !== pestFilter) return false;
        if (unitFilter !== 'ALL' && rec.location !== unitFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.location,
          rec.pic,
          rec.pestData?.vendorName ?? '',
          rec.pestData?.specificSpot ?? '',
          rec.pestData?.pestType ?? '',
          rec.pestData?.findingIndicator ?? '',
          rec.pestData?.treatmentMethod ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [findingRecords, pestFilter, searchQuery, sourceFilter, unitFilter]);

    // Saringan Tahun+Bulan tampilan berdasarkan tanggal temuan (rec.date);
    // ringkasan dan ekspor tetap memakai filteredRecords seperti sebelumnya.
    const ym = useYearMonthFilter(filteredRecords, (r) => r.date);
    const visibleRecords = ym.filtered;

    const summary = useMemo(() => {
      const totalSpots = filteredRecords.reduce((acc, r) => acc + getPestCaseCount(r), 0);
      const byVendor = filteredRecords.filter(
        (r) => r.pestData?.inspectorSource === 'Vendor Pest Control'
      ).length;
      const byK3l = filteredRecords.length - byVendor;
      const needsAction = filteredRecords.filter(
        (r) => r.status === 'Perlu Tindak Lanjut' || r.status === 'Dalam Proses'
      ).length;
      return { totalReports: filteredRecords.length, totalSpots, byVendor, byK3l, needsAction };
    }, [filteredRecords]);

    const resetForm = () => {
      setDate(new Date().toISOString().slice(0, 10));
      setInspectorSource('Vendor Pest Control');
      setVendorName('PT Rentokil Indonesia');
      setInspectorName(user.name);
      setUnit(PEST_HOSPITAL_UNITS[0]);
      setSpecificSpot('');
      setPestType('Kecoa');
      setCaseCount('1');
      setFindingIndicator(PEST_FINDING_INDICATORS[0]);
      setTreatmentMethod(PEST_TREATMENT_METHODS[0]);
      setDeviceStatus('Normal / Berfungsi');
      setUnitRecommendation('');
      setRiskLevel('Sedang');
      setStatus('Selesai');
      setAttachment(undefined);
      setFormError('');
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExport = () => {
      onOpenPrintReport(buildPestFindingReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExport,
    }));

    const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setFormError('');
      readPhotoAttachment(file, setAttachment, setFormError);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!unit.trim() || !specificSpot.trim() || !unitRecommendation.trim()) {
        setFormError('Unit inspeksi, lokasi spesifik, dan rekomendasi perbaikan wajib diisi.');
        return;
      }
      const countNum = Math.max(1, Math.round(Number(caseCount) || 1));
      const sourceTag = inspectorSource === 'Vendor Pest Control' ? 'Vendor' : 'HSE';
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'ling_pest_control',
          subCategory: PEST_FINDING_SUBCATEGORY,
          title: `Temuan ${pestType} (${sourceTag}) — ${unit}`,
          reportTitle: `Laporan Temuan Lapangan Pest Control — ${unit}`,
          location: unit,
          date,
          status,
          riskLevel,
          pic: inspectorName.trim() || user.name,
          assigneeUnit: 'FMSGA',
          numericValue: countNum,
          numericUnit: 'Titik',
          notes: `${findingIndicator}. Treatment: ${treatmentMethod}. Rekomendasi: ${unitRecommendation.trim()}`,
          attachment,
          pestData: {
            kind: 'pest_finding',
            pestType,
            caseCount: countNum,
            specificSpot: specificSpot.trim(),
            inspectorSource,
            vendorName:
              inspectorSource === 'Vendor Pest Control'
                ? vendorName.trim() || 'Vendor Pest Control'
                : undefined,
            findingIndicator,
            treatmentMethod,
            deviceStatus,
            unitRecommendation: unitRecommendation.trim(),
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan temuan petugas.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (nextStatus: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          nextStatus,
          verifyNote.trim() || `Verifikasi Temuan Petugas Pest Control oleh ${user.name}`
        );
        setInspectRecord(null);
        setVerifyNote('');
      } finally {
        setVerifying(false);
      }
    };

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
              Laporan Inspeksi Lapangan
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.totalReports}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {summary.byVendor} Vendor · {summary.byK3l} Petugas HSE
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Titik Temuan
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {summary.totalSpots}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Masuk otomatis ke Grafik Tren</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Temuan Terkendali
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.totalReports - summary.needsAction}/{summary.totalReports}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Sudah ditreatment &amp; selesai</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Perlu Tindak Lanjut Unit
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.needsAction}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Rekomendasi sanitasi / sealing</p>
          </div>
        </div>

        {/* Filter & Table Card */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, petugas/vendor, unit, treatment..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'ALL' | PestInspectorSource)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Sumber Petugas</option>
                {PEST_INSPECTOR_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={pestFilter}
                onChange={(e) => setPestFilter(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Jenis Hama</option>
                {PEST_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[210px]"
              >
                <option value="ALL">Semua Unit</option>
                {unitOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <YearMonthFilter
                idPrefix="pest-finding"
                year={ym.year}
                month={ym.month}
                onYearChange={ym.setYear}
                onMonthChange={ym.setMonth}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={ym.shownCount}
                countNoun="temuan"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Temuan
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Input Temuan Petugas
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[980px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode &amp; Tanggal</th>
                  <th className="py-2.5 px-3">Sumber &amp; Petugas</th>
                  <th className="py-2.5 px-3">Unit &amp; Lokasi Spesifik</th>
                  <th className="py-2.5 px-3">Hama &amp; Indikator Lapangan</th>
                  <th className="py-2.5 px-3">Treatment &amp; Perangkat</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {visibleRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada catatan temuan petugas HSE / vendor pest control.
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => {
                    const d = rec.pestData;
                    const count = getPestCaseCount(rec);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            {rec.code}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">{rec.date}</div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-[200px]">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                              d?.inspectorSource === 'Vendor Pest Control'
                                ? 'bg-sky-500/15 text-[#0054A6] dark:text-sky-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {d?.inspectorSource || 'Petugas HSE / Lingkungan'}
                          </span>
                          <div className="font-medium text-slate-900 dark:text-slate-100 mt-1">
                            {rec.pic}
                          </div>
                          {d?.vendorName && (
                            <div className="text-[11px] text-slate-500">{d.vendorName}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {rec.location}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {d?.specificSpot || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-[220px]">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <span>{d?.pestType || 'Lainnya'}</span>
                            <span className="font-mono text-[11px] text-[#0054A6] dark:text-sky-400">
                              ({count} Titik)
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {d?.findingIndicator || '-'}
                          </div>
                          <span className={`inline-flex mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${riskBadgeClass(rec.riskLevel)}`}>
                            Risiko {rec.riskLevel || 'Sedang'}
                          </span>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {d?.treatmentMethod || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Perangkat: {d?.deviceStatus || 'Normal / Berfungsi'}
                          </div>
                          <span className={`inline-flex mt-1 px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(rec.status)}`}>
                            {rec.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onStartRcaForPrefill({
                                  unit: rec.location,
                                  dominantPest: d?.pestType || 'Lainnya',
                                  evaluationPeriod: formatPestMonthLabel(rec.date.slice(0, 7), true),
                                  relatedCasesCount: count,
                                  problemHint: `Temuan inspeksi ${d?.pestType || 'hama'} (${d?.findingIndicator || '-'}) di ${rec.location}.`,
                                })
                              }
                              title="Buat Analisis RCA untuk temuan ini"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#00A651]/40 text-[#007A3D] dark:text-emerald-300 hover:bg-[#00A651]/10 text-[11px] font-semibold cursor-pointer"
                            >
                              <GitBranch className="w-3.5 h-3.5" />
                              RCA
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

        {/* Create Finding Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div className={`w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4" />
                  <h3 className="text-sm font-bold">Input Temuan Inspeksi Petugas HSE / Vendor</h3>
                </div>
                <button type="button" onClick={() => setFormOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer">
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
                    <label className="block text-[11px] font-semibold mb-1">Tanggal Inspeksi *</label>
                    <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Sumber Petugas *</label>
                    <select
                      value={inspectorSource}
                      onChange={(e) => setInspectorSource(e.target.value as PestInspectorSource)}
                      className={inputClass}
                    >
                      {PEST_INSPECTOR_SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  {inspectorSource === 'Vendor Pest Control' && (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Nama Vendor Pest Control</label>
                      <input
                        type="text"
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="Contoh: PT Rentokil Indonesia"
                        className={inputClass}
                      />
                    </div>
                  )}
                  <div className={inspectorSource === 'Vendor Pest Control' ? '' : 'md:col-span-2'}>
                    <label className="block text-[11px] font-semibold mb-1">Nama Petugas / Teknisi *</label>
                    <input
                      type="text"
                      required
                      value={inspectorName}
                      onChange={(e) => setInspectorName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Unit / Area Inspeksi *</label>
                    <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
                      {unitOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Lokasi Spesifik / Nomor Perangkat *</label>
                    <input
                      type="text"
                      required
                      value={specificSpot}
                      onChange={(e) => setSpecificSpot(e.target.value)}
                      placeholder="Contoh: Rodent Bait Station #04, Bawah Sink, Celah Pintu Dock"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jenis Hama / Vektor</label>
                    <select value={pestType} onChange={(e) => setPestType(e.target.value as PestType)} className={inputClass}>
                      {PEST_TYPES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jumlah Titik Temuan *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={caseCount}
                      onChange={(e) => setCaseCount(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Indikator / Bukti Lapangan</label>
                    <select
                      value={findingIndicator}
                      onChange={(e) => setFindingIndicator(e.target.value)}
                      className={inputClass}
                    >
                      {PEST_FINDING_INDICATORS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Metode Treatment Dilakukan</label>
                    <select
                      value={treatmentMethod}
                      onChange={(e) => setTreatmentMethod(e.target.value)}
                      className={inputClass}
                    >
                      {PEST_TREATMENT_METHODS.map((tm) => (
                        <option key={tm} value={tm}>
                          {tm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kondisi Bait Station / Insect Killer</label>
                    <select
                      value={deviceStatus}
                      onChange={(e) =>
                        setDeviceStatus(
                          e.target.value as
                            | 'Normal / Berfungsi'
                            | 'Perlu Penggantian / Refill'
                            | 'Tidak Tersedia'
                        )
                      }
                      className={inputClass}
                    >
                      <option value="Normal / Berfungsi">Normal / Berfungsi</option>
                      <option value="Perlu Penggantian / Refill">Perlu Penggantian / Refill</option>
                      <option value="Tidak Tersedia">Tidak Tersedia</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Risiko &amp; Status</label>
                    <div className="grid grid-cols-2 gap-2">
                      <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value as RiskLevel)} className={inputClass}>
                        <option value="Rendah">Rendah</option>
                        <option value="Sedang">Sedang</option>
                        <option value="Tinggi">Tinggi</option>
                        <option value="Kritis">Kritis</option>
                      </select>
                      <select value={status} onChange={(e) => setStatus(e.target.value as RecordStatus)} className={inputClass}>
                        <option value="Selesai">Selesai</option>
                        <option value="Sesuai">Sesuai</option>
                        <option value="Perlu Tindak Lanjut">Tindak Lanjut</option>
                        <option value="Dalam Proses">Proses</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Rekomendasi Perbaikan untuk Unit / Engineering *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={unitRecommendation}
                    onChange={(e) => setUnitRecommendation(e.target.value)}
                    placeholder="Contoh: Pasang kasa drainase, sealing celah nat keramik, tingkatkan jadwal deep cleaning..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Foto Temuan Lapangan (Opsional, maks 4 MB)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#0054A6]" />
                      <span>Unggah Foto Temuan</span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    {attachment && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                        <Paperclip className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{attachment.fileName}</span>
                        <button type="button" onClick={() => setAttachment(undefined)} className="hover:text-rose-600 cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button type="button" onClick={() => setFormOpen(false)} className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" disabled={submitting} className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                    {submitting ? 'Menyimpan...' : 'Simpan Temuan Petugas'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · Temuan Petugas ({inspectRecord.pestData?.inspectorSource || 'HSE'})
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">{inspectRecord.title}</h3>
                </div>
                <button type="button" onClick={() => setInspectRecord(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                <div className={`grid grid-cols-2 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Tanggal &amp; Petugas</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.date} · {inspectRecord.pic}</div>
                    {inspectRecord.pestData?.vendorName && (
                      <div className="text-slate-500">{inspectRecord.pestData.vendorName}</div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Unit &amp; Lokasi Spesifik</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                    <div className="text-slate-500">{inspectRecord.pestData?.specificSpot || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Jenis Hama &amp; Indikator</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.pestData?.pestType || 'Lainnya'} ({getPestCaseCount(inspectRecord)} Titik)
                    </div>
                    <div className="text-slate-500">{inspectRecord.pestData?.findingIndicator || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Treatment &amp; Perangkat</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.pestData?.treatmentMethod || '-'}</div>
                    <div className="text-slate-500">{inspectRecord.pestData?.deviceStatus || '-'}</div>
                  </div>
                </div>

                <div className={`rounded-xl border p-3.5 space-y-1 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase font-semibold text-slate-500">
                    Rekomendasi Perbaikan Unit
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {inspectRecord.pestData?.unitRecommendation || inspectRecord.notes || '-'}
                  </p>
                </div>

                {inspectRecord.attachment?.dataUrl && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <img
                      src={inspectRecord.attachment.dataUrl}
                      alt={inspectRecord.attachment.fileName}
                      className="max-h-64 w-full object-contain bg-slate-100 dark:bg-slate-950"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectRecord;
                      setInspectRecord(null);
                      onStartRcaForPrefill({
                        unit: target.location,
                        dominantPest: target.pestData?.pestType || 'Lainnya',
                        evaluationPeriod: formatPestMonthLabel(target.date.slice(0, 7), true),
                        relatedCasesCount: getPestCaseCount(target),
                        problemHint: `Temuan inspeksi ${target.pestData?.pestType || 'hama'} di ${target.location} (${target.pestData?.findingIndicator || '-'}).`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                  >
                    <GitBranch className="w-4 h-4" />
                    Buat Analisis RCA untuk Unit Ini
                  </button>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Temuan Petugas</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Selesai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Perlu Tindak Lanjut
                      </button>
                    </div>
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
          itemDetail={
            deleteTarget ? `${deleteTarget.code} · ${deleteTarget.date}` : undefined
          }
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
