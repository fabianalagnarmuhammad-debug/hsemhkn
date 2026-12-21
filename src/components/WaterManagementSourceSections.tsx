import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Eye,
  FileDown,
  Gauge,
  Paperclip,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import {
  CLEAN_WATER_PH_MAX,
  CLEAN_WATER_PH_MIN,
  CLEAN_WATER_RO_LOCATIONS,
  CLEAN_WATER_RO_SUBCATEGORY,
  CLEAN_WATER_TDS_MAX_PPM,
  IPAL_LOCATIONS,
  IPAL_PERMIT_MAX_DEBIT_M3,
  IPAL_PH_MAX,
  IPAL_PH_MIN,
  IPAL_TEMP_MAX_C,
  RO_GENERAL_TDS_MAX_PPM,
  RO_HD_TDS_MAX_PPM,
  WASTEWATER_DEBIT_SUBCATEGORY,
  WATER_EQUIPMENT_CONDITIONS,
  WATER_SHIFTS,
  WATER_SYSTEM_TYPES,
  computeWaterOperationalSummary,
  evaluateCleanWaterRoCompliance,
  evaluateWastewaterCompliance,
  isCleanWaterRoRecord,
  isRoSystemType,
  isWastewaterDebitRecord,
} from '../data/waterManagementConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WaterEquipmentCondition,
  WaterMeasurementShift,
  WaterSystemType,
} from '../types/hse';
import {
  buildCleanWaterRoReport,
  buildWastewaterDebitReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface WaterSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
  openRecordById: (id: string) => void;
}

interface WaterSourceSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

function readPhotoAttachment(
  file: File,
  onLoaded: (att: ReportAttachment) => void,
  onError: (msg: string) => void
) {
  if (file.size > MAX_PHOTO_BYTES) {
    onError('Ukuran lampiran foto maksimal 4 MB.');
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
  reader.onerror = () => onError('Gagal membaca file foto.');
  reader.readAsDataURL(file);
}

function statusBadgeClass(status: RecordStatus, isDark: boolean): string {
  if (status === 'Sesuai' || status === 'Selesai') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (status === 'Perlu Tindak Lanjut' || status === 'Terlambat') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border border-sky-200';
}

function conditionBadgeClass(cond: WaterEquipmentCondition | undefined, isDark: boolean): string {
  if (cond === 'Gangguan / Perbaikan') {
    return isDark
      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-red-50 text-red-700 border border-red-200';
  }
  if (cond === 'Perlu Perhatian / Backwash') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return isDark
    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
    : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
}

function formatNum(val: number | undefined, decimals = 1): string {
  if (val === undefined || !Number.isFinite(val)) return '-';
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: Number.isInteger(val) ? 0 : decimals,
    maximumFractionDigits: decimals,
  });
}

// ============================================================================
// 1. REKAP DEBIT AIR LIMBAH (INLET & OUTLET IPAL)
// ============================================================================

export const WastewaterDebitSection = forwardRef<
  WaterSectionHandle,
  WaterSourceSectionProps
