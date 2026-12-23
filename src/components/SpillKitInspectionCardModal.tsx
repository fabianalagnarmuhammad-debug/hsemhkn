import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  Barcode,
  Check,
  CheckCircle2,
  FileDown,
  RotateCcw,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
  SPILL_KIT_CARD_DOC_CODE,
  computeSpillKitWeeklyCardSummary,
  createSpillKitWeeklyCardData,
  spillKitCardToChecklistItems,
} from '../data/inventoryConfig';
import type {
  HseRecord,
  RecordStatus,
  SessionUser,
  SpillKitWeekMark,
  SpillKitWeeklyCardData,
} from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import { buildSpillKitWeeklyCardReport } from '../utils/exportHelpers';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';
import { DEFAULT_INSPECTOR_TITLE } from '../utils/signerTitles';
import {
  CHECKLIST_MONTH_NAMES_ID,
  getDynamicChecklistYears,
  parseMonthYearId,
} from '../utils/checklistPeriod';
import {
  ChecklistWizardFooter,
  ChecklistWizardStepHeader,
  type ChecklistWizardStep,
} from './ChecklistWizardNav';

interface SpillKitInspectionCardModalProps {
  spillKitRecord: HseRecord | null;
  existingLatestCard?: SpillKitWeeklyCardData;
  user: SessionUser;
  inlineMode?: boolean;
  onClose: () => void;
  onSaveCard: (payload: Record<string, unknown>) => Promise<void> | void;
  onOpenPrintReport: (doc: PrintableReportData) => void;
  onOpenBarcodeLabel?: (record: HseRecord) => void;
}

type WeekField = 'week1' | 'week2' | 'week3' | 'week4';

const WEEK_COLUMNS: Array<{ key: WeekField; label: string; short: string }> = [
  { key: 'week1', label: 'MINGGU KE 1', short: 'M1' },
  { key: 'week2', label: 'MINGGU KE 2', short: 'M2' },
  { key: 'week3', label: 'MINGGU KE 3', short: 'M3' },
  { key: 'week4', label: 'MINGGU KE 4', short: 'M4' },
];

// ===== Draf otomatis kartu pemeriksaan Spill Kit (localStorage) =====
// Isian kartu mingguan (jawaban ADA/TIDAK per item M1–M4, tanggal dan nama
// pemeriksa per minggu, saran/rekomendasi) tersimpan otomatis per unit
// Spill Kit agar pengisian di lapangan dapat dilanjutkan persis seperti
// terakhir bila pengguna keluar dari web app di tengah pengisian. Periode
// kartu (bulan/tahun) ikut tersimpan di dalam draf. Draf terhapus setelah
// kartu berhasil disimpan.
interface SpillKitDraftData {
  card: SpillKitWeeklyCardData;
  wizardStep: ChecklistWizardStep;
}

function spillKitDraftKey(recordId: string): string {
  return `mhkn_hse_ceklis_spillkit_kartu_draft_v1:${recordId}`;
}

