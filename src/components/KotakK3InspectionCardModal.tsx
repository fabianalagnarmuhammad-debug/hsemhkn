import { ChecklistVerificationPanel } from './ChecklistVerificationPanel';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Package,
  Printer,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import type {
  AparMonthKey,
  ChecklistDocumentationPhoto,
  KotakK3CheckMark,
  KotakK3Unit,
  SessionUser,
} from '../types/hse';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  KOTAK_K3_CHECKLIST_NOTES,
  KOTAK_K3_CHECKLIST_TITLE,
  KOTAK_K3_EQUIPMENT_LIST_TITLE,
  KOTAK_K3_MONTHS,
  KOTAK_K3_STANDARD_EQUIPMENT_LIST,
  getKotakK3BarcodeValue,
  type KotakK3StandardEquipmentItem,
} from '../utils/kotakK3Barcode';
import { pushAppToast } from '../utils/toastBus';
import {
  DEFAULT_KOTAK_K3_INSPECTOR_TITLE,
  signerLabel,
  signerTitleOrDefault,
} from '../utils/signerTitles';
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

export interface KotakK3InspectionSavePayload {
  month: AparMonthKey;
  year: number;
  tanggalInspeksi: string;
  itemChecks: Record<string, KotakK3CheckMark>;
  paraf: string;
  inspectorName: string;
  inspectorTitle?: string;
  signatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
}

interface KotakK3InspectionCardModalProps {
  unit: KotakK3Unit | null;
  user: SessionUser;
  inlineMode?: boolean;
  onClose: () => void;
  onSaveInspection: (unitId: string, payload: KotakK3InspectionSavePayload) => Promise<void>;
  onOpenBarcodeLabel?: (unit: KotakK3Unit) => void;
  onExportCard?: (unit: KotakK3Unit) => void;
}

function getCurrentMonthKey(): AparMonthKey {
  const idx = new Date().getMonth();
  return KOTAK_K3_MONTHS[idx] || 'Nov';
}

function EquipmentSvgIcon({ item }: { item: KotakK3StandardEquipmentItem }) {
  if (item.iconType === 'helmet') {
    const isWhite = item.colorHex.toUpperCase() === '#E2E8F0';
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path
          d="M9 29C9 19.6 15.7 13 24 13C32.3 13 39 19.6 39 29H9Z"
          fill={isWhite ? '#F8FAFC' : item.colorHex}
          stroke={isWhite ? '#64748B' : '#0F172A'}
          strokeWidth="2"
        />
        <rect
          x="21"
          y="11"
          width="6"
          height="14"
          rx="2"
          fill={isWhite ? '#E2E8F0' : item.colorHex}
          stroke={isWhite ? '#64748B' : '#0F172A'}
          strokeWidth="1.6"
        />
        <path
          d="M5 30C5 28.9 5.9 28 7 28H41C42.1 28 43 28.9 43 30C43 31.7 41.7 33 40 33H8C6.3 33 5 31.7 5 30Z"
          fill={isWhite ? '#CBD5E1' : item.colorHex}
          stroke={isWhite ? '#475569' : '#0F172A'}
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  if (item.iconType === 'fire_blanket') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <rect x="11" y="7" width="26" height="34" rx="4" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
        <rect x="15" y="13" width="18" height="10" rx="2" fill="#FFFFFF" />
        <text x="24" y="20.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#DC2626">
          FIRE
        </text>
        <path d="M18 30V38M30 30V38" stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.iconType === 'flashlight') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path d="M9 21H27L35 15V33L27 27H9V21Z" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
        <rect x="35" y="15" width="4" height="18" rx="1.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
        <circle cx="17" cy="24" r="2" fill="#38BDF8" />
      </svg>
    );
  }
  if (item.iconType === 'axe') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path d="M22 14L26 14L25 41H21L22 14Z" fill="#B45309" stroke="#451A03" strokeWidth="1.8" />
        <path
          d="M12 12C15 10 21 11 26 11L36 14L29 22L22 19C17 19 14 21 12 22V12Z"
          fill="#DC2626"
          stroke="#7F1D1D"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
      <ellipse cx="24" cy="25" rx="12" ry="10" fill="#64748B" stroke="#1E293B" strokeWidth="2" />
      <circle cx="15" cy="26" r="5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
      <circle cx="33" cy="26" r="5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
      <path d="M13 18C16 12 32 12 35 18" fill="none" stroke="#334155" strokeWidth="2" />
    </svg>
  );
}

