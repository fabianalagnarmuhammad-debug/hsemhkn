import { ChecklistVerificationPanel } from './ChecklistVerificationPanel';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { DataVerificationControl } from './DataVerificationControl';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardCheck,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Save,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AparMonthKey,
  ChecklistDocumentationPhoto,
  KotakP3kCheckMark,
  KotakP3kUnit,
  SessionUser,
} from '../types/hse';
import {
  buildKotakP3kInspectionCardReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  KOTAK_P3K_DOC_SUBTITLE,
  KOTAK_P3K_DOC_TITLE,
  KOTAK_P3K_MONTHS,
  KOTAK_P3K_TATA_CARA,
  KOTAK_P3K_TYPE_A_ITEMS,
  computeKotakP3kInspectionSummary,
  getKotakP3kBarcodeValue,
  getKotakP3kLatestMonth,
} from '../utils/kotakP3kBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';
import {
  BatchBarcodeExportModal,
  type BatchBarcodeCardItem,
} from './BatchBarcodeExportModal';
import { DigitalSignatureField, SignatureImageOrText } from './DigitalSignaturePad';
import {
  ChecklistWizardFooter,
  ChecklistWizardStepHeader,
  type ChecklistWizardStep,
} from './ChecklistWizardNav';
import {
  getDynamicChecklistYears,
  replaceIsoDateYear,
} from '../utils/checklistPeriod';
import {
  MONTHLY_NOT_FILLED_LABEL,
  aparMonthKeyToIndex,
  getMonthlyLockMessage,
  getMonthlyPeriodLockState,
  isMonthlyEntryFilled,
} from '../utils/monthlyChecklistLock';
import {
  getMonthlyCorrections,
  monthlyCorrectionKey,
  readMonthlyCorrectionsMap,
  recordMonthlyCorrection,
} from '../utils/monthlyCorrections';
import { MonthlyCorrectionPanel } from './MonthlyCorrectionPanel';
import { signerLabel, signerTitleOrDefault } from '../utils/signerTitles';
import { YearMonthFilter } from './YearMonthFilter';
import { extractMonth } from '../utils/yearMonthFilter';
import { buildYearOptions, countByYear } from '../utils/yearOptions';

export interface KotakP3kInspectionSavePayload {
  month: AparMonthKey;
  year: number;
  tanggalDiperiksa: string;
  itemChecks: Record<string, KotakP3kCheckMark>;
  itemNotes?: Record<string, string>;
  kotakTertutup: 'Ya' | 'Tidak' | '';
  pemeriksaName: string;
  pemeriksaTitle?: string;
  signatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
}

interface KotakP3kSectionProps {
  user: SessionUser;
  units: KotakP3kUnit[];
  initialInspectUnitId?: string | null;
  onClearInitialInspect?: () => void;
  scanPriorityMode?: boolean;
  onExitScanPriority?: () => void;
  onCreateUnit: (payload: Partial<KotakP3kUnit>) => Promise<void>;
  onUpdateUnit: (id: string, payload: Partial<KotakP3kUnit>) => Promise<void>;
  onSaveInspection: (id: string, payload: KotakP3kInspectionSavePayload) => Promise<void>;
  onDeleteUnit: (id: string) => Promise<void>;
  onOpenScanner?: () => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

function getCurrentMonthKey(): AparMonthKey {
  return KOTAK_P3K_MONTHS[new Date().getMonth()] || 'Nov';
}

/** Saringan bulan unit: unit mempunyai inspeksi terisi pada bulan itu. */
function kotakP3kHasFilledInspectionInMonth(unit: KotakP3kUnit, monthFilter: string): boolean {
  if (monthFilter === 'SEMUA') return true;
  return Object.entries(unit.inspections ?? {}).some(([monthKey, entry]) => {
    const month = extractMonth(monthKey) ?? extractMonth(entry?.tanggalDiperiksa);
    return month === monthFilter && isMonthlyEntryFilled(entry);
  });
}

const P3K_MARK_CYCLE: KotakP3kCheckMark[] = ['V', 'X', ''];

function p3kMarkClass(mark?: KotakP3kCheckMark): string {
  if (mark === 'V') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700';
  }
  if (mark === 'X') {
    return 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-700';
  }
  return 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-700';
}

export function KotakP3kBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: {
  unit: KotakP3kUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: KotakP3kUnit) => void;
}) {
  if (!unit) return null;

  const barcodeValue = getKotakP3kBarcodeValue(unit);
  const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="kotak_p3k"
      equipmentCategoryTitle="KOTAK P3K"
      headerBadge={`Type ${unit.tipeKotak} · 19 Item`}
      unitCode={unit.nomor}
      unitPrimaryLocation={unit.lokasi}
      unitSubLocation={unit.lantai}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Area / Lantai', value: unit.lantai },
        { label: 'Unit / Ruangan', value: unit.unitRuangan },
        { label: 'Tipe Standar', value: `Kotak P3K ${unit.tipeKotak} (19 Item)` },
        { label: 'PIC / PJ', value: `${unit.pic || 'Dedi Handoko'}` },
      ]}
      hangingInstructionTarget="Kotak P3K Type A"
      inspectionCardTitle={`Ceklis Kotak P3K ${unit.nomor}`}
      openInspectionLabel="Buka Ceklis P3K"
      downloadFileSlug={`kotak-p3k-${slug}`}
      icon={<BriefcaseMedical className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined}
    />
  );
}

