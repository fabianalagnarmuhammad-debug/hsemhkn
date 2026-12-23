import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { DataVerificationControl } from './DataVerificationControl';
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
  CheckCircle2,
  ClipboardCheck,
  Droplets,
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
  EyeWashEquipmentType,
  EyeWashUnit,
  EyeWashWeekEntry,
  EyeWashWeekKey,
  EyeWashWeekMark,
  SessionUser,
} from '../types/hse';
import {
  buildEyeWashInspectionCardReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  EYE_WASH_CHECKLIST_ITEMS,
  EYE_WASH_DOC_CODE,
  EYE_WASH_DOC_TITLE,
  EYE_WASH_MONTHS,
  EYE_WASH_NOTES,
  EYE_WASH_WEEKS,
  computeEyeWashInspectionSummary,
  getEyeWashBarcodeValue,
  getEyeWashLatestInspection,
} from '../utils/eyeWashBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';
import {
  BatchBarcodeExportModal,
  type BatchBarcodeCardItem,
} from './BatchBarcodeExportModal';
import { DigitalSignatureField } from './DigitalSignaturePad';
import {
  ChecklistWizardFooter,
  ChecklistWizardStepHeader,
  type ChecklistWizardStep,
} from './ChecklistWizardNav';
import {
  APAR_MONTH_FULL_LABEL,
  getDynamicChecklistYears,
  replaceIsoDateYear,
} from '../utils/checklistPeriod';
import {
  DEFAULT_KEPALA_UNIT_RUANGAN_TITLE,
  DEFAULT_UNIT_HEAD_HSE_TITLE,
  signerTitleOrDefault,
} from '../utils/signerTitles';
import { YearMonthFilter } from './YearMonthFilter';
import { extractMonth } from '../utils/yearMonthFilter';
import { buildYearOptions, countByYear } from '../utils/yearOptions';

export interface EyeWashInspectionSavePayload {
  month: AparMonthKey;
  year: number;
  weeks: Partial<Record<EyeWashWeekKey, EyeWashWeekEntry>>;
  saranRekomendasi?: string;
  kepalaUnitRuanganName?: string;
  kepalaUnitRuanganTitle?: string;
  kepalaUnitRuanganSignatureDataUrl?: string;
  unitHeadHseName?: string;
  unitHeadHseTitle?: string;
  unitHeadHseSignatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
}

interface EyeWashSectionProps {
  user: SessionUser;
  units: EyeWashUnit[];
  initialInspectUnitId?: string | null;
  onClearInitialInspect?: () => void;
  scanPriorityMode?: boolean;
  onExitScanPriority?: () => void;
  onCreateUnit: (payload: Partial<EyeWashUnit>) => Promise<void>;
  onUpdateUnit: (id: string, payload: Partial<EyeWashUnit>) => Promise<void>;
  onSaveInspection: (id: string, payload: EyeWashInspectionSavePayload) => Promise<void>;
  onDeleteUnit: (id: string) => Promise<void>;
  onOpenScanner?: () => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

/** Bulan inspeksi Eye Wash terisi bila ada minggu dengan tanggal atau
 *  jawaban item yang terisi. */
function isEyeWashMonthFilled(
  entry: { weeks?: Partial<Record<EyeWashWeekKey, EyeWashWeekEntry>> } | undefined
): boolean {
  return Object.values(entry?.weeks ?? {}).some(
    (wk) =>
      Boolean(wk?.tanggal?.trim()) ||
      Object.values(wk?.checks ?? {}).some((v) => String(v ?? '').trim() !== '')
  );
}

/** Saringan bulan unit: unit mempunyai inspeksi terisi pada bulan itu. */
function eyeWashHasFilledInspectionInMonth(unit: EyeWashUnit, monthFilter: string): boolean {
  if (monthFilter === 'SEMUA') return true;
  return Object.entries(unit.inspections ?? {}).some(([monthKey, entry]) => {
    const firstWeekTanggal = Object.values(entry?.weeks ?? {}).find((wk) =>
      wk?.tanggal?.trim()
    )?.tanggal;
    const month = extractMonth(monthKey) ?? extractMonth(firstWeekTanggal);
    return month === monthFilter && isEyeWashMonthFilled(entry);
  });
}

function getCurrentMonthKey(): AparMonthKey {
  return EYE_WASH_MONTHS[new Date().getMonth()] || 'Nov';
}

const WEEK_MARK_CYCLE: EyeWashWeekMark[] = ['V', 'X', ''];

function weekMarkClass(mark?: EyeWashWeekMark): string {
  if (mark === 'V') {
    return 'bg-emerald-600 text-white border-emerald-700 dark:bg-emerald-600 dark:text-white dark:border-emerald-500 shadow-xs';
  }
  if (mark === 'X') {
    return 'bg-red-600 text-white border-red-700 dark:bg-red-600 dark:text-white dark:border-red-500 shadow-xs';
  }
  return 'bg-slate-200/80 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
}

export function EyeWashBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: {
  unit: EyeWashUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: EyeWashUnit) => void;
}) {
  if (!unit) return null;

  const barcodeValue = getEyeWashBarcodeValue(unit);
  const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="eye_wash"
      equipmentCategoryTitle={unit.equipmentType.toUpperCase()}
      headerBadge={EYE_WASH_DOC_CODE}
      unitCode={unit.nomor}
      unitPrimaryLocation={unit.unitArea}
      unitSubLocation={unit.lantai}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Jenis Alat', value: unit.equipmentType },
        { label: 'Area / Lantai', value: unit.lantai },
        { label: 'Lokasi Detail', value: unit.lokasiDetail },
        { label: 'PIC / PJ', value: `${unit.pic || 'Dedi Handoko'}` },
      ]}
      hangingInstructionTarget={`unit ${unit.equipmentType}`}
      inspectionCardTitle={`Ceklis Mingguan ${unit.equipmentType} ${unit.nomor}`}
      openInspectionLabel="Buka Ceklis Mingguan"
      downloadFileSlug={`eyewash-${slug}`}
      icon={<Droplets className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined}
    />
  );
}