const MARK_CYCLE: KotakK3CheckMark[] = ['B', 'R', 'T/A', ''];

function markBadgeClass(mark?: KotakK3CheckMark): string {
  if (mark === 'B') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700';
  }
  if (mark === 'R') {
    return 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-700';
  }
  if (mark === 'T/A') {
    return 'bg-slate-200/80 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
  }
  return 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-700';
}

// ===== Draf otomatis ceklis Kotak K3 (localStorage) =====
// Isian kartu pemeriksaan (jawaban per item, paraf/nama dan jabatan
// pemeriksa, tanda tangan digital, catatan) tersimpan otomatis per unit +
// tahun + bulan agar pengisian di lapangan dapat dilanjutkan persis seperti
// terakhir bila pengguna keluar dari web app di tengah pengisian. Draf
// terhapus setelah kartu berhasil disimpan; kunci ceklis tanggal 1 dan
// koreksi Admin tidak berubah.
interface KotakK3DraftData {
  tanggalInspeksi: string;
  itemChecks: Record<string, KotakK3CheckMark>;
  paraf: string;
  inspectorTitle: string;
  signatureDataUrl: string;
  documentationPhotos: ChecklistDocumentationPhoto[];
  catatan: string;
  wizardStep: ChecklistWizardStep;
}

function kotakK3DraftKey(unitId: string, year: number, month: AparMonthKey): string {
  return `mhkn_hse_ceklis_kotak_k3_draft_v1:${unitId}:${year}:${month}`;
}

function kotakK3DraftFingerprint(data: KotakK3DraftData): string {
  return JSON.stringify({
    tanggalInspeksi: data.tanggalInspeksi,
    itemChecks: data.itemChecks,
    paraf: data.paraf,
    inspectorTitle: data.inspectorTitle,
    signatureDataUrl: data.signatureDataUrl,
    documentationPhotos: (data.documentationPhotos ?? []).map((ph) => ph.id),
    catatan: data.catatan,
  });
}

function slimKotakK3Draft(data: KotakK3DraftData): KotakK3DraftData {
  return { ...data, signatureDataUrl: '', documentationPhotos: [] };
}

