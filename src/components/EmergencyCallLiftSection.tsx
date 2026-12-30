import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';
import {
  AlertTriangle,
  ClipboardCheck,
  Eye,
  FileDown,
  Lock,
  Pencil,
  Plus,
  QrCode,
  Search,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import { ChecklistVerificationPanel } from './ChecklistVerificationPanel';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import { EmergencyCallLiftBarcodeLabelModal } from './EmergencyCallLiftBarcodeLabelModal';
import { MonthlyCorrectionPanel } from './MonthlyCorrectionPanel';
import { YearMonthFilter } from './YearMonthFilter';
import {
  EMERGENCY_CALL_LIFT_FREQUENCY_NOTE,
  EMERGENCY_CALL_LIFT_GROUPS,
  EMERGENCY_CALL_LIFT_SUBCATEGORY,
  EMERGENCY_CALL_LIFT_UNITS,
  computeEmergencyCallLiftCompliance,
  createEmptyEmergencyCallLiftPayload,
  getEmergencyCallLiftUnit,
  isEmergencyCallLiftRecord,
  type EmergencyCallLiftUnit,
} from '../data/emergencyCallLiftConfig';
import type {
  EmergencyCallLiftPayload,
  HseRecord,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildEmergencyCallLiftRekapReport,
  buildSingleEmergencyCallLiftReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  MONTHLY_NOT_FILLED_LABEL,
  getJakartaDateParts,
  getMonthlyLockMessage,
  getMonthlyPeriodLockState,
} from '../utils/monthlyChecklistLock';
import {
  getMonthlyCorrections,
  readMonthlyCorrectionsMap,
  recordMonthlyCorrection,
} from '../utils/monthlyCorrections';
import type { ThemeMode } from '../utils/theme';

export interface EmergencyCallLiftSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface EmergencyCallLiftSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  /** Unit dari pindaian barcode/QR: form ceklis unit itu langsung dibuka. */
  initialUnitId?: string | null;
  onClearInitialUnit?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_emergency_call_lift_draft_v1';
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function periodeOf(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

/**
 * Ceklis Pemeriksaan Emergency Call Lift bulanan seperti APAR:
 * tiap unit lift berlabel barcode/QR, pengisian hanya tanggal 1,
 * sesudahnya terkunci "Tidak diisi", koreksi Admin HSE beralasan
 * tertulis, penandatanganan ceklis Unit Head → Kadept.
 * Bentuk ceklis mengikuti unggahan pengguna (11 item, Sesuai/Tidak).
 */
export const EmergencyCallLiftSection = forwardRef<
  EmergencyCallLiftSectionHandle,
  EmergencyCallLiftSectionProps
>(function EmergencyCallLiftSection(
  {
    user,
    theme,
    records,
    initialUnitId,
    onClearInitialUnit,
    onCreateRecord,
    onUpdateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const today = getJakartaDateParts();
  const [year, setYear] = useState(today.year);
  const [monthIndex, setMonthIndex] = useState(today.monthIndex);
  const periode = periodeOf(year, monthIndex);
  const lock = getMonthlyPeriodLockState(year, monthIndex);

  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [form, setForm] = useState<EmergencyCallLiftPayload>(() =>
    createEmptyEmergencyCallLiftPayload(EMERGENCY_CALL_LIFT_UNITS[0].id, periode, user.name)
  );
  const [formError, setFormError] = useState('');
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));
  const [submitting, setSubmitting] = useState(false);
  const [labelUnit, setLabelUnit] = useState<EmergencyCallLiftUnit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<EmergencyCallLiftPayload> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [correctionReason, setCorrectionReason] = useState<string | null>(null);
  const [correctionsVersion, setCorrectionsVersion] = useState(0);
  const handledInitialUnitRef = useRef<string | null>(null);

  const eclRecords = useMemo(
    () =>
      records
        .filter(isEmergencyCallLiftRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );
  const periodRecords = useMemo(
    () => eclRecords.filter((r) => r.emergencyCallLiftData?.periode === periode),
    [eclRecords, periode]
  );
  const filledUnitIds = useMemo(
    () => new Set(periodRecords.map((r) => r.emergencyCallLiftData?.unitId)),
    [periodRecords]
  );
  const periodFilled = filledUnitIds.size > 0;
  const correctionActive = Boolean(correctionReason);
  const canFill = !lock.locked || correctionActive;

  const correctionEntries = useMemo(
    () =>
      getMonthlyCorrections(
        readMonthlyCorrectionsMap(),
        'emergency-call-lift',
        year,
        monthIndex
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [year, monthIndex, correctionsVersion]
  );

  const fingerprint = JSON.stringify(form);
  const { savedAt: draftSavedAt, warning: draftWarning, resetTouched } =
    useFormDraftAutosave<EmergencyCallLiftPayload>({
      key: DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => form,
      slim: (data) => ({ ...data, documentationPhotos: [] }),
      onSaved: (savedAt, photosDropped) =>
        setSavedDraft({ savedAt, photosDropped, data: form }),
    });

  const openFormForUnit = (unit: EmergencyCallLiftUnit) => {
    const existing = periodRecords.find((r) => r.emergencyCallLiftData?.unitId === unit.id);
    if (existing?.emergencyCallLiftData) {
      setEditing(existing);
      setPengisi(initialPengisiSigner(user, existing.pengisi));
      setForm({
        ...existing.emergencyCallLiftData,
        items: existing.emergencyCallLiftData.items.map((i) => ({ ...i })),
      });
      setDraftBannerVisible(false);
    } else {
      const next = createEmptyEmergencyCallLiftPayload(unit.id, periode, user.name);
      setEditing(null);
      setPengisi(initialPengisiSigner(user));
      setForm(next);
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetTouched();
      const draft = readFormDraft<EmergencyCallLiftPayload>(DRAFT_KEY);
      if (draft && JSON.stringify(draft.data) !== fp) {
        setSavedDraft(draft);
        setDraftBannerVisible(true);
      } else {
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
    }
    setFormError('');
    setFormOpen(true);
  };

  // Pindaian barcode/QR label unit membuka form ceklis unit itu.
  useEffect(() => {
    if (!initialUnitId || handledInitialUnitRef.current === initialUnitId) return;
    handledInitialUnitRef.current = initialUnitId;
    const unit = EMERGENCY_CALL_LIFT_UNITS.find((u) => u.id === initialUnitId);
    if (unit) openFormForUnit(unit);
    onClearInitialUnit?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUnitId]);

  const handleCloseForm = () => {
    if (!editing && fingerprint !== initialFingerprint) writeFormDraft(DRAFT_KEY, form);
    setFormOpen(false);
    setEditing(null);
  };

  const setItem = (id: string, patch: Partial<EmergencyCallLiftPayload['items'][number]>) =>
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));

  const openExportReport = () =>
    onOpenPrintReport(buildEmergencyCallLiftRekapReport(periodRecords, periode, user.name));

  useImperativeHandle(ref, () => ({
    openCreateModal: () => openFormForUnit(EMERGENCY_CALL_LIFT_UNITS[0]),
    openExportReport,
  }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canFill) {
      setFormError(getMonthlyLockMessage(lock, periodFilled));
      return;
    }
    const pengisiError = validatePengisiSigner(pengisi, user);
    if (pengisiError) { setFormError(pengisiError); return; }
    const unit = getEmergencyCallLiftUnit(form.unitId);
    const compliance = computeEmergencyCallLiftCompliance(form);
    const hasTidak = form.items.some((i) => i.penilaian === 'Tidak');
    const payloadData: EmergencyCallLiftPayload = {
      ...form,
      kodeUnit: unit.barcodeValue,
      periode,
      correctionReason: correctionActive ? correctionReason ?? undefined : form.correctionReason,
    };
    const payload: Record<string, unknown> = {
      moduleId: 'k3_proteksi_kebakaran',
      subCategory: EMERGENCY_CALL_LIFT_SUBCATEGORY,
      flowDetail: `HSE → Proteksi Kebakaran → Emergency Call Lift → ${unit.nama}`,
      title: `Ceklist Emergency Call Lift — ${unit.nama} (${MONTH_NAMES[monthIndex]} ${year})`,
      reportTitle: `Ceklist Pemeriksaan Emergency Call Lift — ${unit.nama}`,
      location: form.gedungLokasi || unit.lokasi,
      date: form.tanggalWaktu || `${periode}-01`,
      pic: form.petugasPemeriksa || user.name,
      riskLevel: hasTidak ? 'Sedang' : 'Rendah',
      status: hasTidak ? 'Perlu Tindak Lanjut' : 'Menunggu Verifikasi',
      documentRef: unit.barcodeValue,
      numericValue: compliance.pct,
      numericTarget: 100,
      numericUnit: '%',
      checklist: form.items.map((i) => ({
        id: i.id,
        label: i.label,
        checked: i.penilaian === 'Sesuai',
        note: i.keterangan || undefined,
      })),
      notes: `Periode ${periode} · ${compliance.sesuai}/${compliance.total} Sesuai (${compliance.pct}%)${
        correctionActive ? ` · Terisi via Koreksi Admin: ${correctionReason}` : ''
      }`,
      pengisi: normalizePengisiSigner(pengisi, user),
      emergencyCallLiftData: payloadData,
    };
    setSubmitting(true);
    setFormError('');
    try {
      if (correctionActive && correctionReason) {
        await recordMonthlyCorrection('emergency-call-lift', year, monthIndex, correctionReason);
        setCorrectionsVersion((v) => v + 1);
      }
      if (editing) {
        await onUpdateRecord(editing.id, payload);
      } else {
        await onCreateRecord(payload);
        clearFormDraft(DRAFT_KEY);
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan ceklis.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteRecord(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eclRecords.filter((r) => {
      if (!q) return true;
      return [r.code, r.title, r.location, r.pic, r.documentRef ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [eclRecords, searchQuery]);

  const cardSurface = isDark
    ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
    : 'bg-white border-[#DCE7F3] text-slate-900';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';
  const inputCls = `w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`;
  const labelCls = 'block text-xs font-semibold mb-1';

  return (
    <div className="space-y-4">
      <div
        className={`rounded-xl border px-5 py-4 space-y-3.5 ${
          isDark ? 'bg-[#0F2440] border-sky-800/70 text-slate-100' : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
            <Siren className="w-4 h-4 shrink-0" />
            <span>
              Ceklist Pemeriksaan Emergency Call Lift · Bulanan seperti APAR · Pindai barcode/QR
              label unit untuk membuka ceklisnya
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <YearMonthFilter
              idPrefix="emergency-call-lift"
              year={String(year)}
              month={String(monthIndex + 1).padStart(2, '0')}
              onYearChange={(y) => { if (y !== 'SEMUA') { setYear(Number(y)); setCorrectionReason(null); } }}
              onMonthChange={(m) => { if (m !== 'SEMUA') { setMonthIndex(Number(m) - 1); setCorrectionReason(null); } }}
              years={[today.year - 1, today.year, today.year + 1]}
              totalCount={eclRecords.length}
              shownCount={periodRecords.length}
              countNoun="ceklis"
            />
            <button
              type="button"
              onClick={openExportReport}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isDark ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800' : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Rekap Periode</span>
            </button>
          </div>
        </div>

        <p className="text-xs">
          Periode <b>{MONTH_NAMES[monthIndex]} {year}</b> — terisi {filledUnitIds.size} dari{' '}
          {EMERGENCY_CALL_LIFT_UNITS.length} unit.
          {lock.locked && !correctionActive && (
            <span className="inline-flex items-center gap-1 ml-2 font-semibold text-amber-700 dark:text-amber-300">
              <Lock className="w-3.5 h-3.5" />
              {getMonthlyLockMessage(lock, periodFilled)}
            </span>
          )}
        </p>

        <MonthlyCorrectionPanel
          formId="emergency-call-lift"
          year={year}
          monthIndex={monthIndex}
          lock={lock}
          filled={periodFilled}
          entries={correctionEntries}
          correctionActive={correctionActive}
          activeReason={correctionReason ?? undefined}
          onStartCorrection={(reason) => setCorrectionReason(reason)}
          onCancelCorrection={() => setCorrectionReason(null)}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {EMERGENCY_CALL_LIFT_UNITS.map((unit) => {
            const filled = filledUnitIds.has(unit.id);
            const rec = periodRecords.find((r) => r.emergencyCallLiftData?.unitId === unit.id);
            const compliance = rec?.emergencyCallLiftData
              ? computeEmergencyCallLiftCompliance(rec.emergencyCallLiftData)
              : null;
            return (
              <div
                key={unit.id}
                className="rounded-2xl border overflow-hidden bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-sky-950/50 dark:via-blue-950/40 dark:to-cyan-950/50 border-sky-200/80 dark:border-sky-800/60"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-sky-400 via-[#005EB8] to-cyan-500" />
                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-[#005EB8] text-white shadow-sm flex items-center justify-center shrink-0">
                        <Siren className="w-4 h-4" />
                      </span>
                      <span>{unit.nama}</span>
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        filled
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {filled ? `Terisi${compliance ? ` · ${compliance.pct}% Sesuai` : ''}` : MONTHLY_NOT_FILLED_LABEL}
                    </span>
                  </div>
                  <p className={`text-[11px] font-semibold ml-10 ${subtleText}`}>
                    {unit.lokasi} · <span className="font-mono">{unit.barcodeValue}</span>
                  </p>
                  <div className="flex flex-wrap gap-2 ml-10">
                    <button
                      type="button"
                      onClick={() => openFormForUnit(unit)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {filled ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{filled ? 'Lihat / Edit Ceklis' : 'Isi Ceklis'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelUnit(unit)}
                      className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        isDark ? 'border-sky-700 bg-slate-900 text-sky-200' : 'border-[#B8D4EE] bg-white text-[#0054A6]'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Label Barcode/QR</span>
                    </button>
                    {rec && (
                      <button
                        type="button"
                        onClick={() => onOpenPrintReport(buildSingleEmergencyCallLiftReport(rec, user.name))}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isDark ? 'border-slate-700 bg-slate-900 text-emerald-300' : 'border-[#CBDCEB] bg-white text-[#00A651]'
                        }`}
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Export</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ChecklistVerificationPanel
        formId="emergency-call-lift"
        year={year}
        monthIndex={monthIndex}
        user={user}
      />

      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div className="p-3.5 flex flex-wrap items-center gap-2">
          <h3 className="font-display font-bold text-sm">Riwayat Ceklis Emergency Call Lift</h3>
          <div className="relative flex-1 sm:w-64 sm:ml-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, unit lift, petugas..."
              className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px] text-xs">
            <thead>
              <tr className={`border-b text-[11px] font-semibold uppercase tracking-wide ${isDark ? 'bg-slate-900/70 border-slate-800 text-slate-300' : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'}`}>
                <th className="py-3 px-4">Nomor Dokumen</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Unit Lift</th>
                <th className="py-3 px-3">Hasil</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className={`py-10 px-4 text-center text-sm font-medium ${subtleText}`}>
                    Belum ada ceklis Emergency Call Lift tercatat.
                  </td>
                </tr>
              ) : (
                filteredList.map((rec) => {
                  const data = rec.emergencyCallLiftData;
                  const compliance = data ? computeEmergencyCallLiftCompliance(data) : null;
                  return (
                    <tr key={rec.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}>
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">{rec.code}</td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">{data?.periode ?? rec.date.slice(0, 7)}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{data ? getEmergencyCallLiftUnit(data.unitId).nama : rec.title}</div>
                        <div className={`text-[11px] ${subtleText}`}>{rec.documentRef ?? ''} · {rec.pic}</div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        {compliance ? `${compliance.sesuai}/${compliance.total} (${compliance.pct}%)` : 'Data lama'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">{rec.status}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {data && (
                            <button
                              type="button"
                              onClick={() => onOpenPrintReport(buildSingleEmergencyCallLiftReport(rec, user.name))}
                              aria-label={`Export ${rec.code}`}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isDark ? 'border-slate-700 text-emerald-300 hover:bg-slate-800' : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'}`}
                            >
                              <Eye className="w-3.5 h-3.5" /><span>Export</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rec)}
                            aria-label={`Hapus ${rec.code}`}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isDark ? 'border-red-800 text-red-300 hover:bg-red-950/40' : 'border-red-200 text-red-600 hover:bg-red-50'}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" /><span>Hapus</span>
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

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Ceklist Emergency Call Lift">
          <div className={`rounded-2xl border w-full max-w-3xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'}`}>
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Formulir Inspeksi Keselamatan Fasilitas Rumah Sakit · Periode {MONTH_NAMES[monthIndex]} {year}
                  {editing ? ` · Nomor Dokumen ${editing.code}` : ' · Nomor dokumen otomatis'}
                </p>
                <h3 className="font-display font-bold text-lg">
                  Ceklist Pemeriksaan Emergency Call Lift — {getEmergencyCallLiftUnit(form.unitId).nama}
                </h3>
              </div>
              <button type="button" onClick={handleCloseForm} aria-label="Tutup modal" className="p-2 rounded-lg text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /><span>{formError}</span>
                </div>
              )}
              {!canFill && (
                <div className="text-xs font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{getMonthlyLockMessage(lock, periodFilled)} Gunakan Koreksi Admin HSE beralasan tertulis untuk membuka periode ini.</span>
                </div>
              )}
              {draftBannerVisible && savedDraft && !editing && (
                <DraftResumeBanner
                  title="Draf Ceklis Emergency Call Lift Belum Selesai"
                  savedAt={savedDraft.savedAt}
                  photosDropped={savedDraft.photosDropped}
                  detail={getEmergencyCallLiftUnit(savedDraft.data.unitId).nama}
                  onResume={() => { setForm(savedDraft.data); setDraftBannerVisible(false); }}
                  onDiscard={() => setDraftDiscardOpen(true)}
                />
              )}
              <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tanggal / Waktu</label>
                  <input type="date" value={form.tanggalWaktu} disabled={!canFill}
                    onChange={(e) => setForm((p) => ({ ...p, tanggalWaktu: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Kode / No. Unit Lift</label>
                  <select
                    value={form.unitId}
                    disabled={!canFill || Boolean(editing)}
                    onChange={(e) => {
                      const unit = getEmergencyCallLiftUnit(e.target.value);
                      setForm((p) => ({ ...p, unitId: unit.id, kodeUnit: unit.barcodeValue, gedungLokasi: unit.lokasi, jenisLift: unit.jenisLift }));
                    }}
                    className={inputCls}
                  >
                    {EMERGENCY_CALL_LIFT_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.barcodeValue} — {u.nama}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Gedung / Lokasi</label>
                  <input type="text" value={form.gedungLokasi} disabled={!canFill}
                    onChange={(e) => setForm((p) => ({ ...p, gedungLokasi: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Petugas Pemeriksa</label>
                  <input type="text" value={form.petugasPemeriksa} disabled={!canFill}
                    onChange={(e) => setForm((p) => ({ ...p, petugasPemeriksa: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Jenis Lift (Pasien / Umum / Servis)</label>
                  <select value={form.jenisLift} disabled={!canFill}
                    onChange={(e) => setForm((p) => ({ ...p, jenisLift: e.target.value }))} className={inputCls}>
                    <option value="Pasien">Pasien</option>
                    <option value="Umum">Umum</option>
                    <option value="Servis">Servis</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Petugas FCC Penerima</label>
                  <input type="text" value={form.petugasFcc} disabled={!canFill}
                    onChange={(e) => setForm((p) => ({ ...p, petugasFcc: e.target.value }))} className={inputCls} />
                </div>
              </div>

              {EMERGENCY_CALL_LIFT_GROUPS.map((g) => (
                <div key={g.title} className="space-y-2">
                  <h4 className="text-xs font-bold">{g.title}</h4>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left border-collapse min-w-[640px] text-xs">
                      <thead>
                        <tr className="bg-[#0b3a5c] text-white">
                          <th className="py-2 px-2 w-10 text-center">No</th>
                          <th className="py-2 px-2">Item Pemeriksaan &amp; Kriteria</th>
                          <th className="py-2 px-2 w-24 text-center">Sesuai / Tidak</th>
                          <th className="py-2 px-2 w-56">Keterangan / Tindak Lanjut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.items.map((item) => {
                          const ans = form.items.find((i) => i.id === item.id);
                          const no = form.items.findIndex((i) => i.id === item.id) + 1;
                          return (
                            <tr key={item.id} className="border-t border-slate-200 dark:border-slate-800 align-top">
                              <td className="py-2 px-2 text-center font-mono">{no}</td>
                              <td className="py-2 px-2">
                                <div className="font-semibold">{item.label}</div>
                                {item.kriteria && <div className={`text-[11px] ${subtleText}`}>{item.kriteria}</div>}
                              </td>
                              <td className="py-1.5 px-1.5">
                                <select
                                  value={ans?.penilaian ?? ''}
                                  disabled={!canFill}
                                  onChange={(e) => setItem(item.id, { penilaian: e.target.value as 'Sesuai' | 'Tidak' | '' })}
                                  aria-label={`${item.label} — penilaian`}
                                  className={inputCls}
                                >
                                  <option value="">—</option>
                                  <option value="Sesuai">Sesuai</option>
                                  <option value="Tidak">Tidak</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-1.5">
                                <input
                                  type="text"
                                  value={ans?.keterangan ?? ''}
                                  disabled={!canFill}
                                  onChange={(e) => setItem(item.id, { keterangan: e.target.value })}
                                  aria-label={`${item.label} — keterangan`}
                                  className={inputCls}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              <div>
                <label className={labelCls}>Catatan Temuan &amp; Tindak Lanjut (No. Tiket / Work Order)</label>
                <textarea rows={3} value={form.catatanTemuan} disabled={!canFill}
                  onChange={(e) => setForm((p) => ({ ...p, catatanTemuan: e.target.value }))}
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`} />
              </div>
              <ChecklistDocumentationPhotos
                photos={form.documentationPhotos ?? []}
                disabled={!canFill}
                onChange={(documentationPhotos) =>
                  setForm((p) => ({ ...p, documentationPhotos }))
                }
              />
              <p className={`text-[11px] leading-relaxed ${subtleText}`}>{EMERGENCY_CALL_LIFT_FREQUENCY_NOTE}</p>
              <p className={`text-[11px] ${subtleText}`}>
                Penandatangan formulir: Diperiksa Oleh (Teknisi / HSE), Dikonfirmasi Oleh (Petugas
                FCC), Mengetahui (Kepala Bagian / HSE). Sesudah ceklis periode selesai,
                penandatanganan berlanjut Unit Head → Kadept pada panel di bawah daftar unit.
              </p>

              <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button type="button" onClick={handleCloseForm} className={`min-h-[40px] px-4 rounded-lg border text-xs font-semibold cursor-pointer ${isDark ? 'border-slate-700 text-slate-200' : 'border-[#CBDCEB] text-slate-700'}`}>
                  Tutup
                </button>
                <button type="submit" disabled={submitting || !canFill} className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{submitting ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan Ceklis'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <EmergencyCallLiftBarcodeLabelModal
        unit={labelUnit}
        onClose={() => setLabelUnit(null)}
        onOpenInspectionCard={(unit) => { setLabelUnit(null); openFormForUnit(unit); }}
      />
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.title : ''}
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf Ceklis Emergency Call Lift"
        deleting={false}
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={() => {
          clearFormDraft(DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
          setDraftDiscardOpen(false);
        }}
      />
      {/* onVerifyRecord dipakai antrean verifikator generik; tahap ceklis lewat panel di atas. */}
      <span className="hidden">{typeof onVerifyRecord}</span>
    </div>
  );
});
