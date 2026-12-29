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
  Biohazard,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  MapPin,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  Users,
  X,
  XCircle,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  HOSPITAL_HEALTH_UNITS,
  INFECTION_AREA_CONTROL_ITEMS,
  INFECTION_AREA_SUBCATEGORY,
  INFECTION_ROUTES,
  INFECTION_STAFF_SUBCATEGORY,
  STAFF_EXPOSURE_CHECKLIST_ITEMS,
  computeHealthChecklistScore,
  createHealthChecklist,
  isInfectionRiskAreaRecord,
  isStaffInfectionExposureRecord,
  resolveInfectionRoute,
  type InfectionTransmissionRoute,
} from '../data/occupationalHealthConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildInfectionRiskAreaReport,
  buildSingleHealthRecordReport,
  buildStaffInfectionExposureReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { normalizeLegacyUnitLabel } from '../utils/unitLabels';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export type InfectionSubTab = 'staff_exposure' | 'risk_mapping';

export interface StaffInfectionExposureHandle {
  openCreateModal: (mode?: InfectionSubTab) => void;
  openExportReport: () => void;
  focusSubTab: (tab: InfectionSubTab) => void;
}

interface StaffInfectionExposureSectionProps {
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

function riskColorClass(level?: RiskLevel): string {
  if (level === 'Kritis' || level === 'Tinggi') return 'text-rose-600 dark:text-rose-400';
  if (level === 'Sedang') return 'text-amber-600 dark:text-amber-300';
  return 'text-[#00A651] dark:text-emerald-400';
}

export const StaffInfectionExposureSection = forwardRef<
  StaffInfectionExposureHandle,
  StaffInfectionExposureSectionProps
>(function StaffInfectionExposureSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const [subTab, setSubTab] = useState<InfectionSubTab>('staff_exposure');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [routeFilter, setRouteFilter] = useState<'ALL' | InfectionTransmissionRoute>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create modal state
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<InfectionSubTab>('staff_exposure');
  const [title, setTitle] = useState('');
  const [staffGroup, setStaffGroup] = useState('');
  const [location, setLocation] = useState(HOSPITAL_HEALTH_UNITS[0]);
  const [route, setRoute] = useState<InfectionTransmissionRoute>('Airborne (TB / Aerosol)');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('Tinggi');
  const [staffCount, setStaffCount] = useState('12');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [nextEvalDate, setNextEvalDate] = useState('');
  const [pic, setPic] = useState(user.name);
  const [exposureSummary, setExposureSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createHealthChecklist(STAFF_EXPOSURE_CHECKLIST_ITEMS, true)
  );
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Detail & verify modal state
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

  const staffRecords = useMemo(
    () =>
      records
        .filter(isStaffInfectionExposureRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const areaRecords = useMemo(
    () =>
      records
        .filter(isInfectionRiskAreaRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const activeRecords = subTab === 'staff_exposure' ? staffRecords : areaRecords;

  const ym = useYearMonthFilter(activeRecords, (rec) => rec.date);

  const totalExposedStaff = useMemo(
    () => staffRecords.reduce((acc, r) => acc + (typeof r.numericValue === 'number' ? r.numericValue : 0), 0),
    [staffRecords]
  );

  const riskZoneCounts = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    for (const r of areaRecords) {
      if (r.riskLevel === 'Kritis' || r.riskLevel === 'Tinggi') counts.high += 1;
      else if (r.riskLevel === 'Sedang') counts.medium += 1;
      else counts.low += 1;
    }
    return counts;
  }, [areaRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ym.filtered.filter((rec) => {
      if (riskFilter !== 'ALL' && (rec.riskLevel || 'Tinggi') !== riskFilter) return false;
      if (routeFilter !== 'ALL' && resolveInfectionRoute(rec) !== routeFilter) return false;
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.flowDetail ?? '',
        rec.location,
        rec.documentRef ?? '',
        rec.rcaSummary ?? '',
        rec.notes ?? '',
        rec.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [ym.filtered, riskFilter, routeFilter, searchQuery]);

  const openCreateModal = (mode?: InfectionSubTab) => {
    const targetMode = mode ?? subTab;
    setFormMode(targetMode);
    setTitle('');
    setStaffGroup('');
    setLocation(HOSPITAL_HEALTH_UNITS[0]);
    setRoute('Airborne (TB / Aerosol)');
    setRiskLevel('Tinggi');
    setStaffCount('10');
    setDate(new Date().toISOString().slice(0, 10));
    setNextEvalDate('');
    setPic(user.name);
    setExposureSummary('');
    setNotes('');
    setChecklist(
      createHealthChecklist(
        targetMode === 'staff_exposure' ? STAFF_EXPOSURE_CHECKLIST_ITEMS : INFECTION_AREA_CONTROL_ITEMS,
        true
      )
    );
    setAttachment(undefined);
    setFormError('');
    setFormOpen(true);
  };

  const openExportReport = () => {
    if (subTab === 'staff_exposure') {
      onOpenPrintReport(buildStaffInfectionExposureReport(filteredRecords, user.name));
    } else {
      onOpenPrintReport(buildInfectionRiskAreaReport(filteredRecords, user.name));
    }
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
    focusSubTab: (tab) => setSubTab(tab),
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
      setFormError('Judul/nama area dan unit kerja wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const hasGap = formScore.findings.length > 0;
      const numericVal = Math.max(0, Number(staffCount) || 0);
      await onCreateRecord({
        moduleId: 'k3_kesehatan_kerja',
        subCategory:
          formMode === 'staff_exposure' ? INFECTION_STAFF_SUBCATEGORY : INFECTION_AREA_SUBCATEGORY,
        title: title.trim(),
        flowDetail:
          staffGroup.trim() ||
          (formMode === 'staff_exposure'
            ? `Kelompok Staf ${location.trim()}`
            : `Zona Risiko ${riskLevel} · ${route}`),
        reportTitle:
          formMode === 'staff_exposure'
            ? `Identifikasi Staf Terpapar Infeksi — ${location.trim()}`
            : `Mapping Area Berbasis Risiko Infeksi — ${title.trim()}`,
        location: location.trim(),
        date,
        dueDate: nextEvalDate || undefined,
        pic: pic.trim() || user.name,
        assigneeUnit: 'PPI',
        riskLevel,
        numericValue: numericVal,
        numericTarget: numericVal,
        numericUnit: 'Staf',
        status: hasGap ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: route,
        rcaSummary:
          exposureSummary.trim() ||
          `Potensi paparan jalur ${route} pada ${location.trim()}.`,
        checklist: checklist.map((c) => ({
          id: c.id,
          label: c.label,
          checked: c.checked,
          note: c.note?.trim() || undefined,
        })),
        notes:
          notes.trim() ||
          (hasGap
            ? `${formScore.findings.length} indikator pengendalian infeksi memerlukan tindak lanjut.`
            : 'Seluruh kontrol pencegahan paparan infeksi terpenuhi.'),
        attachment,
      });
      setSubTab(formMode);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data paparan infeksi.');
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

  const activeTemplates =
    formMode === 'staff_exposure' ? STAFF_EXPOSURE_CHECKLIST_ITEMS : INFECTION_AREA_CONTROL_ITEMS;

  return (
    <div className="space-y-4">
      {/* Sub-Section Banner + 2 Internal Views Switcher */}
      <div
        className={`rounded-xl border px-5 py-4 space-y-3.5 ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
            <Biohazard className="w-4 h-4 shrink-0" />
            <span>Identifikasi Staf Terpapar Infeksi &amp; Mapping Area Kerja Berbasis Risiko</span>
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
              <span>{subTab === 'staff_exposure' ? 'Export Data Staf' : 'Export Mapping Area'}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(subTab)}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>
                {subTab === 'staff_exposure' ? 'Input Staf Terpapar' : 'Tambah Mapping Area'}
              </span>
            </button>
          </div>
        </div>

        {/* Sub-tab Segmented Selector */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setSubTab('staff_exposure');
              setRiskFilter('ALL');
            }}
            className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
              subTab === 'staff_exposure'
                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                : isDark
                  ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                  : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold">
                <Users
                  className={`w-4 h-4 shrink-0 ${
                    subTab === 'staff_exposure' ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                  }`}
                />
                <span>1A. Pendataan Staf Terpapar Infeksi</span>
              </span>
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  subTab === 'staff_exposure' ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                }`}
              >
                {totalExposedStaff} Staf · {staffRecords.length} Unit
              </span>
            </div>
            <p
              className={`text-[11px] mt-1.5 leading-relaxed ${
                subTab === 'staff_exposure' ? 'text-sky-100/90' : subtleText
              }`}
            >
              Daftar kelompok karyawan/staf klinis &amp; penunjang berisiko paparan infeksi beserta status APD,
              imunisasi Hepatitis B, dan tindak lanjut pasca-paparan.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('risk_mapping');
              setRiskFilter('ALL');
            }}
            className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
              subTab === 'risk_mapping'
                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                : isDark
                  ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                  : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold">
                <MapPin
                  className={`w-4 h-4 shrink-0 ${
                    subTab === 'risk_mapping' ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                  }`}
                />
                <span>1B. Mapping Area Kerja Berbasis Risiko</span>
              </span>
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  subTab === 'risk_mapping' ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                }`}
              >
                {areaRecords.length} Zona Terpetakan
              </span>
            </div>
            <p
              className={`text-[11px] mt-1.5 leading-relaxed ${
                subTab === 'risk_mapping' ? 'text-sky-100/90' : subtleText
              }`}
            >
              Pemetaan tingkat risiko infeksi per area/unit kerja ({riskZoneCounts.high} Kritis/Tinggi ·{' '}
              {riskZoneCounts.medium} Sedang · {riskZoneCounts.low} Rendah) beserta kontrol ventilasi HEPA &amp; PPI.
            </p>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'Kritis', 'Tinggi', 'Sedang', 'Rendah'] as Array<'ALL' | RiskLevel>).map((lvl) => {
            const active = riskFilter === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setRiskFilter(lvl)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0054A6] text-white'
                    : isDark
                      ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                      : 'bg-[#F3F8FC] text-slate-600 hover:bg-[#E4F0FA] hover:text-[#0054A6]'
                }`}
              >
                {lvl === 'ALL' ? 'Semua Risiko' : `Risiko ${lvl}`}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <YearMonthFilter
            idPrefix="staff-infection-exposure"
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
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value as 'ALL' | InfectionTransmissionRoute)}
            aria-label="Filter jalur penularan infeksi"
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          >
            <option value="ALL">Semua Jalur Paparan</option>
            {INFECTION_ROUTES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                subTab === 'staff_exposure'
                  ? 'Cari unit, kelompok staf, jalur infeksi...'
                  : 'Cari area kerja, kontrol HEPA/PPI...'
              }
              className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[940px] text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                    : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                }`}
              >
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-3">
                  {subTab === 'staff_exposure' ? 'Kelompok Staf & Unit Kerja' : 'Area Kerja & Lokasi'}
                </th>
                <th className="py-3 px-3">Jalur Paparan Infeksi</th>
                <th className="py-3 px-3 text-center">Jml Staf</th>
                <th className="py-3 px-3">Tingkat Risiko</th>
                <th className="py-3 px-3">Kontrol PPI / HSE</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      {subTab === 'staff_exposure'
                        ? 'Belum ada data staf terpapar infeksi.'
                        : 'Belum ada data mapping area risiko.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const score = computeHealthChecklistScore(rec.checklist);
                  const routeLabel = resolveInfectionRoute(rec);
                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{rec.title}</div>
                        <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                          {rec.location}
                          {rec.flowDetail ? ` · ${normalizeLegacyUnitLabel(rec.flowDetail)}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-medium text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {routeLabel}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-semibold tabular-nums whitespace-nowrap">
                        {typeof rec.numericValue === 'number' ? `${rec.numericValue} Staf` : '-'}
                      </td>
                      <td className={`py-3 px-3 whitespace-nowrap font-semibold ${riskColorClass(rec.riskLevel)}`}>
                        {rec.riskLevel || 'Tinggi'}
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {score.total > 0 ? (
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
                          <span className={subtleText}>Terdata</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            rec.status === 'Sesuai' || rec.status === 'Selesai'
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
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleHealthRecordReport(
                                  subTab === 'staff_exposure'
                                    ? 'Identifikasi Staf Terpapar Infeksi'
                                    : 'Mapping Area Kerja Berbasis Risiko Infeksi',
                                  rec,
                                  user.name
                                )
                              )
                            }
                            aria-label={`Export ${rec.code}`}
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

      {/* CREATE MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={
            formMode === 'staff_exposure'
              ? 'Input Identifikasi Staf Terpapar Infeksi'
              : 'Tambah Mapping Area Kerja Berbasis Risiko'
          }
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Kesehatan Kerja · {formMode === 'staff_exposure' ? 'Pendataan Staf' : 'Mapping Area Risiko'}
                </p>
                <h3 className="font-display font-bold text-lg">
                  {formMode === 'staff_exposure'
                    ? 'Input Identifikasi Staf Terpapar Infeksi'
                    : 'Tambah Mapping Area Kerja Berbasis Risiko Infeksi'}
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
                  <label className="block text-xs font-semibold mb-1">
                    {formMode === 'staff_exposure' ? 'Judul Pendataan / Nama Staf *' : 'Nama Area Kerja *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      formMode === 'staff_exposure'
                        ? 'Contoh: Pendataan Perawat ICU Terpapar Risiko Airborne'
                        : 'Contoh: Ruang Isolasi Tekanan Negatif Lantai 5'
                    }
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit / Lokasi Rumah Sakit *</label>
                  <input
                    type="text"
                    list="oh-units-list"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <datalist id="oh-units-list">
                    {HOSPITAL_HEALTH_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Jalur Paparan Infeksi</label>
                  <select
                    value={route}
                    onChange={(e) => setRoute(e.target.value as InfectionTransmissionRoute)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    {INFECTION_ROUTES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tingkat Risiko</label>
                  <select
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    <option value="Kritis">Kritis (Sangat Tinggi)</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Jumlah Staf Terpapar</label>
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={staffCount}
                    onChange={(e) => setStaffCount(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {formMode === 'staff_exposure' ? 'Profesi / Kelompok Staf' : 'Klasifikasi Zona'}
                  </label>
                  <input
                    type="text"
                    value={staffGroup}
                    onChange={(e) => setStaffGroup(e.target.value)}
                    placeholder={
                      formMode === 'staff_exposure'
                        ? 'Contoh: Perawat & Analis Lab'
                        : 'Contoh: Zona Merah / Tekanan Negatif'
                    }
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tanggal Identifikasi *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">PIC / Petugas</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              {formMode === 'staff_exposure' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Jadwal Evaluasi / Booster Berikutnya (Opsional)
                  </label>
                  <input
                    type="date"
                    value={nextEvalDate}
                    onChange={(e) => setNextEvalDate(e.target.value)}
                    className={`w-full sm:w-64 h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Sumber &amp; Aktivitas Risiko Paparan Infeksi *
                </label>
                <textarea
                  rows={2}
                  required
                  value={exposureSummary}
                  onChange={(e) => setExposureSummary(e.target.value)}
                  placeholder="Contoh: Tindakan intubasi/suction aerosol, penanganan spesimen sputum TB, atau pengolahan limbah medis tajam..."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              {/* Checklist Controls */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    {formMode === 'staff_exposure'
                      ? 'Verifikasi Proteksi & Kesiapan Staf'
                      : 'Verifikasi Kontrol Pengendalian Area (PPI & HSE)'}
                  </label>
                  <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                    {formScore.passed}/{formScore.total} Sesuai
                  </span>
                </div>
                <div className="space-y-2">
                  {checklist.map((item, idx) => {
                    const tpl = activeTemplates[idx];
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
                              <span>Sesuai</span>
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
                            placeholder="Catatan temuan / rencana tindak lanjut PPI & HSE..."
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
                  Catatan Pengendalian &amp; Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Jadwal booster vaksinasi Hepatitis B, fit-test N95, atau jadwal pembersihan filter HEPA..."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              {/* Optional Attachment */}
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Lampiran Dokumen / Daftar Staf / Denah Risiko (Opsional, maks 4 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-9 px-3 rounded-lg border border-dashed border-[#0054A6]/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-950/30">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih File (PDF / Excel / Gambar)</span>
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
                  {submitting
                    ? 'Menyimpan...'
                    : formMode === 'staff_exposure'
                      ? 'Simpan Data Staf'
                      : 'Simpan Mapping Area'}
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
          aria-label={`Detail ${inspectRecord.code}`}
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {resolveInfectionRoute(inspectRecord)} · Risiko{' '}
                  {inspectRecord.riskLevel || 'Tinggi'}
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
                  <p className={subtleText}>Unit / Area</p>
                  <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                </div>
                <div>
                  <p className={subtleText}>Jumlah Staf</p>
                  <p className="font-mono font-semibold mt-0.5 tabular-nums">
                    {typeof inspectRecord.numericValue === 'number'
                      ? `${inspectRecord.numericValue} Staf`
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className={subtleText}>Tanggal Pendataan</p>
                  <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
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
                  <p className={`text-[11px] font-semibold ${subtleText}`}>
                    Identifikasi Sumber &amp; Aktivitas Paparan Infeksi
                  </p>
                  <p className="mt-0.5 leading-relaxed">{inspectRecord.rcaSummary}</p>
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
                        {item.checked ? 'Sesuai' : 'Perlu Tindak Lanjut'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {inspectRecord.notes && (
                <div>
                  <p className={`text-[11px] font-semibold ${subtleText}`}>Catatan &amp; Tindak Lanjut</p>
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
                    placeholder="Catatan verifikasi PPI / Kesehatan Kerja..."
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          buildSingleHealthRecordReport(
                            isStaffInfectionExposureRecord(inspectRecord)
                              ? 'Identifikasi Staf Terpapar Infeksi'
                              : 'Mapping Area Kerja Berbasis Risiko Infeksi',
                            inspectRecord,
                            user.name
                          )
                        )
                      }
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export Lembar</span>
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
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verifikasi Sesuai</span>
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