// ===== Draf otomatis ceklis Kotak P3K (localStorage) =====
// Isian kartu pemeriksaan (jawaban per item, catatan item, nama/jabatan dan
// tanda tangan pemeriksa) tersimpan otomatis per unit + tahun + bulan agar
// pengisian di lapangan dapat dilanjutkan persis seperti terakhir bila
// pengguna keluar dari web app di tengah pengisian. Draf terhapus setelah
// ceklis berhasil disimpan; kunci ceklis tanggal 1 dan koreksi Admin tidak
// berubah.
interface KotakP3kDraftData {
  tanggalDiperiksa: string;
  itemChecks: Record<string, KotakP3kCheckMark>;
  itemNotes: Record<string, string>;
  kotakTertutup: 'Ya' | 'Tidak' | '';
  pemeriksaName: string;
  pemeriksaTitle: string;
  signatureDataUrl: string;
  documentationPhotos: ChecklistDocumentationPhoto[];
  catatan: string;
  wizardStep: ChecklistWizardStep;
}

function kotakP3kDraftKey(unitId: string, year: number, month: AparMonthKey): string {
  return `mhkn_hse_ceklis_kotak_p3k_draft_v1:${unitId}:${year}:${month}`;
}

function kotakP3kDraftFingerprint(data: KotakP3kDraftData): string {
  return JSON.stringify({
    tanggalDiperiksa: data.tanggalDiperiksa,
    itemChecks: data.itemChecks,
    itemNotes: data.itemNotes,
    kotakTertutup: data.kotakTertutup,
    pemeriksaName: data.pemeriksaName,
    pemeriksaTitle: data.pemeriksaTitle,
    signatureDataUrl: data.signatureDataUrl,
    documentationPhotos: (data.documentationPhotos ?? []).map((ph) => ph.id),
    catatan: data.catatan,
  });
}

function slimKotakP3kDraft(data: KotakP3kDraftData): KotakP3kDraftData {
  return { ...data, signatureDataUrl: '', documentationPhotos: [] };
}