export function KotakK3InspectionCardModal({
  unit,
  user,
  inlineMode = false,
  onClose,
  onSaveInspection,
  onOpenBarcodeLabel,
  onExportCard,
}: KotakK3InspectionCardModalProps) {
  const [activeTab, setActiveTab] = useState<'card' | 'equipment_list'>('card');
  const [selectedYear, setSelectedYear] = useState<number>(() => unit?.year || new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(getCurrentMonthKey);
  const [wizardStep, setWizardStep] = useState<ChecklistWizardStep>(1);
  const [tanggalInspeksi, setTanggalInspeksi] = useState(() => new Date().toISOString().slice(0, 10));
  const [itemChecks, setItemChecks] = useState<Record<string, KotakK3CheckMark>>({});
  const [paraf, setParaf] = useState(user.name);
  const [inspectorTitle, setInspectorTitle] = useState(DEFAULT_KOTAK_K3_INSPECTOR_TITLE);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [catatan, setCatatan] = useState('');
  const [documentationPhotos, setDocumentationPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Draf otomatis ceklis Kotak K3 berjalan (per unit + tahun + bulan)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<KotakK3DraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_kotak_k3_draft_v1:none');

  const buildDraftData = (): KotakK3DraftData => ({
    tanggalInspeksi,
    itemChecks,
    paraf,
    inspectorTitle,
    signatureDataUrl,
    documentationPhotos,
    catatan,
    wizardStep,
  });
  const draftFingerprint = kotakK3DraftFingerprint(buildDraftData());
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<KotakK3DraftData>({
    key: loadedDraftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: Boolean(unit) && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: buildDraftData,
    slim: slimKotakK3Draft,
    onSaved: (savedAt, photosDropped) => {
      const data = draftFlushRef.current.data;
      if (data) setSavedDraft({ savedAt, photosDropped, data });
    },
  });
  // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
  // berpindah unit/periode atau kartu ditutup sebelum jeda autosave.
  const draftFlushRef = useRef<{
    key: string;
    data: KotakK3DraftData | null;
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
      writeFormDraft(ctx.key, ctx.data, slimKotakK3Draft);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setTanggalInspeksi(draft.tanggalInspeksi);
    setItemChecks(draft.itemChecks);
    setParaf(draft.paraf);
    setInspectorTitle(draft.inspectorTitle);
    setSignatureDataUrl(draft.signatureDataUrl);
    setDocumentationPhotos(draft.documentationPhotos ?? []);
    setCatatan(draft.catatan);
    setWizardStep(draft.wizardStep);
    setActiveTab('card');
    setInitialFingerprint(kotakK3DraftFingerprint(draft));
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
    const nextChecks: Record<string, KotakK3CheckMark> = {};
    for (const item of KOTAK_K3_STANDARD_EQUIPMENT_LIST) {
      nextChecks[item.key] = existing?.itemChecks?.[item.key] || '';
    }
    const nextData: KotakK3DraftData = {
      tanggalInspeksi: existing?.tanggalInspeksi || new Date().toISOString().slice(0, 10),
      itemChecks: nextChecks,
      paraf: existing?.paraf || user.name,
      inspectorTitle: signerTitleOrDefault(
        existing?.inspectorTitle,
        DEFAULT_KOTAK_K3_INSPECTOR_TITLE
      ),
      signatureDataUrl: existing?.signatureDataUrl || '',
      documentationPhotos: existing?.documentationPhotos ?? [],
      catatan: existing?.catatan || '',
      wizardStep: 1,
    };
    setItemChecks(nextData.itemChecks);
    setTanggalInspeksi(nextData.tanggalInspeksi);
    setParaf(nextData.paraf);
    setInspectorTitle(nextData.inspectorTitle);
    setSignatureDataUrl(nextData.signatureDataUrl);
    setDocumentationPhotos(nextData.documentationPhotos);
    setCatatan(nextData.catatan);
    setNotice(null);
    setError(null);
    setSavedFlash(false);
    setWizardStep(1);
    const key = kotakK3DraftKey(unit.id, unitYear, selectedMonth);
    setLoadedDraftKey(key);
    const fp = kotakK3DraftFingerprint(nextData);
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existingDraft = readFormDraft<KotakK3DraftData>(key);
    if (existingDraft && kotakK3DraftFingerprint(existingDraft.data) !== fp) {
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
  const monthlyPeriodKey = monthlyCorrectionKey('kotak-k3', selectedYear, monthlyMonthIndex);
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
    'kotak-k3',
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
      'kotak-k3',
      selectedYear,
      monthlyMonthIndex,
      correctionSession.reason
    );
    setMonthlyCorrectionsMap(result.monthlyChecklistCorrections);
    return true;
  };

  if (!unit) return null;

  const barcodeValue = getKotakK3BarcodeValue(unit);

  const handleCycleMark = (key: string) => {
    if (monthlyLocked) return;
    setItemChecks((prev) => {
      const curr = prev[key] || '';
      const next = MARK_CYCLE[(MARK_CYCLE.indexOf(curr) + 1) % MARK_CYCLE.length];
      return { ...prev, [key]: next };
    });
  };

  const handleSetMark = (key: string, mark: KotakK3CheckMark) => {
    if (monthlyLocked) return;
    setItemChecks((prev) => ({
      ...prev,
      [key]: prev[key] === mark ? '' : mark,
    }));
  };

  const handleMarkAllBaik = () => {
    if (monthlyLocked) return;
    const allB: Record<string, KotakK3CheckMark> = {};
    for (const item of KOTAK_K3_STANDARD_EQUIPMENT_LIST) {
      allB[item.key] = 'B';
    }
    setItemChecks(allB);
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
        tanggalInspeksi,
        itemChecks,
        paraf: paraf.trim() || user.name,
        inspectorName: user.name,
        inspectorTitle: signerTitleOrDefault(
          inspectorTitle,
          DEFAULT_KOTAK_K3_INSPECTOR_TITLE
        ),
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
        `Kartu pemeriksaan Kotak Emergency ${unit.nomor} (${selectedMonth}) berhasil tersimpan.${correctionRecorded ? ' Tercatat sebagai koreksi Admin HSE.' : ''}`
      );
      setSavedFlash(true);
      pushAppToast({
        tone: 'success',
        title: `Ceklis Kotak Emergency ${unit.nomor} tersimpan`,
        message: `Pemeriksaan bulan ${selectedMonth} (${unit.lantai} · ${unit.posisi}) telah diperbarui.`,
      });
      window.setTimeout(() => setSavedFlash(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kartu pemeriksaan.');
    } finally {
      setSaving(false);
    }
  };

  const filledItemCount = KOTAK_K3_STANDARD_EQUIPMENT_LIST.filter(
    (item) => Boolean(itemChecks[item.key])
  ).length;

  const cardContent = (
    <div
      className={
        inlineMode
          ? 'bg-white dark:bg-[#111C2E] border-2 border-[#00A651]/45 dark:border-emerald-700/60 rounded-2xl w-full shadow-lg flex flex-col overflow-hidden'
          : 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div
        className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 ${
          inlineMode ? 'bg-gradient-to-r from-[#003B73]/8 via-[#0054A6]/8 to-[#00A651]/8 dark:from-slate-900 dark:to-emerald-950/30' : ''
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
              {KOTAK_K3_CHECKLIST_DOC_CODE} · {unit.nomor} · {barcodeValue}
            </p>
          </div>
          <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug mt-0.5">
            {KOTAK_K3_CHECKLIST_TITLE} — {unit.lantai} · {unit.posisi}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenBarcodeLabel && (
            <button
              type="button"
              onClick={() => onOpenBarcodeLabel(unit)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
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
            aria-label="Tutup Kartu Pemeriksaan Emergency Box"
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

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('card')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'card'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Kartu Pemeriksaan Bulanan (1–12)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('equipment_list')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'equipment_list'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Daftar Isi Standar Emergency Box (9 Item)</span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            PIC: {unit.pic || 'Dedi Handoko'} · Tahun {unit.year || 2026}
          </span>
        </div>

        {/* Body */}
        <div className={inlineMode ? 'p-5 space-y-5' : 'p-5 overflow-y-auto space-y-5'}>
          {activeTab === 'equipment_list' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/30 border border-[#B8D4EE] dark:border-sky-800/70">
                <h4 className="font-display font-bold text-sm text-[#003B73] dark:text-sky-200">
                  {KOTAK_K3_EQUIPMENT_LIST_TITLE}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Standar kelengkapan resmi 9 item peralatan tanggap darurat yang wajib tersedia pada
                  setiap Kotak Emergency (Emergency Box) sesuai {KOTAK_K3_CHECKLIST_DOC_CODE}.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => {
                  const latestMark = itemChecks[item.key];
                  return (
                    <div
                      key={item.key}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-start gap-3"
                    >
                      <EquipmentSvgIcon item={item} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#0054A6] dark:text-sky-400">
                            #{item.no} · {item.unitLabel}
                          </span>
                          {latestMark && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${markBadgeClass(latestMark)}`}
                            >
                              {latestMark}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {item.cardLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {item.roleNote}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Metadata Bar matching official KARTU PEMERIKSAAN EMERGENCY BOX */}
              <div
                className={`grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 ${
                  inlineMode ? 'order-2' : 'order-1'
                }`}
              >
                <div className="min-w-0">
                  <span className="text-slate-500 dark:text-slate-400 block">Nomor</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{unit.nomor}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-500 dark:text-slate-400 block">Lokasi</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {unit.lantai} · {unit.posisi}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-500 dark:text-slate-400 block">PIC</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {unit.pic || 'Dedi Handoko'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-500 dark:text-slate-400 block">Kode QR Barcode</span>
                  <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400 truncate block">
                    {barcodeValue}
                  </span>
                </div>
              </div>

              {/* Official 12-Month Matrix matching MHKN/K3/030/2025-00 */}
              <div className={`space-y-4 ${inlineMode ? 'order-3' : 'order-2'}`}>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#003B73] text-white">
                      <th rowSpan={2} className="py-2 px-3 font-semibold min-w-[155px] border-r border-white/15 align-middle sticky left-0 z-20 bg-[#003B73]">
                        ITEM CHECK
                      </th>
                      <th rowSpan={2} className="py-2 px-2 text-center font-semibold whitespace-nowrap border-r border-white/15 align-middle">
                        JUMLAH
                      </th>
                      <th colSpan={12} className="py-1.5 px-2 text-center font-semibold border-b border-r border-white/15 tracking-wide">
                        KONDISI PER BULAN
                      </th>
                      <th rowSpan={2} className="py-2 px-2.5 text-center font-semibold whitespace-nowrap align-middle min-w-[96px]">
                        Ket.
                      </th>
                    </tr>
                    <tr className="bg-[#004A8F] text-white">
                      {KOTAK_K3_MONTHS.map((m, idx) => (
                        <th
                          key={m}
                          onClick={() => setSelectedMonth(m)}
                          className={`py-1.5 px-1 text-center font-mono cursor-pointer transition-colors border-r border-white/10 ${
                            selectedMonth === m
                              ? 'bg-[#00A651] text-white'
                              : 'hover:bg-[#0054A6]'
                          }`}
                          title={`Pilih bulan ${m} (${idx + 1})`}
                        >
                          <div>{idx + 1}</div>
                          <div className="text-[9px] font-sans opacity-80">{m}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => {
                      const activeMark = itemChecks[item.key] || '';
                      const ketLabel =
                        activeMark === 'R'
                          ? 'Rusak'
                          : activeMark === 'T/A'
                            ? 'Tidak Ada'
                            : activeMark === 'B'
                              ? 'Baik'
                              : '–';
                      return (
                        <tr
                          key={item.key}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100 border-r border-slate-100 dark:border-slate-800 sticky left-0 z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                            {item.cardLabel}
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                            {item.unitLabel}
                          </td>
                          {KOTAK_K3_MONTHS.map((m) => {
                            const mark =
                              m === selectedMonth
                                ? itemChecks[item.key] || ''
                                : unit.inspections?.[m]?.itemChecks?.[item.key] || '';
                            return (
                              <td
                                key={m}
                                onClick={() => {
                                  if (m === selectedMonth) {
                                    handleCycleMark(item.key);
                                  } else {
                                    setSelectedMonth(m);
                                  }
                                }}
                                className={`py-1.5 px-1 text-center border-r border-slate-100/70 dark:border-slate-800/70 ${
                                  monthlyLocked && m === selectedMonth
                                    ? 'cursor-default'
                                    : 'cursor-pointer'
                                } ${m === selectedMonth ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''}`}
                              >
                                <span
                                  className={`inline-flex items-center justify-center min-w-[26px] h-6 rounded border font-mono text-[11px] font-bold ${markBadgeClass(mark)}`}
                                >
                                  {mark || '–'}
                                </span>
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-2 text-center text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {ketLabel}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-50 dark:bg-slate-900/70">
                      <td colSpan={2} className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800">
                        Paraf
                      </td>
                      {KOTAK_K3_MONTHS.map((m) => {
                        const entry = unit.inspections?.[m];
                        return (
                          <td
                            key={m}
                            onClick={() => setSelectedMonth(m)}
                            title={
                              entry?.paraf || entry?.inspectorName
                                ? `Pemeriksa: ${signerLabel(
                                    entry?.inspectorName || entry?.paraf,
                                    entry?.inspectorTitle,
                                    DEFAULT_KOTAK_K3_INSPECTOR_TITLE
                                  )}`
                                : undefined
                            }
                            className="py-1.5 px-1 text-center cursor-pointer border-r border-slate-100/70 dark:border-slate-800/70"
                          >
                            {entry?.signatureDataUrl ? (
                              <SignatureImageOrText
                                value={entry.signatureDataUrl}
                                alt={`Paraf ${m}`}
                                className="h-6 w-auto max-w-[34px] mx-auto object-contain"
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                {entry?.paraf ? entry.paraf.slice(0, 4) : '–'}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[110px]" title={catatan || undefined}>
                        {catatan || '–'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Official Color-Coded Legend Strip matching physical card */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-center text-slate-600 dark:text-slate-300">
                  Keterangan Tanda Cek :
                </p>
                <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-center">
                  <div className="py-1.5 px-2 bg-[#4D9A3A] text-white">B = Baik</div>
                  <div className="py-1.5 px-2 bg-[#D14B4B] text-white">R = Rusak</div>
                  <div className="py-1.5 px-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100">
                    T/A = Tidak Ada
                  </div>
                </div>
              </div>
              </div>

              {/* APAR-Style Fast Interactive Monthly Inspection Editor */}
              <div
                className={`p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-4 ${
                  inlineMode ? 'order-1' : 'order-3'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Input Ceklis Bulan {selectedMonth} {selectedYear}{' '}
                      <span className="font-mono text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                        ({filledItemCount}/{KOTAK_K3_STANDARD_EQUIPMENT_LIST.length} item)
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Isi ceklis per langkah tanpa scroll panjang: Item Ceklis → Tanggal &amp; Catatan → Paraf &amp; Simpan.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor="kotakk3-year-select"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Tahun:
                      </label>
                      <select
                        id="kotakk3-year-select"
                        value={selectedYear}
                        onChange={(e) => {
                          const yr = Number(e.target.value);
                          setSelectedYear(yr);
                          setTanggalInspeksi((prev) => replaceIsoDateYear(prev, yr));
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
                    {wizardStep === 1 && (
                      <button
                        type="button"
                        onClick={handleMarkAllBaik}
                        disabled={monthlyLocked}
                        className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Semua Baik (B)</span>
                      </button>
                    )}
                  </div>
                </div>

                <ChecklistWizardStepHeader
                  step={wizardStep}
                  onSelectStep={setWizardStep}
                  stepLabels={['Item Ceklis', 'Tanggal & Catatan', 'Paraf & Simpan']}
                />

                {draftBannerVisible && savedDraft && (
                  <DraftResumeBanner
                    title="Draf Ceklis Kotak K3 Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    photosDropped={savedDraft.photosDropped}
                    detail={`Kotak K3 ${unit.nomor} · Bulan ${selectedMonth} ${selectedYear}.`}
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
                  formId="kotak-k3"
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
                  formId="kotak-k3"
                  year={selectedYear}
                  monthIndex={monthlyMonthIndex}
                  user={user}
                />


                {wizardStep === 1 && (
                  <div className="space-y-3">
                    {/* Quick Month Selector */}
                    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                      {KOTAK_K3_MONTHS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          title={
                            getMonthlyPeriodLockState(selectedYear, aparMonthKeyToIndex(m)).locked &&
                            !isMonthlyEntryFilled(unit.inspections?.[m])
                              ? `${m} ${selectedYear}: ${MONTHLY_NOT_FILLED_LABEL}`
                              : undefined
                          }
                          onClick={() => setSelectedMonth(m)}
                          className={`h-7 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            selectedMonth === m
                              ? 'bg-[#0054A6] text-white border-[#0054A6]'
                              : unit.inspections?.[m]
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    {/* Fast 9-Item Tactile B / R / T-A Selector Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => {
                        const currentMark = itemChecks[item.key] || '';
                        return (
                          <div
                            key={item.key}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {item.no}. {item.cardLabel}
                              </p>
                              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                Standar: {item.unitLabel}
                              </p>
                            </div>
                            <div className="inline-flex items-center gap-1 shrink-0">
                              {(['B', 'R', 'T/A'] as const).map((option) => {
                                const selected = currentMark === option;
                                const activeStyle =
                                  option === 'B'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : option === 'R'
                                      ? 'bg-red-600 text-white border-red-600'
                                      : 'bg-slate-600 text-white border-slate-600';
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    disabled={monthlyLocked}
                                    onClick={() => handleSetMark(item.key, option)}
                                    className={`h-7 min-w-[30px] px-1.5 rounded-md border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                                      selected
                                        ? activeStyle
                                        : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]'
                                    }`}
                                  >
                                    {option}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Tanggal Pemeriksaan
                        </label>
                        <input
                          type="date"
                          disabled={monthlyLocked}
                          value={monthlyEmptyLocked ? '' : tanggalInspeksi}
                          onChange={(e) => setTanggalInspeksi(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Keterangan / Temuan (Ket.)
                        </label>
                        <input
                          type="text"
                          disabled={monthlyLocked}
                          value={catatan}
                          onChange={(e) => setCatatan(e.target.value)}
                          placeholder="Catatan kondisi item atau temuan..."
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5 rounded-lg bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 p-3">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">Notes:</p>
                      {KOTAK_K3_CHECKLIST_NOTES.map((n, i) => (
                        <p key={i}>
                          {i + 1}. {n}
                        </p>
                      ))}
                      <p className="font-mono text-[10px] text-slate-400 pt-0.5">
                        {KOTAK_K3_CHECKLIST_DOC_CODE}
                      </p>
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
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nama / Inisial Pemeriksa
                      </label>
                      <input
                        type="text"
                        disabled={monthlyLocked}
                        value={monthlyEmptyLocked ? '' : paraf}
                        onChange={(e) => setParaf(e.target.value)}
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
                        value={monthlyEmptyLocked ? '' : inspectorTitle}
                        onChange={(e) => setInspectorTitle(e.target.value)}
                        placeholder={DEFAULT_KOTAK_K3_INSPECTOR_TITLE}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <DigitalSignatureField
                      label={`Tanda Tangan / Paraf Digital Pemeriksa (${selectedMonth})`}
                      signerName={paraf || user.name}
                      value={signatureDataUrl}
                      onChange={(value) => {
                        if (!monthlyLocked) setSignatureDataUrl(value);
                      }}
                      disabled={monthlyLocked}
                      compact
                    />
                  </div>
                )}

                {error && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>
                )}
                {notice && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {notice}
                  </p>
                )}

                <ChecklistWizardFooter
                  step={wizardStep}
                  onPrev={() => setWizardStep((prev) => (prev === 3 ? 2 : 1))}
                  onNext={() => setWizardStep((prev) => (prev === 1 ? 2 : 3))}
                  onSave={handleSave}
                  saving={saving}
                  saveDisabled={monthlyLocked}
                  nextStep2Label="Selanjutnya: Tanggal & Catatan"
                  saveLabel={savedFlash ? 'Tersimpan!' : `Simpan Inspeksi ${selectedMonth}`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
  );

  const draftDiscardModal = (
    <ConfirmDeleteModal
      open={draftDiscardOpen}
      itemName="Draf ceklis Kotak K3 yang belum selesai"
      itemDetail={`Kotak K3 ${unit.nomor} · Bulan ${selectedMonth} ${selectedYear}`}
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
      aria-label={`Kartu Pemeriksaan Emergency Box ${unit.nomor}`}
    >
      {cardContent}
      {draftDiscardModal}
    </div>
  );
}