// ===== Draf otomatis ceklis Eye Wash (localStorage) =====
// Isian kartu pemeriksaan mingguan (jawaban per item M1–M4, saran/rekomendasi,
// nama/jabatan dan tanda tangan Kepala Unit Ruangan serta Unit Head HSE)
// tersimpan otomatis per unit + tahun + bulan agar pengisian di lapangan
// dapat dilanjutkan persis seperti terakhir bila pengguna keluar dari web
// app di tengah pengisian. Draf terhapus setelah inspeksi berhasil disimpan.
interface EyeWashDraftData {
  weeks: Record<EyeWashWeekKey, EyeWashWeekEntry>;
  saranRekomendasi: string;
  kepalaUnitName: string;
  kepalaUnitTitle: string;
  kepalaUnitSig: string;
  unitHeadHseName: string;
  unitHeadHseTitle: string;
  unitHeadHseSig: string;
  documentationPhotos: ChecklistDocumentationPhoto[];
  wizardStep: ChecklistWizardStep;
}

function eyeWashDraftKey(unitId: string, year: number, month: AparMonthKey): string {
  return `mhkn_hse_ceklis_eye_wash_draft_v1:${unitId}:${year}:${month}`;
}

function eyeWashDraftFingerprint(data: EyeWashDraftData): string {
  return JSON.stringify({
    weeks: data.weeks,
    saranRekomendasi: data.saranRekomendasi,
    kepalaUnitName: data.kepalaUnitName,
    kepalaUnitTitle: data.kepalaUnitTitle,
    kepalaUnitSig: data.kepalaUnitSig,
    unitHeadHseName: data.unitHeadHseName,
    unitHeadHseTitle: data.unitHeadHseTitle,
    unitHeadHseSig: data.unitHeadHseSig,
    documentationPhotos: (data.documentationPhotos ?? []).map((ph) => ph.id),
  });
}

function slimEyeWashDraft(data: EyeWashDraftData): EyeWashDraftData {
  return { ...data, kepalaUnitSig: '', unitHeadHseSig: '', documentationPhotos: [] };
}