>(function WastewaterDebitSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const wastewaterRecords = useMemo(
    () =>
      records
        .filter(isWastewaterDebitRecord)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [records]
  );

  const summary = useMemo(
    () => computeWaterOperationalSummary(wastewaterRecords),
    [wastewaterRecords]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Create form state
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [shiftLabel, setShiftLabel] = useState<WaterMeasurementShift>('Harian (24 Jam)');
  const [location, setLocation] = useState(IPAL_LOCATIONS[0]);
  const [meterCode, setMeterCode] = useState('MHKN-IPAL-OUT-01');
  const [inletStandAwal, setInletStandAwal] = useState<string>('');
  const [inletStandAkhir, setInletStandAkhir] = useState<string>('');
  const [inletDebitM3, setInletDebitM3] = useState<string>('150');
  const [outletStandAwal, setOutletStandAwal] = useState<string>('');
  const [outletStandAkhir, setOutletStandAkhir] = useState<string>('');
  const [outletDebitM3, setOutletDebitM3] = useState<string>('142');
  const [maxPermitDebitM3, setMaxPermitDebitM3] = useState<string>(
    String(IPAL_PERMIT_MAX_DEBIT_M3)
  );
  const [phInlet, setPhInlet] = useState<string>('6.8');
  const [phOutlet, setPhOutlet] = useState<string>('7.2');
  const [tempOutletC, setTempOutletC] = useState<string>('28.5');
  const [chlorineMgL, setChlorineMgL] = useState<string>('0.4');
  const [blowerCondition, setBlowerCondition] =
    useState<WaterEquipmentCondition>('Normal / Optimal');
  const [pumpCondition, setPumpCondition] =
    useState<WaterEquipmentCondition>('Normal / Optimal');
  const [chlorinationCondition, setChlorinationCondition] =
    useState<WaterEquipmentCondition>('Normal / Optimal');
  const [pic, setPic] = useState(user.name);
  const [status, setStatus] = useState<RecordStatus>('Sesuai');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>();
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Verify state
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreateModal = () => {
    const latest = wastewaterRecords[0]?.waterData;
    setDate(new Date().toISOString().slice(0, 10));
    setShiftLabel('Harian (24 Jam)');
    setLocation(IPAL_LOCATIONS[0]);
    setMeterCode(latest?.meterCode || 'MHKN-IPAL-OUT-01');
    setInletStandAwal(latest?.inletStandAkhir ? String(latest.inletStandAkhir) : '');
    setInletStandAkhir('');
    setInletDebitM3('148');
    setOutletStandAwal(latest?.outletStandAkhir ? String(latest.outletStandAkhir) : '');
    setOutletStandAkhir('');
    setOutletDebitM3('140');
    setMaxPermitDebitM3(String(IPAL_PERMIT_MAX_DEBIT_M3));
    setPhInlet('6.8');
    setPhOutlet('7.2');
    setTempOutletC('28.4');
    setChlorineMgL('0.4');
    setBlowerCondition('Normal / Optimal');
    setPumpCondition('Normal / Optimal');
    setChlorinationCondition('Normal / Optimal');
    setPic(user.name);
    setStatus('Sesuai');
    setNotes('');
    setAttachment(undefined);
    setFormError('');
    setCreateOpen(true);
  };

  const handleExport = () => {
    onOpenPrintReport(buildWastewaterDebitReport(wastewaterRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport: handleExport,
    openRecordById: (id: string) => {
      const found = wastewaterRecords.find((r) => r.id === id);
      if (found) setInspectRecord(found);
    },
  }));

  const handleInletStandChange = (awalStr: string, akhirStr: string) => {
    setInletStandAwal(awalStr);
    setInletStandAkhir(akhirStr);
    const a = Number(awalStr);
    const b = Number(akhirStr);
    if (awalStr !== '' && akhirStr !== '' && Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      setInletDebitM3(String(Math.round((b - a) * 10) / 10));
    }
  };

  const handleOutletStandChange = (awalStr: string, akhirStr: string) => {
    setOutletStandAwal(awalStr);
    setOutletStandAkhir(akhirStr);
    const a = Number(awalStr);
    const b = Number(akhirStr);
    if (awalStr !== '' && akhirStr !== '' && Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      setOutletDebitM3(String(Math.round((b - a) * 10) / 10));
    }
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    readPhotoAttachment(file, setAttachment, setFormError);
  };

  const liveWarnings = useMemo(() => {
    const w: string[] = [];
    const out = Number(outletDebitM3);
    const maxP = Number(maxPermitDebitM3) || IPAL_PERMIT_MAX_DEBIT_M3;
    const phO = Number(phOutlet);
    const temp = Number(tempOutletC);
    if (Number.isFinite(out) && out > maxP) {
      w.push(`Debit outlet (${out} m³) melampaui kapasitas izin ${maxP} m³/hari.`);
    }
    if (phOutlet !== '' && Number.isFinite(phO) && (phO < IPAL_PH_MIN || phO > IPAL_PH_MAX)) {
      w.push(`pH outlet (${phO}) di luar rentang baku mutu ${IPAL_PH_MIN}–${IPAL_PH_MAX}.`);
    }
    if (tempOutletC !== '' && Number.isFinite(temp) && temp > IPAL_TEMP_MAX_C) {
      w.push(`Suhu outlet (${temp}°C) melebihi ambang ${IPAL_TEMP_MAX_C}°C.`);
    }
    if (
      blowerCondition === 'Gangguan / Perbaikan' ||
      pumpCondition === 'Gangguan / Perbaikan' ||
      chlorinationCondition === 'Gangguan / Perbaikan'
    ) {
      w.push('Terdapat peralatan IPAL berstatus Gangguan / Perbaikan.');
    }
    return w;
  }, [
    outletDebitM3,
    maxPermitDebitM3,
    phOutlet,
    tempOutletC,
    blowerCondition,
    pumpCondition,
    chlorinationCondition,
  ]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const inDebit = Number(inletDebitM3);
    const outDebit = Number(outletDebitM3);
    const permit = Number(maxPermitDebitM3) || IPAL_PERMIT_MAX_DEBIT_M3;
    const phOutVal = Number(phOutlet);

    if (!Number.isFinite(inDebit) || inDebit < 0) {
      setFormError('Debit inlet IPAL harus berupa angka valid (>= 0).');
      return;
    }
    if (!Number.isFinite(outDebit) || outDebit < 0) {
      setFormError('Debit outlet IPAL harus berupa angka valid (>= 0).');
      return;
    }
    if (!Number.isFinite(phOutVal) || phOutVal < 0 || phOutVal > 14) {
      setFormError('pH outlet harus berada di antara 0 – 14.');
      return;
    }

    const effectiveStatus: RecordStatus =
      liveWarnings.length > 0 && status === 'Sesuai' ? 'Perlu Tindak Lanjut' : status;

    setSubmitting(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_air_limbah',
        subCategory: WASTEWATER_DEBIT_SUBCATEGORY,
        title: `Swapantau Flowmeter Debit Inlet & Outlet IPAL (${meterCode.trim() || 'MHKN-IPAL-OUT-01'})`,
        reportTitle: `Rekap Debit Air Limbah IPAL — ${date} (${shiftLabel})`,
        location,
        date,
        status: effectiveStatus,
        riskLevel: liveWarnings.length > 0 ? 'Tinggi' : 'Rendah',
        pic: pic.trim() || user.name,
        assigneeUnit: 'FMSGA',
        numericValue: outDebit,
        numericTarget: permit,
        numericUnit: 'm³/hari',
        secondaryValue: phOutVal,
        secondaryLabel: 'pH Outlet',
        notes:
          notes.trim() ||
          `Debit inlet ${inDebit} m³/hari, outlet ${outDebit} m³/hari, pH outlet ${phOutVal}.`,
        attachment,
        waterData: {
          kind: 'wastewater_debit',
          shiftLabel,
          meterCode: meterCode.trim() || 'MHKN-IPAL-OUT-01',
          ...(inletStandAwal !== '' ? { inletStandAwal: Number(inletStandAwal) } : {}),
          ...(inletStandAkhir !== '' ? { inletStandAkhir: Number(inletStandAkhir) } : {}),
          inletDebitM3: inDebit,
          ...(outletStandAwal !== '' ? { outletStandAwal: Number(outletStandAwal) } : {}),
          ...(outletStandAkhir !== '' ? { outletStandAkhir: Number(outletStandAkhir) } : {}),
          outletDebitM3: outDebit,
          maxPermitDebitM3: permit,
          ...(phInlet !== '' ? { phInlet: Number(phInlet) } : {}),
          phOutlet: phOutVal,
          ...(tempOutletC !== '' ? { tempOutletC: Number(tempOutletC) } : {}),
          ...(chlorineMgL !== '' ? { chlorineMgL: Number(chlorineMgL) } : {}),
          blowerCondition,
          pumpCondition,
          chlorinationCondition,
        },
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data debit air limbah.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (newStatus: RecordStatus) => {
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(
        inspectRecord.id,
        newStatus,
        verifyNote.trim() || `Verifikasi pencatatan debit IPAL (${newStatus})`
      );
      setVerifyNote('');
      setInspectRecord(null);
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

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wastewaterRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        rec.code,
        rec.date,
        rec.location,
        rec.pic,
        rec.waterData?.meterCode ?? '',
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [wastewaterRecords, searchQuery, statusFilter]);

  // Saringan Tahun+Bulan untuk tabel debit air limbah (ekspor rekap
  // tetap memakai wastewaterRecords seperti semula).
  const ym = useYearMonthFilter(filteredRecords, (rec) => rec.date || rec.createdAt);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subtleSurface = isDark
    ? 'bg-slate-800/60 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';
  const inputClass = `w-full h-9 px-3 rounded-lg border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
  }`;

  const activeInspect = inspectRecord
    ? wastewaterRecords.find((r) => r.id === inspectRecord.id) ?? inspectRecord
    : null;

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Rata-rata Debit Outlet IPAL</span>
            <Waves className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
              {formatNum(summary.avgOutletM3)}
            </span>
            <span className="text-xs text-slate-500">m³/hari</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Utilisasi {summary.avgUtilizationPct}% dari izin {IPAL_PERMIT_MAX_DEBIT_M3} m³/hari
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Debit Inlet / Outlet</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold tabular-nums">
              {formatNum(summary.totalInletM3)} / {formatNum(summary.totalOutletM3)}
            </span>
            <span className="text-xs text-slate-500">m³</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Akumulasi {summary.wastewaterCount} pencatatan flowmeter
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Rata-rata pH Outlet</span>
            <Activity className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums text-[#00A651]">
              {formatNum(summary.avgPhOutlet)}
            </span>
            <span className="text-xs text-slate-500">pH</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Baku mutu PermenLHK: {IPAL_PH_MIN} – {IPAL_PH_MAX}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kepatuhan Baku Mutu</span>
            <CheckCircle2 className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.wastewaterCompliantCount}/{summary.wastewaterCount}
            </span>
            <span className="text-xs text-slate-500">log sesuai</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Debit, pH, suhu &amp; peralatan normal
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari tanggal, kode flowmeter, lokasi, PIC..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Status</option>
            <option value="Sesuai">Sesuai</option>
            <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
            <option value="Selesai">Selesai</option>
          </select>
          <YearMonthFilter
            idPrefix="air-limbah-debit"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="data"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Rekap Debit
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Debit Air Limbah
          </button>
        </div>
      </div>

      {/* Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Kode &amp; Tanggal</th>
                <th className="px-4 py-3 font-semibold">Lokasi &amp; Flowmeter</th>
                <th className="px-4 py-3 font-semibold text-right">Debit Inlet IPAL</th>
                <th className="px-4 py-3 font-semibold text-right">Debit Outlet IPAL</th>
                <th className="px-4 py-3 font-semibold">Mutu Efluen (pH / Suhu / Cl₂)</th>
                <th className="px-4 py-3 font-semibold">Kondisi IPAL &amp; Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Belum ada data debit air limbah.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const wd = rec.waterData;
                  const outVal = wd?.outletDebitM3 ?? rec.numericValue ?? 0;
                  const inVal = wd?.inletDebitM3;
                  const maxP = wd?.maxPermitDebitM3 ?? rec.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
                  const utilPct = maxP > 0 ? Math.round((outVal / maxP) * 100) : 0;
                  const evalResult = evaluateWastewaterCompliance(rec);

                  return (
                    <tr
                      key={rec.id}
                      className={
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rec.date} · {wd?.shiftLabel || 'Harian'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{rec.location}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Meter: {wd?.meterCode || 'MHKN-IPAL-OUT-01'} · PIC: {rec.pic}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-bold text-sky-600 dark:text-sky-400">
                          {inVal !== undefined ? `${formatNum(inVal)} m³` : '-'}
                        </div>
                        {wd?.inletStandAwal !== undefined && wd?.inletStandAkhir !== undefined && (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {formatNum(wd.inletStandAwal, 0)} → {formatNum(wd.inletStandAkhir, 0)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-extrabold text-[#0054A6] dark:text-sky-300">
                          {formatNum(outVal)} m³
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {utilPct}% dari batas {maxP} m³
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold tabular-nums">
                          pH Out: {formatNum(wd?.phOutlet ?? rec.secondaryValue)}
                          {wd?.phInlet !== undefined && (
                            <span className="text-slate-400 font-normal">
                              {' '}
                              (In: {formatNum(wd.phInlet)})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Suhu: {wd?.tempOutletC !== undefined ? `${formatNum(wd.tempOutletC)}°C` : '-'} · Cl₂:{' '}
                          {wd?.chlorineMgL !== undefined ? `${formatNum(wd.chlorineMgL, 2)} mg/L` : '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                              rec.status,
                              isDark
                            )}`}
                          >
                            {rec.status}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              evalResult.compliant
                                ? 'text-[#00A651]'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {evalResult.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectRecord(rec)}
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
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
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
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

      {/* Create Wastewater Debit Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Waves className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                  Input Rekap Debit Air Limbah (Inlet &amp; Outlet IPAL)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Catat pembacaan flowmeter inlet &amp; outlet IPAL, parameter baku mutu (pH, suhu, klorin), dan kondisi peralatan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-5 text-xs"
            >
              {formError && (
                <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30 px-3.5 py-2.5 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              {liveWarnings.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 px-3.5 py-2.5 text-amber-800 dark:text-amber-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Peringatan Baku Mutu / Operasional IPAL:
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {liveWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal Pencatatan *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Periode / Shift</label>
                  <select
                    value={shiftLabel}
                    onChange={(e) =>
                      setShiftLabel(e.target.value as WaterMeasurementShift)
                    }
                    className={inputClass}
                  >
                    {WATER_SHIFTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Lokasi / Titik IPAL</label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                  >
                    {IPAL_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Flowmeter</label>
                  <input
                    type="text"
                    value={meterCode}
                    onChange={(e) => setMeterCode(e.target.value)}
                    placeholder="MHKN-IPAL-OUT-01"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Batas Izin (m³/hari)</label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={maxPermitDebitM3}
                    onChange={(e) => setMaxPermitDebitM3(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Petugas (PIC)</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as RecordStatus)}
                    className={inputClass}
                  >
                    <option value="Sesuai">Sesuai</option>
                    <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              {/* Dual Flowmeter Cards: INLET & OUTLET */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* INLET IPAL */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                  <div className="font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wide text-[11px]">
                    1. Flowmeter Inlet IPAL (Air Limbah Masuk)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Awal (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={inletStandAwal}
                        onChange={(e) =>
                          handleInletStandChange(e.target.value, inletStandAkhir)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Akhir (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={inletStandAkhir}
                        onChange={(e) =>
                          handleInletStandChange(inletStandAwal, e.target.value)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Volume / Debit Inlet (m³/hari) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      value={inletDebitM3}
                      onChange={(e) => setInletDebitM3(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* OUTLET IPAL */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                  <div className="font-bold text-[#0054A6] dark:text-sky-300 uppercase tracking-wide text-[11px]">
                    2. Flowmeter Outlet IPAL (Efluen Keluar)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Awal (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={outletStandAwal}
                        onChange={(e) =>
                          handleOutletStandChange(e.target.value, outletStandAkhir)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Akhir (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={outletStandAkhir}
                        onChange={(e) =>
                          handleOutletStandChange(outletStandAwal, e.target.value)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Volume / Debit Outlet (m³/hari) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      value={outletDebitM3}
                      onChange={(e) => setOutletDebitM3(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Parameter Baku Mutu & Kondisi Peralatan */}
              <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                <div className="font-bold text-[11px] uppercase tracking-wide text-[#00A651]">
                  3. Parameter Swapantau Baku Mutu &amp; Kondisi Peralatan IPAL
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">pH Inlet</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="14"
                      value={phInlet}
                      onChange={(e) => setPhInlet(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      pH Outlet (6,0–9,0) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="14"
                      required
                      value={phOutlet}
                      onChange={(e) => setPhOutlet(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Suhu Outlet (°C)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={tempOutletC}
                      onChange={(e) => setTempOutletC(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Sisa Klorin (mg/L)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={chlorineMgL}
                      onChange={(e) => setChlorineMgL(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Blower Aerasi
                    </label>
                    <select
                      value={blowerCondition}
                      onChange={(e) =>
                        setBlowerCondition(e.target.value as WaterEquipmentCondition)
                      }
                      className={inputClass}
                    >
                      {WATER_EQUIPMENT_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Pompa Transfer / Sirkulasi
                    </label>
                    <select
                      value={pumpCondition}
                      onChange={(e) =>
                        setPumpCondition(e.target.value as WaterEquipmentCondition)
                      }
                      className={inputClass}
                    >
                      {WATER_EQUIPMENT_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Sistem Klorinasi / Disinfeksi
                    </label>
                    <select
                      value={chlorinationCondition}
                      onChange={(e) =>
                        setChlorinationCondition(
                          e.target.value as WaterEquipmentCondition
                        )
                      }
                      className={inputClass}
                    >
                      {WATER_EQUIPMENT_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Catatan & Foto Flowmeter */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Catatan Operasional</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catat kondisi bak ekualisasi, warna/bau efluen, dosis kaporit, atau tindak lanjut..."
                    className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Foto Flowmeter (Opsional)
                  </label>
                  <label
                    className={`flex items-center justify-center gap-2 h-16 px-3 rounded-lg border border-dashed cursor-pointer text-xs ${
                      isDark
                        ? 'border-slate-700 hover:border-sky-500 text-slate-300'
                        : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                    }`}
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {attachment ? attachment.fileName : 'Unggah Foto Meter'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Menyimpan...' : 'Simpan Pencatatan Debit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {activeInspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                    {activeInspect.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                      activeInspect.status,
                      isDark
                    )}`}
                  >
                    {activeInspect.status}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-0.5">{activeInspect.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Tanggal / Shift</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.date} · {activeInspect.waterData?.shiftLabel || 'Harian'}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Debit Inlet IPAL</div>
                  <div className="font-extrabold text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">
                    {formatNum(activeInspect.waterData?.inletDebitM3)} m³/hari
                  </div>
                  {activeInspect.waterData?.inletStandAwal !== undefined && (
                    <div className="text-[10px] text-slate-500">
                      Stand: {formatNum(activeInspect.waterData.inletStandAwal, 0)} →{' '}
                      {formatNum(activeInspect.waterData.inletStandAkhir, 0)}
                    </div>
                  )}
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Debit Outlet IPAL</div>
                  <div className="font-extrabold text-[#0054A6] dark:text-sky-300 mt-0.5 tabular-nums">
                    {formatNum(
                      activeInspect.waterData?.outletDebitM3 ?? activeInspect.numericValue
                    )}{' '}
                    m³/hari
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Batas Izin:{' '}
                    {activeInspect.waterData?.maxPermitDebitM3 ?? IPAL_PERMIT_MAX_DEBIT_M3}{' '}
                    m³/hari
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">pH Inlet / Outlet</div>
                  <div className="font-bold mt-0.5 tabular-nums">
                    {formatNum(activeInspect.waterData?.phInlet)} /{' '}
                    {formatNum(
                      activeInspect.waterData?.phOutlet ?? activeInspect.secondaryValue
                    )}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Suhu &amp; Sisa Klorin</div>
                  <div className="font-bold mt-0.5 tabular-nums">
                    {formatNum(activeInspect.waterData?.tempOutletC)}°C ·{' '}
                    {formatNum(activeInspect.waterData?.chlorineMgL, 2)} mg/L
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Petugas (PIC)</div>
                  <div className="font-bold mt-0.5">{activeInspect.pic}</div>
                </div>
              </div>

              <div className={`rounded-xl border p-3.5 ${subtleSurface} space-y-2`}>
                <div className="font-bold uppercase text-[11px] text-slate-500">
                  Kondisi Peralatan IPAL
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">Blower Aerasi</div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-semibold ${conditionBadgeClass(
                        activeInspect.waterData?.blowerCondition,
                        isDark
                      )}`}
                    >
                      {activeInspect.waterData?.blowerCondition || 'Normal / Optimal'}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Pompa Transfer</div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-semibold ${conditionBadgeClass(
                        activeInspect.waterData?.pumpCondition,
                        isDark
                      )}`}
                    >
                      {activeInspect.waterData?.pumpCondition || 'Normal / Optimal'}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Sistem Klorinasi</div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-semibold ${conditionBadgeClass(
                        activeInspect.waterData?.chlorinationCondition,
                        isDark
                      )}`}
                    >
                      {activeInspect.waterData?.chlorinationCondition || 'Normal / Optimal'}
                    </span>
                  </div>
                </div>
              </div>

              {activeInspect.notes && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="font-bold uppercase text-[11px] text-slate-500 mb-1">
                    Catatan Operasional
                  </div>
                  <p className="leading-relaxed">{activeInspect.notes}</p>
                </div>
              )}

              {activeInspect.attachment?.dataUrl && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface} space-y-2`}>
                  <div className="font-bold flex items-center gap-1.5 text-[11px] uppercase text-slate-500">
                    <Paperclip className="w-3.5 h-3.5" />
                    Dokumentasi Flowmeter ({activeInspect.attachment.fileName})
                  </div>
                  <img
                    src={activeInspect.attachment.dataUrl}
                    alt={activeInspect.attachment.fileName}
                    className="max-h-56 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                  />
                </div>
              )}

              {canVerify && (
                <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                  <div className="font-semibold">Verifikasi Pencatatan Debit IPAL</div>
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
                      onClick={() => handleVerify('Sesuai')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verifikasi Sesuai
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
});

// ============================================================================
// 2. AIR BERSIH & RO (REVERSE OSMOSIS)
// ============================================================================

export const CleanWaterRoSection = forwardRef<
  WaterSectionHandle,
  WaterSourceSectionProps
>(function CleanWaterRoSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const cleanRoRecords = useMemo(
    () =>
      records
        .filter(isCleanWaterRoRecord)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [records]
  );

  const summary = useMemo(
    () => computeWaterOperationalSummary(cleanRoRecords),
    [cleanRoRecords]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [systemFilter, setSystemFilter] = useState<string>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Form state
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [shiftLabel, setShiftLabel] = useState<WaterMeasurementShift>('Harian (24 Jam)');
  const [waterSystemType, setWaterSystemType] = useState<WaterSystemType>(
    'Air Bersih PDAM / PAM Jaya'
  );
  const [location, setLocation] = useState(CLEAN_WATER_RO_LOCATIONS[0]);
  const [meterCode, setMeterCode] = useState('MHKN-PAM-IN-01');
  const [meterStandAwal, setMeterStandAwal] = useState('');
  const [meterStandAkhir, setMeterStandAkhir] = useState('');
  const [usageVolumeM3, setUsageVolumeM3] = useState('170');
  const [roPermeateM3, setRoPermeateM3] = useState('9.0');
  const [roRejectM3, setRoRejectM3] = useState('3.2');
  const [tdsPpm, setTdsPpm] = useState('145');
  const [conductivityUsCm, setConductivityUsCm] = useState('');
  const [cleanWaterPh, setCleanWaterPh] = useState('7.2');
  const [freeChlorineMgL, setFreeChlorineMgL] = useState('0.35');
  const [pressureBar, setPressureBar] = useState('3.5');
  const [systemCondition, setSystemCondition] =
    useState<WaterEquipmentCondition>('Normal / Optimal');
  const [pic, setPic] = useState(user.name);
  const [status, setStatus] = useState<RecordStatus>('Sesuai');
  const [maintenanceNote, setMaintenanceNote] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>();
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isRoSelected = isRoSystemType(waterSystemType);
  const isRoHdSelected = waterSystemType === 'Instalasi RO Hemodialisa';

  const handleSystemTypeChange = (nextType: WaterSystemType) => {
    setWaterSystemType(nextType);
    if (nextType === 'Air Bersih PDAM / PAM Jaya') {
      setLocation(CLEAN_WATER_RO_LOCATIONS[0]);
      setMeterCode('MHKN-PAM-IN-01');
      setUsageVolumeM3('172');
      setTdsPpm('145');
      setConductivityUsCm('');
      setFreeChlorineMgL('0.35');
      setPressureBar('3.4');
    } else if (nextType === 'Air Bersih Deep Well / GWT') {
      setLocation(CLEAN_WATER_RO_LOCATIONS[1]);
      setMeterCode('MHKN-GWT-BP-01');
      setUsageVolumeM3('36');
      setTdsPpm('188');
      setConductivityUsCm('');
      setFreeChlorineMgL('0.3');
      setPressureBar('4.0');
    } else if (nextType === 'Instalasi RO Hemodialisa') {
      setLocation(CLEAN_WATER_RO_LOCATIONS[2]);
      setMeterCode('MHKN-RO-HD-01');
      setRoPermeateM3('9.2');
      setRoRejectM3('3.3');
      setUsageVolumeM3('12.5');
      setTdsPpm('2.5');
      setConductivityUsCm('4.9');
      setFreeChlorineMgL('0.0');
      setPressureBar('8.5');
    } else if (nextType === 'Instalasi RO CSSD & Laboratorium') {
      setLocation(CLEAN_WATER_RO_LOCATIONS[3]);
      setMeterCode('MHKN-RO-CSSD-01');
      setRoPermeateM3('6.0');
      setRoRejectM3('2.2');
      setUsageVolumeM3('8.2');
      setTdsPpm('4.0');
      setConductivityUsCm('8.0');
      setFreeChlorineMgL('0.0');
      setPressureBar('7.8');
    } else {
      setLocation(CLEAN_WATER_RO_LOCATIONS[4]);
      setMeterCode('MHKN-RO-GIZI-01');
      setRoPermeateM3('4.5');
      setRoRejectM3('1.7');
      setUsageVolumeM3('6.2');
      setTdsPpm('11.0');
      setConductivityUsCm('20.0');
      setFreeChlorineMgL('0.02');
      setPressureBar('6.5');
    }
  };

  const openCreateModal = () => {
    setDate(new Date().toISOString().slice(0, 10));
    setShiftLabel('Harian (24 Jam)');
    handleSystemTypeChange('Air Bersih PDAM / PAM Jaya');
    setMeterStandAwal('');
    setMeterStandAkhir('');
    setCleanWaterPh('7.2');
    setSystemCondition('Normal / Optimal');
    setPic(user.name);
    setStatus('Sesuai');
    setMaintenanceNote('');
    setAttachment(undefined);
    setFormError('');
    setCreateOpen(true);
  };

  const handleExport = () => {
    onOpenPrintReport(buildCleanWaterRoReport(cleanRoRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport: handleExport,
    openRecordById: (id: string) => {
      const found = cleanRoRecords.find((r) => r.id === id);
      if (found) setInspectRecord(found);
    },
  }));

  const handleMeterStandChange = (awalStr: string, akhirStr: string) => {
    setMeterStandAwal(awalStr);
    setMeterStandAkhir(akhirStr);
    const a = Number(awalStr);
    const b = Number(akhirStr);
    if (awalStr !== '' && akhirStr !== '' && Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      setUsageVolumeM3(String(Math.round((b - a) * 10) / 10));
    }
  };

  const handleRoFlowsChange = (permStr: string, rejStr: string) => {
    setRoPermeateM3(permStr);
    setRoRejectM3(rejStr);
    const p = Number(permStr);
    const r = Number(rejStr);
    if (permStr !== '' && rejStr !== '' && Number.isFinite(p) && Number.isFinite(r) && p >= 0 && r >= 0) {
      setUsageVolumeM3(String(Math.round((p + r) * 10) / 10));
    }
  };

  const liveRoRecoveryPct = useMemo(() => {
    const p = Number(roPermeateM3);
    const r = Number(roRejectM3);
    if (!Number.isFinite(p) || !Number.isFinite(r) || p + r <= 0) return null;
    return Math.round((p / (p + r)) * 100);
  }, [roPermeateM3, roRejectM3]);

  const liveWarnings = useMemo(() => {
    const w: string[] = [];
    const tds = Number(tdsPpm);
    const ph = Number(cleanWaterPh);
    const cl = Number(freeChlorineMgL);
    const maxTds = isRoHdSelected
      ? RO_HD_TDS_MAX_PPM
      : isRoSelected
        ? RO_GENERAL_TDS_MAX_PPM
        : CLEAN_WATER_TDS_MAX_PPM;
    if (tdsPpm !== '' && Number.isFinite(tds) && tds > maxTds) {
      w.push(`TDS (${tds} ppm) melampaui ambang ${maxTds} ppm untuk ${waterSystemType}.`);
    }
    if (!isRoSelected && cleanWaterPh !== '' && Number.isFinite(ph) && (ph < CLEAN_WATER_PH_MIN || ph > CLEAN_WATER_PH_MAX)) {
      w.push(`pH air bersih (${ph}) di luar standar ${CLEAN_WATER_PH_MIN}–${CLEAN_WATER_PH_MAX}.`);
    }
    if (isRoHdSelected && freeChlorineMgL !== '' && Number.isFinite(cl) && cl > 0.1) {
      w.push(`Sisa klorin RO Hemodialisa (${cl} mg/L) harus ≤ 0,1 mg/L.`);
    }
    if (systemCondition === 'Gangguan / Perbaikan') {
      w.push('Status sistem ditandai Gangguan / Perbaikan.');
    }
    return w;
  }, [
    tdsPpm,
    cleanWaterPh,
    freeChlorineMgL,
    isRoSelected,
    isRoHdSelected,
    waterSystemType,
    systemCondition,
  ]);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    readPhotoAttachment(file, setAttachment, setFormError);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const vol = Number(usageVolumeM3);
    const tds = Number(tdsPpm);
    if (!Number.isFinite(vol) || vol < 0) {
      setFormError('Volume pemakaian / air baku harus berupa angka valid (>= 0).');
      return;
    }
    if (tdsPpm !== '' && (!Number.isFinite(tds) || tds < 0)) {
      setFormError('Nilai TDS (ppm) tidak valid.');
      return;
    }

    const perm = isRoSelected ? Number(roPermeateM3) : undefined;
    const rej = isRoSelected ? Number(roRejectM3) : undefined;
    const recPct =
      perm !== undefined && rej !== undefined && perm + rej > 0
        ? Math.round((perm / (perm + rej)) * 100)
        : undefined;

    const effectiveStatus: RecordStatus =
      liveWarnings.length > 0 && status === 'Sesuai' ? 'Perlu Tindak Lanjut' : status;

    setSubmitting(true);
    try {
      await onCreateRecord({
        moduleId: 'ling_air_limbah',
        subCategory: CLEAN_WATER_RO_SUBCATEGORY,
        title: `Pemantauan ${waterSystemType} (${meterCode.trim() || 'MHKN-AIR'})`,
        reportTitle: `Log Operasional ${waterSystemType} — ${date}`,
        location,
        date,
        status: effectiveStatus,
        riskLevel: liveWarnings.length > 0 ? 'Tinggi' : 'Rendah',
        pic: pic.trim() || user.name,
        assigneeUnit: 'FMSGA',
        numericValue: vol,
        numericUnit: 'm³/hari',
        secondaryValue: Number.isFinite(tds) ? tds : undefined,
        secondaryLabel: 'TDS (ppm)',
        notes:
          maintenanceNote.trim() ||
          `${waterSystemType}: volume ${vol} m³, TDS ${tds} ppm, kondisi ${systemCondition}.`,
        attachment,
        waterData: {
          kind: 'clean_water_ro',
          shiftLabel,
          meterCode: meterCode.trim() || 'MHKN-AIR-01',
          waterSystemType,
          ...(!isRoSelected && meterStandAwal !== ''
            ? { meterStandAwal: Number(meterStandAwal) }
            : {}),
          ...(!isRoSelected && meterStandAkhir !== ''
            ? { meterStandAkhir: Number(meterStandAkhir) }
            : {}),
          usageVolumeM3: vol,
          ...(isRoSelected && perm !== undefined && Number.isFinite(perm)
            ? { roPermeateM3: perm }
            : {}),
          ...(isRoSelected && rej !== undefined && Number.isFinite(rej)
            ? { roRejectM3: rej }
            : {}),
          ...(recPct !== undefined ? { roRecoveryPct: recPct } : {}),
          ...(tdsPpm !== '' && Number.isFinite(tds) ? { tdsPpm: tds } : {}),
          ...(conductivityUsCm !== '' && Number.isFinite(Number(conductivityUsCm))
            ? { conductivityUsCm: Number(conductivityUsCm) }
            : {}),
          ...(cleanWaterPh !== '' && Number.isFinite(Number(cleanWaterPh))
            ? { cleanWaterPh: Number(cleanWaterPh) }
            : {}),
          ...(freeChlorineMgL !== '' && Number.isFinite(Number(freeChlorineMgL))
            ? { freeChlorineMgL: Number(freeChlorineMgL) }
            : {}),
          ...(pressureBar !== '' && Number.isFinite(Number(pressureBar))
            ? { pressureBar: Number(pressureBar) }
            : {}),
          systemCondition,
          maintenanceNote: maintenanceNote.trim() || undefined,
        },
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data air bersih / RO.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (newStatus: RecordStatus) => {
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(
        inspectRecord.id,
        newStatus,
        verifyNote.trim() || `Verifikasi operasional Air Bersih & RO (${newStatus})`
      );
      setVerifyNote('');
      setInspectRecord(null);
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

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cleanRoRecords.filter((rec) => {
      if (
        systemFilter !== 'ALL' &&
        (rec.waterData?.waterSystemType ?? '') !== systemFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        rec.code,
        rec.date,
        rec.location,
        rec.pic,
        rec.waterData?.waterSystemType ?? '',
        rec.waterData?.meterCode ?? '',
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [cleanRoRecords, searchQuery, systemFilter]);

  // Saringan Tahun+Bulan untuk tabel air bersih & RO (ekspor tetap
  // memakai cleanRoRecords seperti semula).
  const ym = useYearMonthFilter(filteredRecords, (rec) => rec.date || rec.createdAt);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subtleSurface = isDark
    ? 'bg-slate-800/60 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';
  const inputClass = `w-full h-9 px-3 rounded-lg border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
  }`;

  const activeInspect = inspectRecord
    ? cleanRoRecords.find((r) => r.id === inspectRecord.id) ?? inspectRecord
    : null;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Pemakaian Air Bersih</span>
            <Droplets className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums text-[#0054A6] dark:text-sky-400">
              {formatNum(summary.totalCleanWaterUsageM3)}
            </span>
            <span className="text-xs text-slate-500">m³</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Akumulasi PAM Jaya &amp; Deep Well/GWT
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Produksi Air Produk RO</span>
            <Sparkles className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums text-[#00A651]">
              {formatNum(summary.totalRoPermeateM3)}
            </span>
            <span className="text-xs text-slate-500">m³ permeate</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Reject RO tercatat: {formatNum(summary.totalRoRejectM3)} m³
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Rata-rata Recovery Rate RO</span>
            <Gauge className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.avgRoRecoveryPct}%
            </span>
            <span className="text-xs text-slate-500">efisiensi</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Target efisiensi membran RO &ge; 70%
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kepatuhan Kualitas Air</span>
            <CheckCircle2 className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tabular-nums">
              {summary.cleanWaterCompliantCount}/{summary.cleanWaterRoCount}
            </span>
            <span className="text-xs text-slate-500">log standar</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            TDS, konduktivitas, pH &amp; klorin
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari sistem, kode meter, lokasi, catatan..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <select
            value={systemFilter}
            onChange={(e) => setSystemFilter(e.target.value)}
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Sistem Air Bersih &amp; RO</option>
            {WATER_SYSTEM_TYPES.map((sys) => (
              <option key={sys} value={sys}>
                {sys}
              </option>
            ))}
          </select>
          <YearMonthFilter
            idPrefix="air-bersih-ro"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="data"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Air Bersih &amp; RO
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Air Bersih &amp; RO
          </button>
        </div>
      </div>

      {/* Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-slate-800/80 text-slate-300 border-b border-slate-700'
                    : 'bg-slate-50 text-slate-600 border-b border-slate-200'
                }
              >
                <th className="px-4 py-3 font-semibold">Kode &amp; Tanggal</th>
                <th className="px-4 py-3 font-semibold">Sistem &amp; Lokasi</th>
                <th className="px-4 py-3 font-semibold text-right">Volume / Produksi</th>
                <th className="px-4 py-3 font-semibold">Kualitas (TDS / pH / Cl₂)</th>
                <th className="px-4 py-3 font-semibold">Tekanan &amp; Kondisi Sistem</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={
                isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'
              }
            >
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Belum ada data Air Bersih &amp; RO.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const wd = rec.waterData;
                  const isRo = isRoSystemType(wd?.waterSystemType);
                  const evalResult = evaluateCleanWaterRoCompliance(rec);

                  return (
                    <tr
                      key={rec.id}
                      className={
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rec.date} · {wd?.shiftLabel || 'Harian'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">
                          {wd?.waterSystemType || 'Air Bersih'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rec.location} · {wd?.meterCode || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-extrabold text-[#0054A6] dark:text-sky-300">
                          {formatNum(wd?.usageVolumeM3 ?? rec.numericValue)} m³
                        </div>
                        {isRo && wd?.roPermeateM3 !== undefined ? (
                          <div className="text-[10px] text-[#00A651] mt-0.5 font-semibold">
                            Permeate {formatNum(wd.roPermeateM3)} · Reject{' '}
                            {formatNum(wd.roRejectM3)} ({wd.roRecoveryPct ?? '-'}%)
                          </div>
                        ) : wd?.meterStandAwal !== undefined &&
                          wd?.meterStandAkhir !== undefined ? (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {formatNum(wd.meterStandAwal, 0)} →{' '}
                            {formatNum(wd.meterStandAkhir, 0)}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <div className="font-semibold">
                          TDS: {formatNum(wd?.tdsPpm ?? rec.secondaryValue)} ppm
                          {wd?.conductivityUsCm !== undefined && (
                            <span className="text-slate-400 font-normal">
                              {' '}
                              · {formatNum(wd.conductivityUsCm)} µS/cm
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          pH: {formatNum(wd?.cleanWaterPh)} · Cl₂:{' '}
                          {formatNum(wd?.freeChlorineMgL, 2)} mg/L
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${conditionBadgeClass(
                            wd?.systemCondition,
                            isDark
                          )}`}
                        >
                          {wd?.systemCondition || 'Normal / Optimal'}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                          Tekanan: {wd?.pressureBar !== undefined ? `${formatNum(wd.pressureBar)} bar` : '-'} · PIC:{' '}
                          {rec.pic}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                              rec.status,
                              isDark
                            )}`}
                          >
                            {rec.status}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              evalResult.compliant
                                ? 'text-[#00A651]'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {evalResult.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectRecord(rec)}
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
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
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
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

      {/* Create Clean Water & RO Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-[#00A651]" />
                  Input Operasional Air Bersih &amp; RO (Reverse Osmosis)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Catat pemakaian air bersih (PAM Jaya / GWT) atau operasional instalasi Reverse Osmosis (Hemodialisa, CSSD, Gizi).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-5 text-xs"
            >
              {formError && (
                <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30 px-3.5 py-2.5 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              {liveWarnings.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 px-3.5 py-2.5 text-amber-800 dark:text-amber-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Peringatan Parameter Kualitas / Operasional:
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {liveWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* System & Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Periode / Shift</label>
                  <select
                    value={shiftLabel}
                    onChange={(e) =>
                      setShiftLabel(e.target.value as WaterMeasurementShift)
                    }
                    className={inputClass}
                  >
                    {WATER_SHIFTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Kategori Sistem Air / Instalasi RO *
                  </label>
                  <select
                    value={waterSystemType}
                    onChange={(e) =>
                      handleSystemTypeChange(e.target.value as WaterSystemType)
                    }
                    className={inputClass}
                  >
                    {WATER_SYSTEM_TYPES.map((sys) => (
                      <option key={sys} value={sys}>
                        {sys}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Lokasi / Titik Ukur</label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                  >
                    {CLEAN_WATER_RO_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Meter / Unit</label>
                  <input
                    type="text"
                    value={meterCode}
                    onChange={(e) => setMeterCode(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Petugas (PIC)</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Volume / Production Card */}
              <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#0054A6] dark:text-sky-400 uppercase tracking-wide text-[11px]">
                    1. Pencatatan Volume {isRoSelected ? 'Produksi Sistem RO' : 'Pemakaian Air Bersih'}
                  </div>
                  {isRoSelected && liveRoRecoveryPct !== null && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#00A651]/15 text-[#00A651] font-bold text-[11px]">
                      Recovery Rate RO: {liveRoRecoveryPct}%
                    </span>
                  )}
                </div>

                {!isRoSelected ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Meter Awal (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={meterStandAwal}
                        onChange={(e) =>
                          handleMeterStandChange(e.target.value, meterStandAkhir)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Stand Meter Akhir (m³)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={meterStandAkhir}
                        onChange={(e) =>
                          handleMeterStandChange(meterStandAwal, e.target.value)
                        }
                        placeholder="Opsional"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Total Pemakaian (m³) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        required
                        value={usageVolumeM3}
                        onChange={(e) => setUsageVolumeM3(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Air Produk / Permeate RO (m³) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        required
                        value={roPermeateM3}
                        onChange={(e) =>
                          handleRoFlowsChange(e.target.value, roRejectM3)
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Air Buangan / Reject RO (m³) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        required
                        value={roRejectM3}
                        onChange={(e) =>
                          handleRoFlowsChange(roPermeateM3, e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Total Air Baku / Feed RO (m³) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        required
                        value={usageVolumeM3}
                        onChange={(e) => setUsageVolumeM3(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Quality & Operational Parameters */}
              <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                <div className="font-bold text-[#00A651] uppercase tracking-wide text-[11px]">
                  2. Parameter Kualitas &amp; Operasional Sistem
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      TDS (ppm) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      value={tdsPpm}
                      onChange={(e) => setTdsPpm(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Konduktivitas (µS/cm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={conductivityUsCm}
                      onChange={(e) => setConductivityUsCm(e.target.value)}
                      placeholder={isRoSelected ? 'Contoh: 5.0' : 'Opsional'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">pH Air</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="14"
                      value={cleanWaterPh}
                      onChange={(e) => setCleanWaterPh(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Sisa Klorin (mg/L)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={freeChlorineMgL}
                      onChange={(e) => setFreeChlorineMgL(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Tekanan (bar)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={pressureBar}
                      onChange={(e) => setPressureBar(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Kondisi Operasional Sistem
                    </label>
                    <select
                      value={systemCondition}
                      onChange={(e) =>
                        setSystemCondition(
                          e.target.value as WaterEquipmentCondition
                        )
                      }
                      className={inputClass}
                    >
                      {WATER_EQUIPMENT_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as RecordStatus)}
                      className={inputClass}
                    >
                      <option value="Sesuai">Sesuai</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Catatan & Foto */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    Catatan Perawatan / Backwash / Regenerasi
                  </label>
                  <textarea
                    rows={2}
                    value={maintenanceNote}
                    onChange={(e) => setMaintenanceNote(e.target.value)}
                    placeholder="Catat jadwal backwash sand/carbon filter, penggantian cartridge, regenerasi softener, atau hasil cek klorin..."
                    className={`w-full p-2.5 rounded-lg border text-xs outline-none ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Foto Panel / Meter (Opsional)
                  </label>
                  <label
                    className={`flex items-center justify-center gap-2 h-16 px-3 rounded-lg border border-dashed cursor-pointer text-xs ${
                      isDark
                        ? 'border-slate-700 hover:border-sky-500 text-slate-300'
                        : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                    }`}
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {attachment ? attachment.fileName : 'Unggah Foto'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className={`h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Menyimpan...' : 'Simpan Data Air Bersih & RO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {activeInspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                    {activeInspect.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                      activeInspect.status,
                      isDark
                    )}`}
                  >
                    {activeInspect.status}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-0.5">{activeInspect.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Sistem &amp; Meter</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.waterData?.waterSystemType || '-'}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {activeInspect.waterData?.meterCode || '-'}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Volume / Feed</div>
                  <div className="font-extrabold text-[#0054A6] dark:text-sky-300 mt-0.5 tabular-nums">
                    {formatNum(
                      activeInspect.waterData?.usageVolumeM3 ??
                        activeInspect.numericValue
                    )}{' '}
                    m³
                  </div>
                  {activeInspect.waterData?.roPermeateM3 !== undefined && (
                    <div className="text-[10px] text-[#00A651] font-semibold">
                      Permeate {formatNum(activeInspect.waterData.roPermeateM3)} · Reject{' '}
                      {formatNum(activeInspect.waterData.roRejectM3)} (
                      {activeInspect.waterData.roRecoveryPct ?? '-'}%)
                    </div>
                  )}
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">TDS &amp; Konduktivitas</div>
                  <div className="font-bold mt-0.5 tabular-nums">
                    {formatNum(
                      activeInspect.waterData?.tdsPpm ?? activeInspect.secondaryValue
                    )}{' '}
                    ppm
                    {activeInspect.waterData?.conductivityUsCm !== undefined &&
                      ` · ${formatNum(activeInspect.waterData.conductivityUsCm)} µS/cm`}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">pH &amp; Sisa Klorin</div>
                  <div className="font-bold mt-0.5 tabular-nums">
                    pH {formatNum(activeInspect.waterData?.cleanWaterPh)} · Cl₂{' '}
                    {formatNum(activeInspect.waterData?.freeChlorineMgL, 2)} mg/L
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Tekanan &amp; Kondisi</div>
                  <div className="font-bold mt-0.5">
                    {formatNum(activeInspect.waterData?.pressureBar)} bar ·{' '}
                    {activeInspect.waterData?.systemCondition || 'Normal / Optimal'}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase text-slate-500">Tanggal &amp; PIC</div>
                  <div className="font-bold mt-0.5">
                    {activeInspect.date} · {activeInspect.pic}
                  </div>
                </div>
              </div>

              {(activeInspect.waterData?.maintenanceNote || activeInspect.notes) && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="font-bold uppercase text-[11px] text-slate-500 mb-1">
                    Catatan Operasional &amp; Perawatan
                  </div>
                  <p className="leading-relaxed">
                    {activeInspect.waterData?.maintenanceNote || activeInspect.notes}
                  </p>
                </div>
              )}

              {activeInspect.attachment?.dataUrl && (
                <div className={`rounded-xl border p-3.5 ${subtleSurface} space-y-2`}>
                  <div className="font-bold flex items-center gap-1.5 text-[11px] uppercase text-slate-500">
                    <Paperclip className="w-3.5 h-3.5" />
                    Dokumentasi ({activeInspect.attachment.fileName})
                  </div>
                  <img
                    src={activeInspect.attachment.dataUrl}
                    alt={activeInspect.attachment.fileName}
                    className="max-h-56 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                  />
                </div>
              )}

              {canVerify && (
                <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                  <div className="font-semibold">Verifikasi Operasional Air Bersih &amp; RO</div>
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
                      onClick={() => handleVerify('Sesuai')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verifikasi Sesuai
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
});