export function KotakP3kInspectionCardModal({
  unit,
  user,
  inlineMode = false,
  onClose,
  onSaveInspection,
  onOpenBarcodeLabel,
  onExportCard,
}: {
  unit: KotakP3kUnit | null;
  user: SessionUser;
  inlineMode?: boolean;
  onClose: () => void;
  onSaveInspection: (unitId: string, payload: KotakP3kInspectionSavePayload) => Promise<void>;
  onOpenBarcodeLabel?: (unit: KotakP3kUnit) => void;
  onExportCard?: (unit: KotakP3kUnit) => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number>(() => unit?.year || new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(getCurrentMonthKey);
  const [wizardStep, setWizardStep] = useState<ChecklistWizardStep>(1);
  const [tanggalDiperiksa, setTanggalDiperiksa] = useState(() => new Date().toISOString().slice(0, 10));
  const [itemChecks, setItemChecks] = useState<Record<string, KotakP3kCheckMark>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [kotakTertutup, setKotakTertutup] = useState<'Ya' | 'Tidak' | ''>('Ya');
  const [pemeriksaName, setPemeriksaName] = useState(user.name);
  const [pemeriksaTitle, setPemeriksaTitle] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [catatan, setCatatan] = useState('');
  const [documentationPhotos, setDocumentationPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Draf otomatis ceklis Kotak P3K berjalan (per unit + tahun + bulan)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<KotakP3kDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_kotak_p3k_draft_v1:none');

  const buildDraftData = (): KotakP3kDraftData => ({
    tanggalDiperiksa,
    itemChecks,
    itemNotes,
    kotakTertutup,
    pemeriksaName,
    pemeriksaTitle,
    signatureDataUrl,
    documentationPhotos,
    catatan,
    wizardStep,
  });
  const draftFingerprint = kotakP3kDraftFingerprint(buildDraftData());
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<KotakP3kDraftData>({
    key: loadedDraftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: Boolean(unit) && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: buildDraftData,
    slim: slimKotakP3kDraft,
    onSaved: (savedAt, photosDropped) => {
      const data = draftFlushRef.current.data;
      if (data) setSavedDraft({ savedAt, photosDropped, data });
    },
  });
  // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
  // berpindah unit/periode atau kartu ditutup sebelum jeda autosave.
  const draftFlushRef = useRef<{
    key: string;
    data: KotakP3kDraftData | null;
    fingerprint: string;
    initialFingerprint: string;
  }>({ key: loadedDraftKey, data: null, fingerprint: '', initialFingerprint: '' });
  if (unit) {
    draftFlushRef.current = {
      key: loadedDraftKey,
      data: buildDraftData(),
      fingerprint: draftFingerprint,
      initialFingerprint,
    };
  }
  const flushCurrentDraft = () => {
    const ctx = draftFlushRef.current;
    if (ctx.data && ctx.fingerprint !== ctx.initialFingerprint) {
      writeFormDraft(ctx.key, ctx.data, slimKotakP3kDraft);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setTanggalDiperiksa(draft.tanggalDiperiksa);
    setItemChecks(draft.itemChecks);
    setItemNotes(draft.itemNotes);
    setKotakTertutup(draft.kotakTertutup);
    setPemeriksaName(draft.pemeriksaName);
    setPemeriksaTitle(draft.pemeriksaTitle);
    setSignatureDataUrl(draft.signatureDataUrl);
    setDocumentationPhotos(draft.documentationPhotos ?? []);
    setCatatan(draft.catatan);
    setWizardStep(draft.wizardStep);
    setInitialFingerprint(kotakP3kDraftFingerprint(draft));
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setError(null);
  };

  const discardDraft = () => {
    clearFormDraft(loadedDraftKey);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  useEffect(() => {
    if (!unit) return;
    const unitYear = unit.year || new Date().getFullYear();
    setSelectedYear(unitYear);
    const existing = selectedYear === unitYear ? unit.inspections?.[selectedMonth] : undefined;
    const nextChecks: Record<string, KotakP3kCheckMark> = {};
    for (const item of KOTAK_P3K_TYPE_A_ITEMS) {
      nextChecks[item.key] = existing?.itemChecks?.[item.key] || '';
    }
    const nextData: KotakP3kDraftData = {
      tanggalDiperiksa: existing?.tanggalDiperiksa || new Date().toISOString().slice(0, 10),
      itemChecks: nextChecks,
      itemNotes: { ...(existing?.itemNotes || {}) },
      kotakTertutup: existing?.kotakTertutup || 'Ya',
      pemeriksaName: existing?.pemeriksaName || user.name,
      pemeriksaTitle: signerTitleOrDefault(existing?.pemeriksaTitle, `PIC ${unit.unitRuangan}`),
      signatureDataUrl: existing?.signatureDataUrl || '',
      documentationPhotos: existing?.documentationPhotos ?? [],
      catatan: existing?.catatan || '',
      wizardStep: 1,
    };
    setItemChecks(nextData.itemChecks);
    setItemNotes(nextData.itemNotes);
    setTanggalDiperiksa(nextData.tanggalDiperiksa);
    setKotakTertutup(nextData.kotakTertutup);
    setPemeriksaName(nextData.pemeriksaName);
    setPemeriksaTitle(nextData.pemeriksaTitle);
    setSignatureDataUrl(nextData.signatureDataUrl);
    setDocumentationPhotos(nextData.documentationPhotos);
    setCatatan(nextData.catatan);
    setNotice(null);
    setError(null);
    setWizardStep(1);
    const key = kotakP3kDraftKey(unit.id, unitYear, selectedMonth);
    setLoadedDraftKey(key);
    const fp = kotakP3kDraftFingerprint(nextData);
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existingDraft = readFormDraft<KotakP3kDraftData>(key);
    if (existingDraft && kotakP3kDraftFingerprint(existingDraft.data) !== fp) {
      setSavedDraft(existingDraft);
      setDraftBannerVisible(true);
    } else {
      if (existingDraft) clearFormDraft(key);
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
    return () => {
      flushCurrentDraft();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, selectedMonth, selectedYear, user.name]);

  // Kunci ceklis bulanan: pengisian hanya aktif pada tanggal 1 untuk bulan berjalan.
  // Jalur koreksi Admin HSE membuka periode terkunci (selain masa depan) dalam
  // sesi ini setelah alasan tertulis diisi; penyimpanan mencatat jejak koreksi.
  const monthlyMonthIndex = aparMonthKeyToIndex(selectedMonth);
  const monthlyLock = getMonthlyPeriodLockState(selectedYear, monthlyMonthIndex);
  const monthlyFilled =
    selectedYear === (unit?.year || selectedYear)
      ? isMonthlyEntryFilled(unit?.inspections?.[selectedMonth])
      : false;
  const monthlyPeriodKey = monthlyCorrectionKey('kotak-p3k', selectedYear, monthlyMonthIndex);
  const [monthlyCorrectionsMap, setMonthlyCorrectionsMap] = useState(() =>
    readMonthlyCorrectionsMap()
  );
  const [correctionSession, setCorrectionSession] = useState<{
    key: string;
    reason: string;
  } | null>(null);
  useEffect(() => {
    setMonthlyCorrectionsMap(readMonthlyCorrectionsMap());
  }, [monthlyPeriodKey]);
  const correctionActive =
    monthlyLock.locked &&
    monthlyLock.reason !== 'future' &&
    correctionSession?.key === monthlyPeriodKey &&
    Boolean(correctionSession?.reason.trim());
  const monthlyLocked = monthlyLock.locked && !correctionActive;
  const monthlyEmptyLocked = monthlyLocked && !monthlyFilled;
  const monthlyCorrectionEntries = getMonthlyCorrections(
    monthlyCorrectionsMap,
    'kotak-p3k',
    selectedYear,
    monthlyMonthIndex
  );
  const handleStartCorrection = (reason: string) => {
    setCorrectionSession({ key: monthlyPeriodKey, reason });
    setError(null);
  };
  const handleCancelCorrection = () => setCorrectionSession(null);
  const recordCorrectionIfActive = async (): Promise<boolean> => {
    if (!correctionActive || !correctionSession) return false;
    const result = await recordMonthlyCorrection(
      'kotak-p3k',
      selectedYear,
      monthlyMonthIndex,
      correctionSession.reason
    );
    setMonthlyCorrectionsMap(result.monthlyChecklistCorrections);
    return true;
  };

  if (!unit) return null;

  const toggleItem = (key: string) => {
    if (monthlyLocked) return;
    setItemChecks((prev) => {
      const curr = prev[key] || '';
      const next = P3K_MARK_CYCLE[(P3K_MARK_CYCLE.indexOf(curr) + 1) % P3K_MARK_CYCLE.length];
      return { ...prev, [key]: next };
    });
  };

  const markAllSesuai = () => {
    if (monthlyLocked) return;
    const allOk: Record<string, KotakP3kCheckMark> = {};
    for (const item of KOTAK_P3K_TYPE_A_ITEMS) {
      allOk[item.key] = 'V';
    }
    setItemChecks(allOk);
    setKotakTertutup('Ya');
  };

  const handleSave = async () => {
    if (monthlyLocked) {
      setError(getMonthlyLockMessage(monthlyLock, monthlyFilled));
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveInspection(unit.id, {
        month: selectedMonth,
        year: selectedYear,
        tanggalDiperiksa,
        itemChecks,
        itemNotes,
        kotakTertutup,
        pemeriksaName: pemeriksaName.trim() || user.name,
        pemeriksaTitle: signerTitleOrDefault(pemeriksaTitle, `PIC ${unit.unitRuangan}`),
        signatureDataUrl: signatureDataUrl || undefined,
        documentationPhotos,
        catatan: catatan.trim() || undefined,
      });
      // Draf dibersihkan segera setelah data tersimpan, sebelum jejak
      // koreksi dicatat, agar draf tidak tertulis kembali saat data unit
      // diperbarui.
      clearFormDraft(loadedDraftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setInitialFingerprint(draftFingerprint);
      resetDraftTouched();
      let correctionRecorded = false;
      if (correctionActive) {
        try {
          correctionRecorded = await recordCorrectionIfActive();
        } catch {
          setError(
            'Data koreksi tersimpan, tetapi jejak koreksi gagal dicatat. Simpan kembali untuk mencatat jejak koreksi.'
          );
        }
      }
      setNotice(
        `Ceklis Kotak P3K bulan ${selectedMonth} ${selectedYear} tersimpan.${correctionRecorded ? ' Tercatat sebagai koreksi Admin HSE.' : ''}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan ceklis Kotak P3K.');
    } finally {
      setSaving(false);
    }
  };

  const cardContent = (
    <div
      className={
        inlineMode
          ? 'bg-white dark:bg-[#111C2E] border-2 border-[#00A651]/45 dark:border-emerald-700/60 rounded-2xl w-full shadow-lg flex flex-col overflow-hidden'
          : 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div
        className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 ${
          inlineMode ? 'bg-gradient-to-r from-[#007A3D]/8 via-[#00A651]/8 to-[#0054A6]/8 dark:from-emerald-950/40 dark:to-slate-900' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {inlineMode && (
              <span className="px-2 py-0.5 rounded bg-[#00A651] text-white text-[10px] font-bold uppercase tracking-wide">
                Scan QR · Form Ceklis
              </span>
            )}
            <p className="text-[11px] font-mono font-semibold text-[#007A3D] dark:text-emerald-400">
              {unit.nomor} · {unit.lantai} · {unit.unitRuangan}
            </p>
          </div>
          <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug mt-0.5">
            {KOTAK_P3K_DOC_TITLE} — {unit.lokasi}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenBarcodeLabel && (
            <button
              type="button"
              onClick={() => onOpenBarcodeLabel(unit)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#00A651]" />
              <span>Label QR</span>
            </button>
          )}
          {onExportCard && (
            <button
              type="button"
              onClick={() => onExportCard(unit)}
              className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Pratinjau &amp; Export</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Ceklis Kotak P3K"
            className={
              inlineMode
                ? 'min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer'
                : 'p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
            }
          >
            <X className="w-4 h-4" />
            {inlineMode && <span>Tutup Ceklis</span>}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={inlineMode ? 'p-5 space-y-4' : 'p-5 overflow-y-auto space-y-4'}>
          <ChecklistWizardStepHeader
            step={wizardStep}
            onSelectStep={setWizardStep}
            stepLabels={['Item Ceklis', 'Tanggal & Catatan', 'Paraf & Simpan']}
          />

          {draftBannerVisible && savedDraft && (
            <DraftResumeBanner
              title="Draf Ceklis Kotak P3K Belum Selesai"
              savedAt={savedDraft.savedAt}
              photosDropped={savedDraft.photosDropped}
              detail={`Kotak P3K ${unit.nomor} · Bulan ${selectedMonth} ${selectedYear}.`}
              onResume={resumeDraft}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

          {monthlyLocked && (
            <div
              className="rounded-lg px-3.5 py-2.5 text-xs font-medium bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200 flex items-start gap-2"
              role="status"
            >
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0 mt-0.5" />
              <span className="flex flex-wrap items-center gap-2">
                <span>{getMonthlyLockMessage(monthlyLock, monthlyFilled)}</span>
                {!monthlyFilled && (
                  <span className="px-2 py-0.5 rounded bg-[#003B73] text-white text-[10px] font-bold uppercase tracking-wide">
                    {MONTHLY_NOT_FILLED_LABEL}
                  </span>
                )}
              </span>
            </div>
          )}

          <MonthlyCorrectionPanel
            formId="kotak-p3k"
            year={selectedYear}
            monthIndex={monthlyMonthIndex}
            lock={monthlyLock}
            filled={monthlyFilled}
            entries={monthlyCorrectionEntries}
            correctionActive={correctionActive}
            activeReason={correctionSession?.reason}
            onStartCorrection={handleStartCorrection}
            onCancelCorrection={handleCancelCorrection}
          />

          <ChecklistVerificationPanel
            formId="kotak-p3k"
            year={selectedYear}
            monthIndex={monthlyMonthIndex}
            user={user}
          />


          {wizardStep === 1 && (
            <div className="space-y-4">
              {/* Quick Header + Year Dropdown + Tandai Semua Sesuai */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70">
                <div>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Langkah 1 · Ceklis 19 Item Kotak P3K Bulan {selectedMonth} {selectedYear}
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Klik sel bulan {selectedMonth} untuk mengubah tanda: ✓ = Sesuai · X = Tidak Sesuai.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="p3k-year-select"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Tahun:
                    </label>
                    <select
                      id="p3k-year-select"
                      value={selectedYear}
                      onChange={(e) => {
                        const yr = Number(e.target.value);
                        setSelectedYear(yr);
                        setTanggalDiperiksa((prev) => replaceIsoDateYear(prev, yr));
                      }}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      {getDynamicChecklistYears([unit.year || 2026, selectedYear]).map((yr) => (
                        <option key={yr} value={yr}>
                          Tahun {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={markAllSesuai}
                    disabled={monthlyLocked}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tandai Semua Sesuai (✓)</span>
                  </button>
                </div>
              </div>

              {/* 19-Item x 12-Month Matrix */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#007A3D] text-white">
                      <th className="py-2 px-2 text-center w-9 sticky left-0 z-20 bg-[#007A3D]">No</th>
                      <th className="py-2 px-3 min-w-[190px] sticky left-9 z-20 bg-[#007A3D] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.2)]">Deskripsi</th>
                      <th className="py-2 px-2 text-center whitespace-nowrap">Jumlah</th>
                      {KOTAK_P3K_MONTHS.map((m) => (
                        <th
                          key={m}
                          title={
                            getMonthlyPeriodLockState(selectedYear, aparMonthKeyToIndex(m)).locked &&
                            !isMonthlyEntryFilled(unit.inspections?.[m])
                              ? `${m} ${selectedYear}: ${MONTHLY_NOT_FILLED_LABEL}`
                              : undefined
                          }
                          onClick={() => setSelectedMonth(m)}
                          className={`py-2 px-1.5 text-center font-mono cursor-pointer transition-colors ${
                            selectedMonth === m ? 'bg-[#0054A6] text-white' : 'hover:bg-[#00A651]'
                          }`}
                        >
                          {m}
                        </th>
                      ))}
                      <th className="py-2 px-2.5 min-w-[140px]">Keterangan ({selectedMonth})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {KOTAK_P3K_TYPE_A_ITEMS.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-1.5 px-2 text-center font-mono text-slate-500 sticky left-0 z-10 bg-white dark:bg-[#111C2E]">{item.no}</td>
                        <td className="py-1.5 px-3 font-medium text-slate-800 dark:text-slate-100 sticky left-9 z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                          {item.deskripsi}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {item.jumlah}
                        </td>
                        {KOTAK_P3K_MONTHS.map((m) => {
                          const mark =
                            m === selectedMonth
                              ? itemChecks[item.key] || ''
                              : unit.inspections?.[m]?.itemChecks?.[item.key] || '';
                          return (
                            <td
                              key={m}
                              onClick={() => {
                                if (m === selectedMonth) {
                                  toggleItem(item.key);
                                } else {
                                  setSelectedMonth(m);
                                }
                              }}
                              className={`py-1 px-1 text-center ${
                                monthlyLocked && m === selectedMonth
                                  ? 'cursor-default'
                                  : 'cursor-pointer'
                              } ${m === selectedMonth ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''}`}
                            >
                              <span
                                className={`inline-flex items-center justify-center w-6 h-6 rounded border font-bold text-[11px] ${p3kMarkClass(mark)}`}
                              >
                                {mark === 'V' ? '✓' : mark === 'X' ? 'X' : '–'}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            disabled={monthlyLocked}
                            value={itemNotes[item.key] || ''}
                            onChange={(e) =>
                              setItemNotes((prev) => ({ ...prev, [item.key]: e.target.value }))
                            }
                            placeholder="Exp / catatan..."
                            className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-800 dark:text-slate-200"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4">
              {/* Tata Cara Pemeriksaan */}
              <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 text-xs">
                <p className="font-bold text-[#007A3D] dark:text-emerald-300 mb-1">
                  Tata Cara Pemeriksaan Kotak P3K Type A:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-700 dark:text-slate-300">
                  {KOTAK_P3K_TATA_CARA.map((stepText, i) => (
                    <p key={i}>
                      {i + 1}. {stepText}
                    </p>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Langkah 2 · Tanggal, Kondisi Kotak &amp; Catatan Refill ({selectedMonth} {unit.year || 2026})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tanggal Diperiksa
                    </label>
                    <input
                      type="date"
                      disabled={monthlyLocked}
                      value={monthlyEmptyLocked ? '' : tanggalDiperiksa}
                      onChange={(e) => setTanggalDiperiksa(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Kotak Tertutup (Ya / Tidak)
                    </label>
                    <select
                      disabled={monthlyLocked}
                      value={monthlyEmptyLocked ? '' : kotakTertutup}
                      onChange={(e) => setKotakTertutup(e.target.value as 'Ya' | 'Tidak' | '')}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {monthlyEmptyLocked && <option value="">{MONTHLY_NOT_FILLED_LABEL}</option>}
                      <option value="Ya">Ya (Tertutup Rapat)</option>
                      <option value="Tidak">Tidak</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Catatan / Refill Obat
                    </label>
                    <input
                      type="text"
                      disabled={monthlyLocked}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Catatan isi ulang atau kedaluwarsa..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <ChecklistDocumentationPhotos
              photos={documentationPhotos}
              disabled={monthlyLocked}
              onChange={setDocumentationPhotos}
            />
          )}

          {wizardStep === 3 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
              <div>
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Langkah 3 · Petugas Pemeriksa &amp; Tanda Tangan Digital ({selectedMonth} {unit.year || 2026})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mengetahui: <strong>Dedi Handoko</strong> — <strong>Unit Head HSE</strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Pemeriksa
                </label>
                <input
                  type="text"
                  disabled={monthlyLocked}
                  value={monthlyEmptyLocked ? '' : pemeriksaName}
                  onChange={(e) => setPemeriksaName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jabatan Pemeriksa
                </label>
                <input
                  type="text"
                  disabled={monthlyLocked}
                  value={monthlyEmptyLocked ? '' : pemeriksaTitle}
                  onChange={(e) => setPemeriksaTitle(e.target.value)}
                  placeholder={`PIC ${unit.unitRuangan}`}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <DigitalSignatureField
                label={`Tanda Tangan Digital Pemeriksa (${selectedMonth})`}
                signerName={pemeriksaName || user.name}
                value={signatureDataUrl}
                onChange={(value) => {
                  if (!monthlyLocked) setSignatureDataUrl(value);
                }}
                disabled={monthlyLocked}
                compact
              />

              {/* Compact 12-Month Signature History */}
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                      <th className="py-1.5 px-2.5 font-semibold">Riwayat Paraf</th>
                      {KOTAK_P3K_MONTHS.map((m) => (
                        <th key={m} className="py-1.5 px-1 text-center font-mono">
                          {m}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-1.5 px-2.5 font-medium text-slate-600 dark:text-slate-400">TTD</td>
                      {KOTAK_P3K_MONTHS.map((m) => {
                        const entry = unit.inspections?.[m];
                        const monthNotFilledLocked =
                          getMonthlyPeriodLockState(selectedYear, aparMonthKeyToIndex(m)).locked &&
                          !isMonthlyEntryFilled(entry);
                        return (
                          <td
                            key={m}
                            title={
                              monthNotFilledLocked
                                ? `${m} ${selectedYear}: ${MONTHLY_NOT_FILLED_LABEL}`
                                : entry?.pemeriksaName
                                  ? `Pemeriksa: ${signerLabel(
                                      entry.pemeriksaName,
                                      entry.pemeriksaTitle,
                                      `PIC ${unit.unitRuangan}`
                                    )}`
                                  : undefined
                            }
                            className="py-1.5 px-1 text-center"
                          >
                            {entry?.signatureDataUrl ? (
                              <SignatureImageOrText
                                value={entry.signatureDataUrl}
                                alt={`TTD ${m}`}
                                className="h-5 w-auto max-w-[30px] mx-auto object-contain"
                              />
                            ) : (
                              <span className="text-[10px] font-mono text-slate-400">
                                {entry?.pemeriksaName ? entry.pemeriksaName.slice(0, 4) : '–'}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {error && <p className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>}
          {notice && <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p>}

          <ChecklistWizardFooter
            step={wizardStep}
            onPrev={() => setWizardStep((prev) => (prev === 3 ? 2 : 1))}
            onNext={() => setWizardStep((prev) => (prev === 1 ? 2 : 3))}
            onSave={handleSave}
            saving={saving}
            saveDisabled={monthlyLocked}
            nextStep2Label="Selanjutnya: Tanggal & Catatan"
            saveLabel={`Simpan Ceklis ${selectedMonth}`}
          />
        </div>
      </div>
  );

  const draftDiscardModal = (
    <ConfirmDeleteModal
      open={draftDiscardOpen}
      itemName="Draf ceklis Kotak P3K yang belum selesai"
      itemDetail={`Kotak P3K ${unit.nomor} · Bulan ${selectedMonth} ${selectedYear}`}
      onCancel={() => setDraftDiscardOpen(false)}
      onConfirm={discardDraft}
    />
  );

  if (inlineMode) {
    return (
      <>
        {cardContent}
        {draftDiscardModal}
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Ceklis Pemeriksaan Kotak P3K ${unit.nomor}`}
    >
      {cardContent}
      {draftDiscardModal}
    </div>
  );
}

export function KotakP3kSection({
  user,
  units,
  initialInspectUnitId,
  onClearInitialInspect,
  scanPriorityMode = false,
  onExitScanPriority,
  onCreateUnit,
  onUpdateUnit,
  onSaveInspection,
  onDeleteUnit,
  onOpenScanner,
  onOpenPrintReport,
}: KotakP3kSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nomor: string } | null>(null);
  const [deletingUnit, setDeletingUnit] = useState(false);
  const [qrUnitId, setQrUnitId] = useState<string | null>(null);
  const [batchQrOpen, setBatchQrOpen] = useState(false);
  const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
  const [inspectInlineMode, setInspectInlineMode] = useState(false);
  const [formModal, setFormModal] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingUnit, setEditingUnit] = useState<KotakP3kUnit | null>(null);
  const [nomor, setNomor] = useState('');
  const [lantai, setLantai] = useState('LANTAI 1');
  const [lokasi, setLokasi] = useState('');
  const [unitRuangan, setUnitRuangan] = useState('');
  const [pic, setPic] = useState('Dedi Handoko');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialInspectUnitId) return;
    if (units.some((u) => u.id === initialInspectUnitId)) {
      setInspectUnitId(initialInspectUnitId);
      setInspectInlineMode(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onClearInitialInspect?.();
    }
  }, [initialInspectUnitId, units, onClearInitialInspect]);

  const summary = useMemo(() => computeKotakP3kInspectionSummary(units), [units]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      if (!q) return true;
      return `${u.nomor} ${u.lantai} ${u.lokasi} ${u.unitRuangan} ${u.pic}`.toLowerCase().includes(q);
    });
  }, [units, searchQuery]);

  // Saringan Tahun+Bulan daftar unit: tahun menyaring unit.year, bulan
  // berarti unit mempunyai inspeksi terisi pada bulan itu. Hanya daftar
  // yang terlihat yang dipersempit; ringkasan dan barcode batch tetap
  // memakai seluruh units.
  const [ymYear, setYmYear] = useState<string>('SEMUA');
  const [ymMonth, setYmMonth] = useState<string>('SEMUA');
  const ymYears = useMemo(() => buildYearOptions(units.map((u) => u.year)), [units]);
  const ymYearCounts = useMemo(() => countByYear(units, (u) => u.year ?? null), [units]);
  const visibleUnits = useMemo(
    () =>
      filtered.filter(
        (u) =>
          (ymYear === 'SEMUA' || u.year === Number(ymYear)) &&
          kotakP3kHasFilledInspectionInMonth(u, ymMonth)
      ),
    [filtered, ymYear, ymMonth]
  );

  const qrUnit = qrUnitId ? units.find((u) => u.id === qrUnitId) ?? null : null;
  const inspectUnit = inspectUnitId ? units.find((u) => u.id === inspectUnitId) ?? null : null;

  const openCreate = () => {
    setEditingUnit(null);
    setNomor(`P3K-A-${String(units.length + 1).padStart(2, '0')}`);
    setLantai('LANTAI 1');
    setLokasi('');
    setUnitRuangan('');
    setPic('Dedi Handoko');
    setFormError(null);
    setFormModal('create');
  };

  const openEdit = (u: KotakP3kUnit) => {
    setEditingUnit(u);
    setNomor(u.nomor);
    setLantai(u.lantai);
    setLokasi(u.lokasi);
    setUnitRuangan(u.unitRuangan);
    setPic(u.pic);
    setFormError(null);
    setFormModal('edit');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomor.trim() || !lokasi.trim()) {
      setFormError('Nomor Kotak P3K dan Lokasi wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        nomor: nomor.trim().toUpperCase(),
        lantai: lantai.trim().toUpperCase(),
        lokasi: lokasi.trim(),
        unitRuangan: unitRuangan.trim() || lokasi.trim(),
        pic: pic.trim() || 'Dedi Handoko',
      };
      if (formModal === 'edit' && editingUnit) {
        await onUpdateUnit(editingUnit.id, payload);
      } else {
        await onCreateUnit(payload);
      }
      setFormModal('closed');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data Kotak P3K.');
    } finally {
      setSaving(false);
    }
  };

  const showInlineChecklist = Boolean((inspectInlineMode || scanPriorityMode) && inspectUnit);

  return (
    <div className="space-y-5">
      {/* Inline Checklist Form at VERY TOP when opened via QR / Barcode scan */}
      {showInlineChecklist && inspectUnit && (
        <div className="space-y-4">
          <KotakP3kInspectionCardModal
            unit={inspectUnit}
            user={user}
            inlineMode
            onClose={() => {
              setInspectUnitId(null);
              setInspectInlineMode(false);
              onExitScanPriority?.();
            }}
            onSaveInspection={onSaveInspection}
            onOpenBarcodeLabel={(u) => setQrUnitId(u.id)}
            onExportCard={(u) => onOpenPrintReport(buildKotakP3kInspectionCardReport(u, user.name))}
          />
          <div className="flex items-center gap-2 pt-2">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Data Inventaris Kotak P3K Type A
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      )}

      {/* Header & KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Kotak P3K Type A</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">19 item standar Permenakertrans</p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Persentase Diinspeksi</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 mt-1.5 tabular-nums">
            {summary.percentage}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {summary.inspectedCount} dari {summary.total} kotak
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Perlu Isi Ulang / Tindak Lanjut</p>
          <p
            className={`font-mono text-2xl sm:text-3xl font-bold mt-1.5 tabular-nums ${
              summary.issueCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#00A651] dark:text-emerald-400'
            }`}
          >
            {summary.issueCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.issueCount > 0 ? 'Ada item X atau kotak terbuka' : 'Semua item lengkap'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Aksi Cepat QR Code</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#00A651] hover:bg-[#007A3D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>Scan QR</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah P3K</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Table */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {KOTAK_P3K_DOC_TITLE}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{KOTAK_P3K_DOC_SUBTITLE}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={units.length === 0}
              onClick={() => setBatchQrOpen(true)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
              <span>Export Semua Barcode ({units.length})</span>
            </button>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode (P3K-A-01), lantai, lokasi..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <YearMonthFilter
              idPrefix="kotak-p3k-unit"
              year={ymYear}
              month={ymMonth}
              onYearChange={setYmYear}
              onMonthChange={setYmMonth}
              years={ymYears}
              yearCounts={ymYearCounts}
              totalCount={filtered.length}
              shownCount={visibleUnits.length}
              countNoun="unit"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Kode Kotak</th>
                <th className="py-2.5 px-3">Lantai &amp; Lokasi</th>
                <th className="py-2.5 px-3">Unit / Ruangan</th>
                <th className="py-2.5 px-3">Status Ceklis Terakhir</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleUnits.map((u) => {
                const latest = getKotakP3kLatestMonth(u);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#007A3D] text-white">
                        {u.nomor}
                      </span>
                      <span className="block font-mono text-[10px] text-slate-500 mt-1">
                        {getKotakP3kBarcodeValue(u)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.lokasi}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.lantai}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{u.unitRuangan}</td>
                    <td className="py-3 px-3">
                      {latest.month ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            latest.hasIssue
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          }`}
                        >
                          {latest.hasIssue ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          <span>
                            {latest.month} {u.year} · {latest.hasIssue ? 'Perlu Refill' : 'Lengkap'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum diinspeksi</span>
                      )}
                      <div className="mt-1">
                        <DataVerificationControl dataKind="kotak-p3k-unit" dataId={u.id} user={user} compact />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectInlineMode(false);
                            setInspectUnitId(u.id);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>Kartu Ceklis</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrUnitId(u.id)}
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit ${u.nomor}`}
                          className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {user.role === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: u.id, nomor: u.nomor })}
                            aria-label={`Hapus ${u.nomor}`}
                            className="h-8 w-8 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Kotak P3K Modal */}
      {formModal !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {formModal === 'create' ? 'Tambah Kotak P3K Type A' : `Edit ${editingUnit?.nomor}`}
              </h3>
              <button
                type="button"
                onClick={() => setFormModal('closed')}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <p className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Kotak
                  </label>
                  <input
                    type="text"
                    required
                    value={nomor}
                    onChange={(e) => setNomor(e.target.value)}
                    placeholder="P3K-A-09"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lantai
                  </label>
                  <input
                    type="text"
                    value={lantai}
                    onChange={(e) => setLantai(e.target.value)}
                    placeholder="LANTAI 1"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lokasi Penempatan
                </label>
                <input
                  type="text"
                  required
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  placeholder="Contoh: Ruang Perawat Lantai 5"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Unit / Ruangan
                  </label>
                  <input
                    type="text"
                    value={unitRuangan}
                    onChange={(e) => setUnitRuangan(e.target.value)}
                    placeholder="Rawat Inap"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PIC
                  </label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModal('closed')}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <KotakP3kBarcodeLabelModal
        unit={qrUnit}
        onClose={() => setQrUnitId(null)}
        onOpenInspectionCard={(u) => setInspectUnitId(u.id)}
      />

      <BatchBarcodeExportModal
        open={batchQrOpen}
        themeKey="kotak_p3k"
        categoryLabel="Kotak P3K"
        fileSlug="kotak-p3k"
        items={units.map<BatchBarcodeCardItem>((u) => ({
          id: u.id,
          equipmentCategoryTitle: 'KOTAK P3K',
          headerBadge: `Type ${u.tipeKotak} · 19 Item`,
          unitCode: u.nomor,
          unitPrimaryLocation: u.lokasi,
          unitSubLocation: u.lantai,
          barcodeValue: getKotakP3kBarcodeValue(u),
          metadataItems: [
            { label: 'Area / Lantai', value: u.lantai },
            { label: 'Unit / Ruangan', value: u.unitRuangan },
            { label: 'Tipe Standar', value: `Kotak P3K ${u.tipeKotak} (19 Item)` },
            { label: 'PIC / PJ', value: u.pic || 'Dedi Handoko' },
          ],
        }))}
        onClose={() => setBatchQrOpen(false)}
      />

      {!showInlineChecklist && (
        <KotakP3kInspectionCardModal
          unit={inspectUnit}
          user={user}
          onClose={() => setInspectUnitId(null)}
          onSaveInspection={onSaveInspection}
          onOpenBarcodeLabel={(u) => {
            setInspectUnitId(null);
            setQrUnitId(u.id);
          }}
          onExportCard={(u) => onOpenPrintReport(buildKotakP3kInspectionCardReport(u, user.name))}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? `Kotak P3K ${deleteTarget.nomor}` : ''}
        deleting={deletingUnit}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeletingUnit(true);
          try {
            await onDeleteUnit(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setDeletingUnit(false);
          }
        }}
      />
    </div>
  );
}