export function EyeWashInspectionCardModal({
  unit,
  user,
  inlineMode = false,
  onClose,
  onSaveInspection,
  onOpenBarcodeLabel,
  onExportCard,
}: {
  unit: EyeWashUnit | null;
  user: SessionUser;
  inlineMode?: boolean;
  onClose: () => void;
  onSaveInspection: (unitId: string, payload: EyeWashInspectionSavePayload) => Promise<void>;
  onOpenBarcodeLabel?: (unit: EyeWashUnit) => void;
  onExportCard?: (unit: EyeWashUnit, month: AparMonthKey) => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number>(() => unit?.year || new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(getCurrentMonthKey);
  const [wizardStep, setWizardStep] = useState<ChecklistWizardStep>(1);
  const [weeks, setWeeks] = useState<Record<EyeWashWeekKey, EyeWashWeekEntry>>({
    M1: { tanggal: '', checks: {} },
    M2: { tanggal: '', checks: {} },
    M3: { tanggal: '', checks: {} },
    M4: { tanggal: '', checks: {} },
  });
  const [saranRekomendasi, setSaranRekomendasi] = useState('');
  const [documentationPhotos, setDocumentationPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
  const [kepalaUnitName, setKepalaUnitName] = useState('');
  const [kepalaUnitTitle, setKepalaUnitTitle] = useState(DEFAULT_KEPALA_UNIT_RUANGAN_TITLE);
  const [kepalaUnitSig, setKepalaUnitSig] = useState('');
  const [unitHeadHseName, setUnitHeadHseName] = useState('Dedi Handoko');
  const [unitHeadHseTitle, setUnitHeadHseTitle] = useState(DEFAULT_UNIT_HEAD_HSE_TITLE);
  const [unitHeadHseSig, setUnitHeadHseSig] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Draf otomatis ceklis Eye Wash berjalan (per unit + tahun + bulan)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<EyeWashDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_eye_wash_draft_v1:none');

  const buildDraftData = (): EyeWashDraftData => ({
    weeks,
    saranRekomendasi,
    kepalaUnitName,
    kepalaUnitTitle,
    kepalaUnitSig,
    unitHeadHseName,
    unitHeadHseTitle,
    unitHeadHseSig,
    documentationPhotos,
    wizardStep,
  });
  const draftFingerprint = eyeWashDraftFingerprint(buildDraftData());
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<EyeWashDraftData>({
    key: loadedDraftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: Boolean(unit) && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: buildDraftData,
    slim: slimEyeWashDraft,
    onSaved: (savedAt, photosDropped) => {
      const data = draftFlushRef.current.data;
      if (data) setSavedDraft({ savedAt, photosDropped, data });
    },
  });
  // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
  // berpindah unit/periode atau kartu ditutup sebelum jeda autosave.
  const draftFlushRef = useRef<{
    key: string;
    data: EyeWashDraftData | null;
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
      writeFormDraft(ctx.key, ctx.data, slimEyeWashDraft);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setWeeks(draft.weeks);
    setSaranRekomendasi(draft.saranRekomendasi);
    setKepalaUnitName(draft.kepalaUnitName);
    setKepalaUnitTitle(draft.kepalaUnitTitle);
    setKepalaUnitSig(draft.kepalaUnitSig);
    setUnitHeadHseName(draft.unitHeadHseName);
    setUnitHeadHseTitle(draft.unitHeadHseTitle);
    setUnitHeadHseSig(draft.unitHeadHseSig);
    setDocumentationPhotos(draft.documentationPhotos ?? []);
    setWizardStep(draft.wizardStep);
    setInitialFingerprint(eyeWashDraftFingerprint(draft));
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
    const mData = unit.inspections?.[selectedMonth];
    const nextWeeks: Record<EyeWashWeekKey, EyeWashWeekEntry> = {
      M1: { tanggal: '', checks: {} },
      M2: { tanggal: '', checks: {} },
      M3: { tanggal: '', checks: {} },
      M4: { tanggal: '', checks: {} },
    };
    for (const wk of EYE_WASH_WEEKS) {
      const existing = mData?.weeks?.[wk.key];
      const checks: Record<string, EyeWashWeekMark> = {};
      for (const item of EYE_WASH_CHECKLIST_ITEMS) {
        checks[item.key] = existing?.checks?.[item.key] || '';
      }
      nextWeeks[wk.key] = {
        tanggal: existing?.tanggal || '',
        checks,
        inspectorName: existing?.inspectorName || user.name,
      };
    }
    const nextData: EyeWashDraftData = {
      weeks: nextWeeks,
      saranRekomendasi: mData?.saranRekomendasi || '',
      kepalaUnitName: mData?.kepalaUnitRuanganName || '',
      kepalaUnitTitle: signerTitleOrDefault(
        mData?.kepalaUnitRuanganTitle,
        DEFAULT_KEPALA_UNIT_RUANGAN_TITLE
      ),
      kepalaUnitSig: mData?.kepalaUnitRuanganSignatureDataUrl || '',
      unitHeadHseName: mData?.unitHeadHseName || 'Dedi Handoko',
      unitHeadHseTitle: signerTitleOrDefault(
        mData?.unitHeadHseTitle,
        DEFAULT_UNIT_HEAD_HSE_TITLE
      ),
      unitHeadHseSig: mData?.unitHeadHseSignatureDataUrl || '',
      documentationPhotos: mData?.documentationPhotos ?? [],
      wizardStep: 1,
    };
    setWeeks(nextData.weeks);
    setSaranRekomendasi(nextData.saranRekomendasi);
    setKepalaUnitName(nextData.kepalaUnitName);
    setKepalaUnitTitle(nextData.kepalaUnitTitle);
    setKepalaUnitSig(nextData.kepalaUnitSig);
    setUnitHeadHseName(nextData.unitHeadHseName);
    setUnitHeadHseTitle(nextData.unitHeadHseTitle);
    setUnitHeadHseSig(nextData.unitHeadHseSig);
    setDocumentationPhotos(nextData.documentationPhotos);
    setNotice(null);
    setError(null);
    setWizardStep(1);
    const key = eyeWashDraftKey(unit.id, unitYear, selectedMonth);
    setLoadedDraftKey(key);
    const fp = eyeWashDraftFingerprint(nextData);
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existingDraft = readFormDraft<EyeWashDraftData>(key);
    if (existingDraft && eyeWashDraftFingerprint(existingDraft.data) !== fp) {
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
  }, [unit, selectedMonth, user.name]);

  if (!unit) return null;

  const toggleCell = (wkKey: EyeWashWeekKey, itemKey: string) => {
    setWeeks((prev) => {
      const curr = prev[wkKey].checks[itemKey] || '';
      const next = WEEK_MARK_CYCLE[(WEEK_MARK_CYCLE.indexOf(curr) + 1) % WEEK_MARK_CYCLE.length];
      return {
        ...prev,
        [wkKey]: {
          ...prev[wkKey],
          tanggal: prev[wkKey].tanggal || new Date().toISOString().slice(0, 10),
          checks: { ...prev[wkKey].checks, [itemKey]: next },
        },
      };
    });
  };

  const markWeekAllOk = (wkKey: EyeWashWeekKey) => {
    const allOk: Record<string, EyeWashWeekMark> = {};
    for (const item of EYE_WASH_CHECKLIST_ITEMS) {
      allOk[item.key] = 'V';
    }
    setWeeks((prev) => ({
      ...prev,
      [wkKey]: {
        tanggal: prev[wkKey].tanggal || new Date().toISOString().slice(0, 10),
        checks: allOk,
        inspectorName: user.name,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveInspection(unit.id, {
        month: selectedMonth,
        year: selectedYear,
        weeks,
        saranRekomendasi: saranRekomendasi.trim() || undefined,
        kepalaUnitRuanganName: kepalaUnitName.trim() || undefined,
        kepalaUnitRuanganTitle: signerTitleOrDefault(
          kepalaUnitTitle,
          DEFAULT_KEPALA_UNIT_RUANGAN_TITLE
        ),
        kepalaUnitRuanganSignatureDataUrl: kepalaUnitSig || undefined,
        unitHeadHseName: unitHeadHseName.trim() || 'Dedi Handoko',
        unitHeadHseTitle: signerTitleOrDefault(unitHeadHseTitle, DEFAULT_UNIT_HEAD_HSE_TITLE),
        unitHeadHseSignatureDataUrl: unitHeadHseSig || undefined,
        documentationPhotos,
      });
      clearFormDraft(loadedDraftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setInitialFingerprint(draftFingerprint);
      resetDraftTouched();
      setNotice(`Inspeksi ${unit.equipmentType} bulan ${APAR_MONTH_FULL_LABEL[selectedMonth]} ${selectedYear} tersimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan inspeksi.');
    } finally {
      setSaving(false);
    }
  };

  const cardInner = (
    <div
      className={
        inlineMode
          ? 'bg-white dark:bg-[#111C2E] border-2 border-[#00A651]/45 dark:border-emerald-700/60 rounded-2xl w-full shadow-lg flex flex-col overflow-hidden'
          : 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div
        className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 ${
          inlineMode ? 'bg-gradient-to-r from-[#003B73]/5 via-[#0054A6]/5 to-[#00A651]/10 dark:from-slate-900 dark:to-emerald-950/30' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {inlineMode && (
              <span className="px-2 py-0.5 rounded bg-[#00A651] text-white text-[10px] font-bold uppercase tracking-wide">
                Scan QR · Form Ceklis
              </span>
            )}
            <p className="text-[11px] font-mono font-semibold text-[#0054A6] dark:text-sky-400">
              {EYE_WASH_DOC_CODE} · {unit.nomor} · {unit.equipmentType}
            </p>
          </div>
          <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug mt-0.5">
            {EYE_WASH_DOC_TITLE} — {unit.unitArea}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenBarcodeLabel && (
            <button
              type="button"
              onClick={() => onOpenBarcodeLabel(unit)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Label QR</span>
            </button>
          )}
          {onExportCard && (
            <button
              type="button"
              onClick={() => onExportCard(unit, selectedMonth)}
              className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Pratinjau &amp; Export</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Ceklis Eye Wash"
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

        {/* Period Selector Strip: Tahun + Bulan Dropdowns (Weekly Checklist) */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 shrink-0 bg-slate-50/60 dark:bg-slate-900/40">
          <div className="flex items-center gap-2">
            <label
              htmlFor="eyewash-year-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
            >
              Tahun:
            </label>
            <select
              id="eyewash-year-select"
              value={selectedYear}
              onChange={(e) => {
                const yr = Number(e.target.value);
                flushCurrentDraft();
                setSelectedYear(yr);
                const carriedWeeks: Record<EyeWashWeekKey, EyeWashWeekEntry> = {
                  M1: { ...weeks.M1, tanggal: weeks.M1.tanggal ? replaceIsoDateYear(weeks.M1.tanggal, yr) : '' },
                  M2: { ...weeks.M2, tanggal: weeks.M2.tanggal ? replaceIsoDateYear(weeks.M2.tanggal, yr) : '' },
                  M3: { ...weeks.M3, tanggal: weeks.M3.tanggal ? replaceIsoDateYear(weeks.M3.tanggal, yr) : '' },
                  M4: { ...weeks.M4, tanggal: weeks.M4.tanggal ? replaceIsoDateYear(weeks.M4.tanggal, yr) : '' },
                };
                setWeeks(carriedWeeks);
                const key = eyeWashDraftKey(unit.id, yr, selectedMonth);
                setLoadedDraftKey(key);
                const fp = eyeWashDraftFingerprint({ ...buildDraftData(), weeks: carriedWeeks });
                setInitialFingerprint(fp);
                resetDraftTouched();
                const existingDraft = readFormDraft<EyeWashDraftData>(key);
                if (existingDraft && eyeWashDraftFingerprint(existingDraft.data) !== fp) {
                  setSavedDraft(existingDraft);
                  setDraftBannerVisible(true);
                } else {
                  if (existingDraft) clearFormDraft(key);
                  setSavedDraft(null);
                  setDraftBannerVisible(false);
                }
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

          <div className="flex items-center gap-2">
            <label
              htmlFor="eyewash-month-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
            >
              Bulan (Ceklis Mingguan):
            </label>
            <select
              id="eyewash-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value as AparMonthKey)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              {EYE_WASH_MONTHS.map((m) => {
                const hasData = Boolean(
                  unit.inspections?.[m]?.weeks && Object.keys(unit.inspections[m]!.weeks).length > 0
                );
                return (
                  <option key={m} value={m}>
                    {APAR_MONTH_FULL_LABEL[m]} {hasData ? '✓' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Body */}
        <div className={inlineMode ? 'p-5 space-y-4' : 'p-5 overflow-y-auto space-y-4'}>
          <ChecklistWizardStepHeader
            step={wizardStep}
            onSelectStep={setWizardStep}
            stepLabels={['Item Ceklis', 'Rekomendasi', 'Paraf & Simpan']}
          />

          {draftBannerVisible && savedDraft && (
            <DraftResumeBanner
              title="Draf Ceklis Eye Wash Belum Selesai"
              savedAt={savedDraft.savedAt}
              photosDropped={savedDraft.photosDropped}
              detail={`${unit.equipmentType} ${unit.nomor} · Bulan ${APAR_MONTH_FULL_LABEL[selectedMonth]} ${selectedYear}.`}
              onResume={resumeDraft}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

          {wizardStep === 1 && (
            <div className="space-y-4">
              {/* Header Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Unit / Area</span>
                  <span className="font-bold text-slate-900 dark:text-white">{unit.unitArea}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Bulan / Tahun</span>
                  <span className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    {APAR_MONTH_FULL_LABEL[selectedMonth]} {selectedYear}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Jenis &amp; Lokasi</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {unit.equipmentType} · {unit.lokasiDetail}
                  </span>
                </div>
              </div>

              {/* Weekly Checklist Table matching FRM/MHG/FGA/004-01 */}
              <div className="overflow-x-auto rounded-xl border border-[#B8D4EE] dark:border-slate-700 bg-[#F0F6FC] dark:bg-[#0D1A2D] shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#003B73] text-white">
                      <th className="py-3 px-3 text-center w-12 font-bold border-r border-white/15 sticky left-0 z-20 bg-[#003B73]">NO</th>
                      <th className="py-3 px-3.5 min-w-[180px] sm:min-w-[240px] font-bold border-r border-white/15 sticky left-12 z-20 bg-[#003B73] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.2)]">
                        KONDISI PEMERIKSAAN
                      </th>
                      {EYE_WASH_WEEKS.map((wk, idx) => (
                        <th
                          key={wk.key}
                          className={`py-2.5 px-2 text-center min-w-[118px] font-bold ${
                            idx < EYE_WASH_WEEKS.length - 1 ? 'border-r border-white/15' : ''
                          }`}
                        >
                          <div className="tracking-wide">{wk.label}</div>
                          <button
                            type="button"
                            onClick={() => markWeekAllOk(wk.key)}
                            className="mt-1.5 px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-white text-[10px] font-bold cursor-pointer shadow-xs"
                          >
                            Semua ✓
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C5DCF2] dark:divide-slate-700">
                    <tr className="bg-[#DCEBFA] dark:bg-slate-800/95">
                      <td
                        colSpan={2}
                        className="py-2.5 px-3.5 font-bold text-[#003B73] dark:text-sky-200 border-r border-[#C5DCF2] dark:border-slate-700"
                      >
                        Tanggal Pemeriksaan
                      </td>
                      {EYE_WASH_WEEKS.map((wk, idx) => (
                        <td
                          key={wk.key}
                          className={`py-2 px-2 ${
                            idx < EYE_WASH_WEEKS.length - 1
                              ? 'border-r border-[#C5DCF2] dark:border-slate-700'
                              : ''
                          }`}
                        >
                          <input
                            type="date"
                            aria-label={`Tanggal ${wk.label}`}
                            value={weeks[wk.key].tanggal}
                            onChange={(e) =>
                              setWeeks((prev) => ({
                                ...prev,
                                [wk.key]: { ...prev[wk.key], tanggal: e.target.value },
                              }))
                            }
                            className="w-full h-8 px-1.5 rounded-md border border-[#9EC2E6] dark:border-slate-600 bg-[#F8FBFF] dark:bg-slate-900 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100"
                          />
                        </td>
                      ))}
                    </tr>
                    {EYE_WASH_CHECKLIST_ITEMS.map((item, rowIdx) => (
                      <tr
                        key={item.key}
                        className={`${
                          rowIdx % 2 === 0
                            ? 'bg-[#F4F8FD] dark:bg-[#102038]'
                            : 'bg-[#E8F2FC] dark:bg-[#152842]'
                        } hover:bg-[#D8EAFB] dark:hover:bg-slate-800 transition-colors`}
                      >
                        <td className="py-3 px-3 text-center font-mono font-bold text-[#0054A6] dark:text-sky-300 border-r border-[#C5DCF2] dark:border-slate-700 tabular-nums sticky left-0 z-10 bg-inherit">
                          {item.no}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-slate-900 dark:text-slate-100 border-r border-[#C5DCF2] dark:border-slate-700 sticky left-12 z-10 bg-inherit shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                          {item.label}
                        </td>
                        {EYE_WASH_WEEKS.map((wk, colIdx) => {
                          const mark = weeks[wk.key].checks[item.key] || '';
                          return (
                            <td
                              key={wk.key}
                              onClick={() => toggleCell(wk.key, item.key)}
                              className={`py-2.5 px-2 text-center cursor-pointer ${
                                colIdx < EYE_WASH_WEEKS.length - 1
                                  ? 'border-r border-[#C5DCF2] dark:border-slate-700'
                                  : ''
                              }`}
                            >
                              <span
                                className={`inline-flex items-center justify-center w-10 h-8 rounded-md border font-bold text-xs transition-transform active:scale-95 ${weekMarkClass(mark)}`}
                              >
                                {mark === 'V' ? '✓' : mark === 'X' ? 'X' : '–'}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4">
              {/* Saran / Rekomendasi */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Saran / Rekomendasi ({selectedMonth} {unit.year}):
                </label>
                <textarea
                  rows={4}
                  value={saranRekomendasi}
                  onChange={(e) => setSaranRekomendasi(e.target.value)}
                  placeholder="Catat hasil flushing, perbaikan maintenance, atau rekomendasi..."
                  className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <p className="font-bold text-slate-800 dark:text-slate-100">Catatan Standar Pemeliharaan:</p>
                {EYE_WASH_NOTES.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <ChecklistDocumentationPhotos
              photos={documentationPhotos}
              onChange={setDocumentationPhotos}
            />
          )}

          {wizardStep === 3 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-white">Kepala Unit Ruangan</p>
                <input
                  type="text"
                  value={kepalaUnitName}
                  onChange={(e) => setKepalaUnitName(e.target.value)}
                  placeholder="Nama Kepala Unit Ruangan"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={kepalaUnitTitle}
                  onChange={(e) => setKepalaUnitTitle(e.target.value)}
                  placeholder="Jabatan (mis. Kepala Unit Ruangan)"
                  aria-label="Jabatan Kepala Unit Ruangan"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <DigitalSignatureField
                  label="TTD Digital Kepala Unit Ruangan"
                  signerName={kepalaUnitName || 'Kepala Unit Ruangan'}
                  value={kepalaUnitSig}
                  onChange={setKepalaUnitSig}
                  compact
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-white">Unit Head HSE</p>
                <input
                  type="text"
                  value={unitHeadHseName}
                  onChange={(e) => setUnitHeadHseName(e.target.value)}
                  placeholder="Dedi Handoko"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={unitHeadHseTitle}
                  onChange={(e) => setUnitHeadHseTitle(e.target.value)}
                  placeholder="Jabatan (mis. Unit Head HSE)"
                  aria-label="Jabatan Unit Head HSE"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <DigitalSignatureField
                  label="TTD Digital Unit Head HSE"
                  signerName={unitHeadHseName || 'Dedi Handoko'}
                  value={unitHeadHseSig}
                  onChange={setUnitHeadHseSig}
                  compact
                />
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
            nextStep2Label="Selanjutnya: Rekomendasi"
            saveLabel={`Simpan Inspeksi ${selectedMonth}`}
          />
        </div>
      </div>
  );

  const draftDiscardModal = (
    <ConfirmDeleteModal
      open={draftDiscardOpen}
      itemName="Draf ceklis Eye Wash yang belum selesai"
      itemDetail={`${unit.equipmentType} ${unit.nomor} · Bulan ${APAR_MONTH_FULL_LABEL[selectedMonth]} ${selectedYear}`}
      onCancel={() => setDraftDiscardOpen(false)}
      onConfirm={discardDraft}
    />
  );

  if (inlineMode) {
    return (
      <>
        {cardInner}
        {draftDiscardModal}
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspeksi ${unit.equipmentType} ${unit.nomor}`}
    >
      {cardInner}
      {draftDiscardModal}
    </div>
  );
}

export function EyeWashSection({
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
}: EyeWashSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | EyeWashEquipmentType>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nomor: string } | null>(null);
  const [deletingUnit, setDeletingUnit] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [qrUnitId, setQrUnitId] = useState<string | null>(null);
  const [batchQrOpen, setBatchQrOpen] = useState(false);
  const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
  const [inspectInlineMode, setInspectInlineMode] = useState(false);
  const [formModal, setFormModal] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingUnit, setEditingUnit] = useState<EyeWashUnit | null>(null);

  const [nomor, setNomor] = useState('');
  const [equipmentType, setEquipmentType] = useState<EyeWashEquipmentType>('Set Eye & Shower Emergency');
  const [lantai, setLantai] = useState('BASEMENT');
  const [unitArea, setUnitArea] = useState('');
  const [lokasiDetail, setLokasiDetail] = useState('');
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

  const summary = useMemo(() => computeEyeWashInspectionSummary(units), [units]);
  const setEmergencyCount = units.filter((u) => u.equipmentType === 'Set Eye & Shower Emergency').length;
  const eyeWashCount = units.filter((u) => u.equipmentType === 'Eye Wash').length;
  const bodyWasherCount = units.filter((u) => u.equipmentType === 'Body Washer').length;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      if (typeFilter !== 'ALL' && u.equipmentType !== typeFilter) return false;
      if (!q) return true;
      return `${u.nomor} ${u.equipmentType} ${u.lantai} ${u.unitArea} ${u.lokasiDetail} ${u.pic}`
        .toLowerCase()
        .includes(q);
    });
  }, [units, typeFilter, searchQuery]);

  // Saringan Tahun+Bulan daftar unit: tahun menyaring unit.year, bulan
  // berarti unit mempunyai inspeksi mingguan terisi pada bulan itu. Hanya
  // daftar yang terlihat yang dipersempit; ringkasan dan barcode batch
  // tetap memakai seluruh units.
  const [ymYear, setYmYear] = useState<string>('SEMUA');
  const [ymMonth, setYmMonth] = useState<string>('SEMUA');
  const ymYears = useMemo(() => buildYearOptions(units.map((u) => u.year)), [units]);
  const ymYearCounts = useMemo(() => countByYear(units, (u) => u.year ?? null), [units]);
  const visibleUnits = useMemo(
    () =>
      filtered.filter(
        (u) =>
          (ymYear === 'SEMUA' || u.year === Number(ymYear)) &&
          eyeWashHasFilledInspectionInMonth(u, ymMonth)
      ),
    [filtered, ymYear, ymMonth]
  );

  const qrUnit = qrUnitId ? units.find((u) => u.id === qrUnitId) ?? null : null;
  const inspectUnit = inspectUnitId ? units.find((u) => u.id === inspectUnitId) ?? null : null;

  const openCreate = () => {
    setEditingUnit(null);
    setEquipmentType('Eye Wash');
    setNomor(`EW-${String(eyeWashCount + 1).padStart(2, '0')}`);
    setLantai('BASEMENT');
    setUnitArea('');
    setLokasiDetail('');
    setPic('Dedi Handoko');
    setFormError(null);
    setFormModal('create');
  };

  const openEdit = (u: EyeWashUnit) => {
    setEditingUnit(u);
    setEquipmentType(u.equipmentType);
    setNomor(u.nomor);
    setLantai(u.lantai);
    setUnitArea(u.unitArea);
    setLokasiDetail(u.lokasiDetail);
    setPic(u.pic);
    setFormError(null);
    setFormModal('edit');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomor.trim() || !unitArea.trim()) {
      setFormError('Nomor unit dan Unit/Area penempatan wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        nomor: nomor.trim().toUpperCase(),
        equipmentType,
        lantai: lantai.trim().toUpperCase(),
        unitArea: unitArea.trim(),
        lokasiDetail: lokasiDetail.trim() || unitArea.trim(),
        pic: pic.trim() || 'Dedi Handoko',
      };
      if (formModal === 'edit' && editingUnit) {
        await onUpdateUnit(editingUnit.id, payload);
      } else {
        await onCreateUnit(payload);
      }
      setFormModal('closed');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data unit.');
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
          <EyeWashInspectionCardModal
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
            onExportCard={(u, month) =>
              onOpenPrintReport(buildEyeWashInspectionCardReport(u, month, user.name))
            }
          />
          <div className="flex items-center gap-2 pt-2">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Data Inventaris Eye Wash &amp; Emergency Shower
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Inventaris</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {setEmergencyCount} Set Eye &amp; Shower · {eyeWashCount} Eye Wash
            {bodyWasherCount > 0 ? ` · ${bodyWasherCount} Body Washer` : ''}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Persentase Diinspeksi</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 mt-1.5 tabular-nums">
            {summary.percentage}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {summary.inspectedCount} dari {summary.total} unit ({EYE_WASH_DOC_CODE})
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Temuan Kerusakan</p>
          <p
            className={`font-mono text-2xl sm:text-3xl font-bold mt-1.5 tabular-nums ${
              summary.issueCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#00A651] dark:text-emerald-400'
            }`}
          >
            {summary.issueCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.issueCount > 0 ? 'Segera koordinasi maintenance' : 'Aliran air & instalasi optimal'}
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
              <span>Tambah Unit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Inventory Table */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Inventaris &amp; Ceklis Mingguan Eye Wash / Body Washer
          </h3>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="inline-flex flex-wrap max-w-full rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900">
              {(
                [
                  'ALL',
                  'Set Eye & Shower Emergency',
                  'Eye Wash',
                  ...(bodyWasherCount > 0 ? (['Body Washer'] as const) : []),
                ] as const
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-[#0054A6] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t === 'ALL' ? `Semua (${units.length})` : t}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={units.length === 0}
              onClick={() => setBatchQrOpen(true)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
              <span>Export Semua Barcode ({units.length})</span>
            </button>
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode / area..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <YearMonthFilter
              idPrefix="eye-wash-unit"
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
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Kode &amp; Jenis</th>
                <th className="py-2.5 px-3">Unit / Area &amp; Lokasi</th>
                <th className="py-2.5 px-3">Lantai</th>
                <th className="py-2.5 px-3">Inspeksi Mingguan Terakhir</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleUnits.map((u) => {
                const latest = getEyeWashLatestInspection(u);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono font-bold px-2 py-0.5 rounded text-white ${
                            u.equipmentType === 'Eye Wash' ? 'bg-[#0284C7]' : 'bg-[#003B73]'
                          }`}
                        >
                          {u.nomor}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {u.equipmentType}
                        </span>
                      </div>
                      <span className="block font-mono text-[10px] text-slate-500 mt-1">
                        {getEyeWashBarcodeValue(u)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.unitArea}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.lokasiDetail}</p>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">{u.lantai}</td>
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
                            {latest.month} ({latest.filledWeeks}/4 minggu)
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum diinspeksi</span>
                      )}
                      <div className="mt-1">
                        <DataVerificationControl dataKind="eye-wash-unit" dataId={u.id} user={user} compact />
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
                          <QrCode className="w-3.5 h-3.5 text-[#0284C7]" />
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

      {/* Add / Edit Modal */}
      {formModal !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {formModal === 'create'
                  ? 'Tambah Unit Eye Wash / Body Washer'
                  : `Edit ${editingUnit?.nomor}`}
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
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Peralatan
                  </label>
                  <select
                    value={equipmentType}
                    onChange={(e) => setEquipmentType(e.target.value as EyeWashEquipmentType)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Set Eye & Shower Emergency">Set Eye &amp; Shower Emergency</option>
                    <option value="Eye Wash">Eye Wash</option>
                    <option value="Body Washer">Body Washer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Unit
                  </label>
                  <input
                    type="text"
                    required
                    value={nomor}
                    onChange={(e) => setNomor(e.target.value)}
                    placeholder="EW-B-05 / BW-B-04"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Unit / Area
                  </label>
                  <input
                    type="text"
                    required
                    value={unitArea}
                    onChange={(e) => setUnitArea(e.target.value)}
                    placeholder="Contoh: Netralisir"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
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
                    placeholder="BASEMENT"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Detail Lokasi Penempatan
                </label>
                <input
                  type="text"
                  value={lokasiDetail}
                  onChange={(e) => setLokasiDetail(e.target.value)}
                  placeholder="Contoh: Ruang Netralisir IPAL Basement"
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

      <EyeWashBarcodeLabelModal
        unit={qrUnit}
        onClose={() => setQrUnitId(null)}
        onOpenInspectionCard={(u) => setInspectUnitId(u.id)}
      />

      <BatchBarcodeExportModal
        open={batchQrOpen}
        themeKey="eye_wash"
        categoryLabel="Eye Wash & Body Washer"
        fileSlug="eye-wash-body-washer"
        items={units.map<BatchBarcodeCardItem>((u) => ({
          id: u.id,
          equipmentCategoryTitle: u.equipmentType.toUpperCase(),
          headerBadge: EYE_WASH_DOC_CODE,
          unitCode: u.nomor,
          unitPrimaryLocation: u.unitArea,
          unitSubLocation: u.lantai,
          barcodeValue: getEyeWashBarcodeValue(u),
          metadataItems: [
            { label: 'Jenis Alat', value: u.equipmentType },
            { label: 'Area / Lantai', value: u.lantai },
            { label: 'Lokasi Detail', value: u.lokasiDetail },
            { label: 'PIC / PJ', value: u.pic || 'Dedi Handoko' },
          ],
        }))}
        onClose={() => setBatchQrOpen(false)}
      />

      {!showInlineChecklist && (
        <EyeWashInspectionCardModal
          unit={inspectUnit}
          user={user}
          onClose={() => setInspectUnitId(null)}
          onSaveInspection={onSaveInspection}
          onOpenBarcodeLabel={(u) => {
            setInspectUnitId(null);
            setQrUnitId(u.id);
          }}
          onExportCard={(u, month) =>
            onOpenPrintReport(buildEyeWashInspectionCardReport(u, month, user.name))
          }
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? `Eye Wash ${deleteTarget.nomor}` : ''}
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