export function SpillKitInspectionCardModal({
  spillKitRecord,
  existingLatestCard,
  user,
  inlineMode = false,
  onClose,
  onSaveCard,
  onOpenPrintReport,
  onOpenBarcodeLabel,
}: SpillKitInspectionCardModalProps) {
  const [card, setCard] = useState<SpillKitWeeklyCardData>(() =>
    createSpillKitWeeklyCardData({
      unitArea: spillKitRecord?.location || '',
      defaultWeek1: 'ADA',
      inspectorName: user.name,
    })
  );
  const [wizardStep, setWizardStep] = useState<ChecklistWizardStep>(1);
  const [saving, setSaving] = useState(false);
  // Draf otomatis kartu Spill Kit berjalan (per unit)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<SpillKitDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_spillkit_kartu_draft_v1:none');

  const draftFingerprint = useMemo(() => JSON.stringify(card), [card]);
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<SpillKitDraftData>({
    key: loadedDraftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: Boolean(spillKitRecord) && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: () => ({ card, wizardStep }),
    onSaved: (savedAt, photosDropped) => {
      const data = draftFlushRef.current.data;
      if (data) setSavedDraft({ savedAt, photosDropped, data });
    },
  });
  // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
  // berpindah unit atau kartu ditutup sebelum jeda autosave.
  const draftFlushRef = useRef<{
    key: string;
    data: SpillKitDraftData | null;
    fingerprint: string;
    initialFingerprint: string;
  }>({ key: loadedDraftKey, data: null, fingerprint: '', initialFingerprint: '' });
  if (spillKitRecord) {
    draftFlushRef.current = {
      key: loadedDraftKey,
      data: { card, wizardStep },
      fingerprint: draftFingerprint,
      initialFingerprint,
    };
  }
  const flushCurrentDraft = () => {
    const ctx = draftFlushRef.current;
    if (ctx.data && ctx.fingerprint !== ctx.initialFingerprint) {
      writeFormDraft(ctx.key, ctx.data);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    setCard(savedDraft.data.card);
    setWizardStep(savedDraft.data.wizardStep);
    setInitialFingerprint(JSON.stringify(savedDraft.data.card));
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
  };

  const discardDraft = () => {
    clearFormDraft(loadedDraftKey);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  useEffect(() => {
    if (!spillKitRecord) return;
    setWizardStep(1);
    const nextCard: SpillKitWeeklyCardData = existingLatestCard
      ? {
          ...existingLatestCard,
          documentCode: existingLatestCard.documentCode || SPILL_KIT_CARD_DOC_CODE,
          unitArea: existingLatestCard.unitArea || spillKitRecord.location,
          rows: existingLatestCard.rows.map((r) => ({ ...r })),
          weekDates: { ...existingLatestCard.weekDates },
          weekInspectors: { ...existingLatestCard.weekInspectors },
          weekInspectorTitles: {
            week1: existingLatestCard.weekInspectorTitles?.week1 || DEFAULT_INSPECTOR_TITLE,
            week2: existingLatestCard.weekInspectorTitles?.week2 || DEFAULT_INSPECTOR_TITLE,
            week3: existingLatestCard.weekInspectorTitles?.week3 || DEFAULT_INSPECTOR_TITLE,
            week4: existingLatestCard.weekInspectorTitles?.week4 || DEFAULT_INSPECTOR_TITLE,
          },
        }
      : createSpillKitWeeklyCardData({
          unitArea: spillKitRecord.location,
          defaultWeek1: 'ADA',
          inspectorName: user.name,
          inspectionDate: new Date().toISOString().slice(0, 10),
        });
    setCard(nextCard);
    const key = spillKitDraftKey(spillKitRecord.id);
    setLoadedDraftKey(key);
    const fp = JSON.stringify(nextCard);
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existingDraft = readFormDraft<SpillKitDraftData>(key);
    if (existingDraft && JSON.stringify(existingDraft.data.card) !== fp) {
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
  }, [spillKitRecord, existingLatestCard, user.name]);

  const summary = useMemo(() => computeSpillKitWeeklyCardSummary(card), [card]);
  const parsedPeriod = useMemo(() => parseMonthYearId(card.monthYear), [card.monthYear]);
  const yearOptions = useMemo(
    () => getDynamicChecklistYears([parsedPeriod.year]),
    [parsedPeriod.year]
  );

  const handleSelectPeriodMonth = (nextMonthName: string) => {
    setCard((prev) => ({
      ...prev,
      monthYear: `${nextMonthName} ${parsedPeriod.year}`,
    }));
  };

  const handleSelectPeriodYear = (nextYear: number) => {
    setCard((prev) => ({
      ...prev,
      monthYear: `${parsedPeriod.monthName} ${nextYear}`,
    }));
  };

  if (!spillKitRecord) return null;

  const assetCode = spillKitRecord.inventoryData?.assetCode || spillKitRecord.code;
  const itemName = spillKitRecord.inventoryData?.itemName || spillKitRecord.title;
  const barcodeValue = getSpillKitBarcodeValue(spillKitRecord);
  const todayIso = new Date().toISOString().slice(0, 10);

  const toggleCell = (rowId: string, weekKey: WeekField, targetMark: 'ADA' | 'TIDAK') => {
    setCard((prev) => {
      const nextRows = prev.rows.map((row) => {
        if (row.id !== rowId) return row;
        const current = row[weekKey];
        const nextVal: SpillKitWeekMark = current === targetMark ? '' : targetMark;
        return { ...row, [weekKey]: nextVal };
      });
      const nextDates = { ...prev.weekDates };
      const nextInspectors = { ...prev.weekInspectors };
      if (!nextDates[weekKey]) nextDates[weekKey] = todayIso;
      if (!nextInspectors[weekKey]) nextInspectors[weekKey] = user.name;
      return {
        ...prev,
        rows: nextRows,
        weekDates: nextDates,
        weekInspectors: nextInspectors,
      };
    });
  };

  const handleQuickFillWeek = (weekKey: WeekField, mark: SpillKitWeekMark) => {
    setCard((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => ({ ...row, [weekKey]: mark })),
      weekDates: {
        ...prev.weekDates,
        [weekKey]: mark ? prev.weekDates[weekKey] || todayIso : '',
      },
      weekInspectors: {
        ...prev.weekInspectors,
        [weekKey]: mark ? prev.weekInspectors[weekKey] || user.name : '',
      },
    }));
  };

  const handleResetAll = () => {
    setCard(
      createSpillKitWeeklyCardData({
        unitArea: card.unitArea || spillKitRecord.location,
        monthYear: card.monthYear,
        defaultWeek1: '',
        defaultAllWeeks: '',
      })
    );
  };

  const handleExportCard = () => {
    onOpenPrintReport(
      buildSpillKitWeeklyCardReport(card, assetCode, itemName, user.name)
    );
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const derivedItems = spillKitCardToChecklistItems(card);
      const latestDate =
        card.weekDates.week4 ||
        card.weekDates.week3 ||
        card.weekDates.week2 ||
        card.weekDates.week1 ||
        todayIso;
      const latestInspector =
        card.weekInspectors.week4 ||
        card.weekInspectors.week3 ||
        card.weekInspectors.week2 ||
        card.weekInspectors.week1 ||
        user.name;

      const status: RecordStatus =
        summary.tidak > 0 ? 'Perlu Tindak Lanjut' : 'Sesuai';

      const notesParts = [
        `Kartu Pemeriksaan Peralatan/Isi Spill Kit B3 (${card.documentCode}) periode ${card.monthYear}.`,
        `Hasil: ${summary.ada} ADA, ${summary.tidak} TIDAK (${summary.weeksFilled} minggu diperiksa, kepatuhan ${summary.compliancePct}%).`,
      ];
      if (summary.missingItems.length > 0) {
        notesParts.push(`Kekurangan: ${summary.missingItems.join(', ')}.`);
      }
      if (card.recommendation.trim()) {
        notesParts.push(`Saran/Rekomendasi: ${card.recommendation.trim()}`);
      }

      const resolvedFollowUp =
        card.recommendation.trim() ||
        (summary.tidak > 0
          ? 'Segera hubungi Lingkungan untuk pengisian ulang item kurang.'
          : 'Seluruh item standar Spill Kit B3 lengkap dan siap pakai.');

      await onSaveCard({
        moduleId: 'ling_inventaris',
        subCategory: INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
        title: `Kartu Pemeriksaan Spill Kit — ${itemName} (${card.monthYear})`,
        reportTitle: `Kartu Pemeriksaan Peralatan/Isi Spill Kit B3 (${card.documentCode}) — ${itemName}`,
        location: card.unitArea.trim() || spillKitRecord.location,
        date: latestDate,
        pic: latestInspector,
        status,
        riskLevel: summary.riskLevel,
        documentRef: assetCode,
        numericValue: summary.compliancePct,
        numericTarget: 100,
        numericUnit: '%',
        checklist: derivedItems.map((it) => ({
          id: it.id,
          label: `[${it.aspect}] ${it.item}`,
          checked: it.mark === 'S',
          note:
            it.mark === 'TS'
              ? `TIDAK — ${it.finding || 'Hubungi Lingkungan'}`
              : it.mark === 'NA'
                ? 'Belum dicek'
                : 'ADA',
        })),
        notes: notesParts.join(' '),
        documentationPhotos: card.documentationPhotos ?? [],
        inventoryData: {
          kind: 'inventory_checklist',
          category: 'SPILL_KIT',
          linkedInventoryId: spillKitRecord.id,
          linkedAssetCode: assetCode,
          linkedItemName: itemName,
          inspectionPeriod: `${parsedPeriod.year}-${String(
            Math.max(1, CHECKLIST_MONTH_NAMES_ID.indexOf(parsedPeriod.monthName) + 1)
          ).padStart(2, '0')}`,
          checklistItems: derivedItems,
          spillKitCard: card,
          followUpAction: resolvedFollowUp,
        },
      });
      clearFormDraft(loadedDraftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setInitialFingerprint(draftFingerprint);
      resetDraftTouched();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const cardContent = (
    <div
      className={
        inlineMode
          ? 'bg-white dark:bg-[#111C2E] border-2 border-[#00A651]/45 dark:border-emerald-700/60 rounded-2xl w-full flex flex-col shadow-lg overflow-hidden'
          : 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden my-auto'
      }
    >
      {/* Top Modal Header */}
      <div className="px-5 py-3.5 bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#00A651] text-white flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/90">
            {inlineMode && (
              <span className="bg-white text-[#0054A6] px-2 py-0.5 rounded font-bold uppercase tracking-wide text-[10px]">
                Scan QR · Form Ceklis
              </span>
            )}
            <span>MAYAPADA HOSPITAL KUNINGAN</span>
            <span>·</span>
            <span className="font-mono bg-white/15 px-2 py-0.5 rounded">
              {card.documentCode}
            </span>
            <span className="font-mono bg-white/15 px-2 py-0.5 rounded">
              {barcodeValue}
            </span>
          </div>
          <h3 className="font-display font-bold text-base sm:text-lg tracking-tight leading-snug mt-0.5">
            KARTU PEMERIKSAAN PERALATAN / ISI SPILL KIT B3
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenBarcodeLabel && (
            <button
              type="button"
              onClick={() => onOpenBarcodeLabel(spillKitRecord)}
              className="min-h-[34px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              title="Lihat Barcode QR"
            >
              <Barcode className="w-4 h-4" />
              <span className="hidden sm:inline">Barcode QR</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu pemeriksaan Spill Kit"
            className={
              inlineMode
                ? 'min-h-[34px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer'
                : 'p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer'
            }
          >
            <X className="w-4 h-4" />
            {inlineMode && <span>Tutup</span>}
          </button>
        </div>
      </div>

      {/* Official Card Body — 3-Step Next Wizard */}
      <div className={inlineMode ? 'p-4 sm:p-5 space-y-4' : 'p-4 sm:p-5 overflow-y-auto space-y-4'}>
          <ChecklistWizardStepHeader
            step={wizardStep}
            onSelectStep={setWizardStep}
            stepLabels={['Item Ceklis', 'Tanggal & Catatan', 'Paraf & Simpan']}
          />

          {draftBannerVisible && savedDraft && (
            <DraftResumeBanner
              title="Draf Kartu Spill Kit Belum Selesai"
              savedAt={savedDraft.savedAt}
              photosDropped={savedDraft.photosDropped}
              detail={`Spill Kit ${assetCode} · Periode ${savedDraft.data.card.monthYear}.`}
              onResume={resumeDraft}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

          {wizardStep === 1 && (
            <div className="space-y-4">
              {/* Unit / Area & Bulan / Tahun + Live Score */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    Unit / Area
                  </label>
                  <input
                    type="text"
                    value={card.unitArea}
                    onChange={(e) => setCard((p) => ({ ...p, unitArea: e.target.value }))}
                    placeholder="Contoh: Laboratorium Patologi Klinik — Lt. 2"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1424] text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="spillkit-period-month"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Bulan (Mingguan)
                  </label>
                  <select
                    id="spillkit-period-month"
                    value={parsedPeriod.monthName}
                    onChange={(e) => handleSelectPeriodMonth(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1424] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30 cursor-pointer"
                  >
                    {CHECKLIST_MONTH_NAMES_ID.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="spillkit-period-year"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Tahun
                  </label>
                  <select
                    id="spillkit-period-year"
                    value={parsedPeriod.year}
                    onChange={(e) => handleSelectPeriodYear(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1424] text-sm font-mono font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30 cursor-pointer"
                  >
                    {yearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4 flex flex-wrap items-center justify-between md:justify-end gap-2 bg-slate-50 dark:bg-[#0B1424] border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    {summary.tidak > 0 ? (
                      <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                    )}
                    <div className="text-xs leading-tight">
                      <p className="font-bold text-slate-900 dark:text-white">
                        Kepatuhan {summary.compliancePct}%
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {summary.ada} ADA · {summary.tidak} TIDAK · {summary.weeksFilled} Minggu
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      summary.tidak > 0
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {summary.tidak > 0 ? 'Hubungi Lingkungan' : 'Lengkap'}
                  </span>
                </div>
              </div>

              {/* Quick-Fill Week Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0054A6]/5 dark:bg-sky-950/25 border border-[#0054A6]/15 dark:border-sky-900/40 rounded-lg px-3 py-2">
                <span className="text-xs font-semibold text-[#003B73] dark:text-sky-300">
                  Isi Cepat Mingguan (klik sel di tabel untuk ubah satuan):
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {WEEK_COLUMNS.map((wk) => (
                    <button
                      key={wk.key}
                      type="button"
                      onClick={() => handleQuickFillWeek(wk.key, 'ADA')}
                      className="h-7 px-2.5 rounded-md bg-white dark:bg-[#111C2E] border border-[#0054A6]/30 dark:border-sky-800 hover:bg-[#0054A6] hover:text-white text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 transition-colors cursor-pointer"
                    >
                      Semua ADA {wk.short}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Kosongkan</span>
                  </button>
                </div>
              </div>

              {/* Official FRM/MHG/FGA/014-00 Item Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700">
                <table className="w-full border-collapse text-xs min-w-[780px]">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white">
                      <th
                        rowSpan={2}
                        className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center font-bold w-10 sticky left-0 z-20 bg-slate-100 dark:bg-slate-800"
                      >
                        NO
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-300 dark:border-slate-700 px-3 py-2 text-left font-bold min-w-[170px] sm:min-w-[210px] sticky left-10 z-20 bg-slate-100 dark:bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]"
                      >
                        PERALATAN / ISI SPILL KIT B3
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center font-bold w-16"
                      >
                        JUMLAH
                      </th>
                      {WEEK_COLUMNS.map((wk) => (
                        <th
                          key={wk.key}
                          colSpan={2}
                          className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-bold bg-[#0054A6]/10 dark:bg-[#0054A6]/25 text-[#003B73] dark:text-sky-200"
                        >
                          {wk.label}
                        </th>
                      ))}
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      {WEEK_COLUMNS.map((wk) => (
                        <FragmentWeekSubHeader key={wk.key} />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {card.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="odd:bg-white even:bg-slate-50/50 dark:odd:bg-[#111C2E] dark:even:bg-[#0E1726]"
                      >
                        <td className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-mono font-semibold text-slate-700 dark:text-slate-300 sticky left-0 z-10 bg-inherit">
                          {row.no}
                        </td>
                        <td className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-900 dark:text-white sticky left-10 z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                          {row.itemName}
                        </td>
                        <td className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                          {row.standardQty}
                        </td>
                        {WEEK_COLUMNS.map((wk) => {
                          const val = row[wk.key];
                          const isAda = val === 'ADA';
                          const isTidak = val === 'TIDAK';
                          return (
                            <FragmentWeekCells
                              key={`${row.id}-${wk.key}`}
                              itemName={row.itemName}
                              weekLabel={wk.label}
                              isAda={isAda}
                              isTidak={isTidak}
                              onSelectAda={() => toggleCell(row.id, wk.key, 'ADA')}
                              onSelectTidak={() => toggleCell(row.id, wk.key, 'TIDAK')}
                            />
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
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1424] p-4 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Tanggal Diperiksa Mingguan ({card.monthYear})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {WEEK_COLUMNS.map((wk) => (
                    <div key={`date-${wk.key}`}>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        {wk.label}
                      </label>
                      <input
                        type="date"
                        aria-label={`Tanggal diperiksa ${wk.label}`}
                        value={card.weekDates[wk.key]}
                        onChange={(e) =>
                          setCard((prev) => ({
                            ...prev,
                            weekDates: { ...prev.weekDates, [wk.key]: e.target.value },
                          }))
                        }
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] text-xs font-mono text-slate-800 dark:text-slate-200"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <ChecklistDocumentationPhotos
                photos={card.documentationPhotos ?? []}
                onChange={(documentationPhotos) =>
                  setCard((prev) => ({ ...prev, documentationPhotos }))
                }
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Saran / Rekomendasi:
                </label>
                <textarea
                  rows={3}
                  value={card.recommendation}
                  onChange={(e) =>
                    setCard((prev) => ({ ...prev, recommendation: e.target.value }))
                  }
                  placeholder="Catat saran, temuan kekurangan item, atau permintaan pengisian ulang ke Lingkungan..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1424] text-xs text-slate-800 dark:text-slate-200 resize-none focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30"
                />
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1424] p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-bold text-slate-800 dark:text-slate-100">Keterangan:</p>
                <p>• Beri tanda ( ✓ ) pada item yang ada atau tidak</p>
                <p>• Bila ada kekurangan segera hubungi Lingkungan</p>
                <p className="font-mono text-[10px] text-slate-400 pt-1">
                  Kode Formulir Resmi: {card.documentCode}
                </p>
              </div>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1424] p-4 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Nama &amp; Paraf Pemeriksa per Minggu
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {WEEK_COLUMNS.map((wk) => (
                    <div key={`insp-${wk.key}`}>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        {wk.label}
                      </label>
                      <input
                        type="text"
                        aria-label={`Nama dan paraf pemeriksa ${wk.label}`}
                        value={card.weekInspectors[wk.key]}
                        onChange={(e) =>
                          setCard((prev) => ({
                            ...prev,
                            weekInspectors: {
                              ...prev.weekInspectors,
                              [wk.key]: e.target.value,
                            },
                          }))
                        }
                        placeholder="Nama / paraf"
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] text-xs text-slate-800 dark:text-slate-200"
                      />
                      <input
                        type="text"
                        aria-label={`Jabatan pemeriksa ${wk.label}`}
                        value={
                          card.weekInspectorTitles?.[wk.key] ?? DEFAULT_INSPECTOR_TITLE
                        }
                        onChange={(e) =>
                          setCard((prev) => ({
                            ...prev,
                            weekInspectorTitles: {
                              week1: prev.weekInspectorTitles?.week1 ?? DEFAULT_INSPECTOR_TITLE,
                              week2: prev.weekInspectorTitles?.week2 ?? DEFAULT_INSPECTOR_TITLE,
                              week3: prev.weekInspectorTitles?.week3 ?? DEFAULT_INSPECTOR_TITLE,
                              week4: prev.weekInspectorTitles?.week4 ?? DEFAULT_INSPECTOR_TITLE,
                              [wk.key]: e.target.value,
                            },
                          }))
                        }
                        placeholder="Jabatan pemeriksa"
                        className="w-full h-10 px-2.5 mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] text-xs text-slate-800 dark:text-slate-200"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden text-center text-xs">
                <div className="p-3 border-r border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1829] flex flex-col justify-between min-h-[82px]">
                  <span className="font-semibold underline text-slate-800 dark:text-slate-200">
                    Kepala Unit Ruangan
                  </span>
                  <span className="text-[10px] text-slate-400">(Tanda tangan &amp; Nama)</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#0F1829] flex flex-col justify-between min-h-[82px]">
                  <span className="font-semibold underline text-slate-800 dark:text-slate-200">
                    Lingkungan
                  </span>
                  <span className="text-[10px] text-slate-400">(Tanda tangan &amp; Nama)</span>
                </div>
              </div>
            </div>
          )}

          <ChecklistWizardFooter
            step={wizardStep}
            onPrev={() => setWizardStep((prev) => (prev === 3 ? 2 : 1))}
            onNext={() => setWizardStep((prev) => (prev === 1 ? 2 : 3))}
            onSave={handleSubmit}
            saving={saving}
            saveDisabled={summary.totalChecked === 0}
            nextStep2Label="Selanjutnya: Tanggal & Catatan"
            saveLabel="Simpan Kartu Pemeriksaan"
          />
        </div>

        {/* Bottom Utility Bar */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0C1423] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCard}
            className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-800 bg-white dark:bg-[#111C2E] hover:bg-[#0054A6]/5 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>Export Kartu (PDF / Word)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
  );

  const draftDiscardModal = (
    <ConfirmDeleteModal
      open={draftDiscardOpen}
      itemName="Draf kartu pemeriksaan Spill Kit yang belum selesai"
      itemDetail={`Spill Kit ${assetCode} · Periode ${card.monthYear}`}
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
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Kartu Pemeriksaan Spill Kit ${assetCode}`}
    >
      {cardContent}
      {draftDiscardModal}
    </div>
  );
}

function FragmentWeekSubHeader() {
  return (
    <>
      <th className="border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-center w-12 text-emerald-700 dark:text-emerald-400">
        ADA
      </th>
      <th className="border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-center w-12 text-rose-700 dark:text-rose-400">
        TIDAK
      </th>
    </>
  );
}

function FragmentWeekCells({
  itemName,
  weekLabel,
  isAda,
  isTidak,
  onSelectAda,
  onSelectTidak,
}: {
  itemName: string;
  weekLabel: string;
  isAda: boolean;
  isTidak: boolean;
  onSelectAda: () => void;
  onSelectTidak: () => void;
}) {
  return (
    <>
      <td className="border border-slate-300 dark:border-slate-700 p-0 text-center">
        <button
          type="button"
          onClick={onSelectAda}
          aria-label={`${itemName} ${weekLabel} ADA`}
          aria-pressed={isAda}
          className={`w-full h-8 flex items-center justify-center transition-colors cursor-pointer ${
            isAda
              ? 'bg-emerald-100/90 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold'
              : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-transparent hover:text-emerald-400'
          }`}
        >
          <Check className="w-4 h-4 stroke-[2.6]" />
        </button>
      </td>
      <td className="border border-slate-300 dark:border-slate-700 p-0 text-center">
        <button
          type="button"
          onClick={onSelectTidak}
          aria-label={`${itemName} ${weekLabel} TIDAK`}
          aria-pressed={isTidak}
          className={`w-full h-8 flex items-center justify-center transition-colors cursor-pointer ${
            isTidak
              ? 'bg-rose-100/90 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-bold'
              : 'hover:bg-rose-50 dark:hover:bg-rose-950/30 text-transparent hover:text-rose-400'
          }`}
        >
          <Check className="w-4 h-4 stroke-[2.6]" />
        </button>
      </td>
    </>
  );
}
