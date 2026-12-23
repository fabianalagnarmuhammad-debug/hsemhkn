import { ChecklistDocumentationPhotos, ChecklistDocumentationGallery } from './ChecklistDocumentationPhotos';
import type { ChecklistDocumentationPhoto } from '../types/hse';
import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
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
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Trash2,
  FileDown,
  Plus,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  INVENTORY_CHECKLIST_B3_SUBCATEGORY,
  INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
  INVENTORY_UNITS_LOCATIONS,
  buildInventoryMonitoringRows,
  computeInventoryChecklistSummary,
  createInventoryChecklistItems,
  isB3InventoryRecord,
  isInventoryChecklistRecord,
  isSpillKitInventoryRecord,
  type MonitoringComplianceStatus,
} from '../data/inventoryConfig';
import type {
  HseRecord,
  InventoryCategoryKind,
  InventoryChecklistItem,
  InventoryChecklistMark,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildInventoryChecklistArchiveReport,
  buildInventoryMonitoringReport,
  buildSingleInventoryChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface InventoryChecklistHandle {
  openCreateModal: (prefillInventory?: HseRecord) => void;
  openExportReport: () => void;
}

interface InventoryChecklistSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onOpenSpillKitCard?: (spillKitRecord: HseRecord) => void;
}

// ===== Draf otomatis ceklis inventaris B3 & Spill Kit (localStorage) =====
// Isian formulir checklist pemeriksaan berkala (jawaban per item beserta
// temuan dan rencana tindak lanjut, tanggal, lokasi, PIC/pemeriksa, dan
// catatan) tersimpan otomatis per kategori + unit inventaris terhubung agar
// pengisian di lapangan dapat dilanjutkan persis seperti terakhir bila
// pengguna keluar dari web app di tengah pengisian. Draf terhapus setelah
// hasil checklist berhasil disimpan.
interface InventoryDraftData {
  category: InventoryCategoryKind;
  linkedInventoryId: string;
  linkedAssetCode: string;
  linkedItemName: string;
  location: string;
  date: string;
  pic: string;
  followUpAction: string;
  notes: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  items: InventoryChecklistItem[];
}

function inventoryDraftKey(category: InventoryCategoryKind, linkedInventoryId: string): string {
  return `mhkn_hse_ceklis_inventaris_draft_v1:${category}:${linkedInventoryId || 'tanpa-unit'}`;
}

function inventoryDraftFingerprint(data: InventoryDraftData): string {
  return JSON.stringify({
    ...data,
    documentationPhotos: (data.documentationPhotos ?? []).map((ph) => ph.id),
  });
}

// ============================================================================
// 3. CHECKLIST PEMERIKSAAN BERKALA (TERHUBUNG KE B3 & SPILL KIT)
// ============================================================================
export const InventoryChecklistSection = forwardRef<
  InventoryChecklistHandle,
  InventoryChecklistSectionProps
>(function InventoryChecklistSection(
  {
    user,
    theme,
    records,
    onCreateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
    onOpenSpillKitCard,
  },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const b3Inventory = useMemo(() => records.filter(isB3InventoryRecord), [records]);
  const spillKitInventory = useMemo(() => records.filter(isSpillKitInventoryRecord), [records]);
  const checklistRecords = useMemo(
    () =>
      records
        .filter(isInventoryChecklistRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InventoryCategoryKind>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [category, setCategory] = useState<InventoryCategoryKind>('B3');
  const [linkedInventoryId, setLinkedInventoryId] = useState('');
  const [linkedAssetCode, setLinkedAssetCode] = useState('');
  const [linkedItemName, setLinkedItemName] = useState('');
  const [location, setLocation] = useState(INVENTORY_UNITS_LOCATIONS[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pic, setPic] = useState(user.name);
  const [followUpAction, setFollowUpAction] = useState('');
  const [notes, setNotes] = useState('');
  const [documentationPhotos, setDocumentationPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
  const [items, setItems] = useState<InventoryChecklistItem[]>(() =>
    createInventoryChecklistItems('B3', 'S')
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  // Draf otomatis ceklis inventaris berjalan (per kategori + unit terhubung)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<InventoryDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');

  // Inspect modal
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const selectableInventories = category === 'B3' ? b3Inventory : spillKitInventory;
  const liveSummary = useMemo(() => computeInventoryChecklistSummary(items), [items]);

  // ===== Draf otomatis ceklis inventaris =====
  const buildDraftData = (): InventoryDraftData => ({
    category,
    linkedInventoryId,
    linkedAssetCode,
    linkedItemName,
    location,
    date,
    pic,
    followUpAction,
    notes,
    documentationPhotos,
    items,
  });
  const draftFingerprint = inventoryDraftFingerprint(buildDraftData());
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<InventoryDraftData>({
    key: inventoryDraftKey(category, linkedInventoryId),
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: formOpen && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: buildDraftData,
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({ savedAt, photosDropped, data: buildDraftData() }),
  });

  const flushCurrentDraft = () => {
    if (initialFingerprint && draftFingerprint !== initialFingerprint) {
      writeFormDraft(inventoryDraftKey(category, linkedInventoryId), buildDraftData());
    }
  };

  const checkDraftForContext = (
    cat: InventoryCategoryKind,
    linkedId: string,
    fp: string
  ) => {
    const key = inventoryDraftKey(cat, linkedId);
    const existingDraft = readFormDraft<InventoryDraftData>(key);
    if (existingDraft && inventoryDraftFingerprint(existingDraft.data) !== fp) {
      setSavedDraft(existingDraft);
      setDraftBannerVisible(true);
    } else {
      if (existingDraft) clearFormDraft(key);
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setCategory(draft.category);
    setLinkedInventoryId(draft.linkedInventoryId);
    setLinkedAssetCode(draft.linkedAssetCode);
    setLinkedItemName(draft.linkedItemName);
    setLocation(draft.location);
    setDate(draft.date);
    setPic(draft.pic);
    setFollowUpAction(draft.followUpAction);
    setNotes(draft.notes);
    setDocumentationPhotos(draft.documentationPhotos ?? []);
    setItems(draft.items);
    setInitialFingerprint(inventoryDraftFingerprint(draft));
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setFormError('');
  };

  const discardDraft = () => {
    clearFormDraft(inventoryDraftKey(category, linkedInventoryId));
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  const handleCloseForm = () => {
    flushCurrentDraft();
    setFormOpen(false);
  };

  const summary = useMemo(() => {
    const b3Count = checklistRecords.filter((r) => r.inventoryData?.category === 'B3').length;
    const spkCount = checklistRecords.filter(
      (r) => r.inventoryData?.category === 'SPILL_KIT'
    ).length;
    const avgPct =
      checklistRecords.length > 0
        ? Math.round(
            checklistRecords.reduce((acc, r) => acc + (r.numericValue ?? 0), 0) /
              checklistRecords.length
          )
        : 0;
    const withFindings = checklistRecords.filter((r) =>
      (r.inventoryData?.checklistItems ?? []).some((it) => it.mark === 'TS')
    ).length;
    return { total: checklistRecords.length, b3Count, spkCount, avgPct, withFindings };
  }, [checklistRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return checklistRecords.filter((rec) => {
      const cat = rec.inventoryData?.category || 'B3';
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.inventoryData?.linkedAssetCode ?? rec.documentRef ?? '',
        rec.inventoryData?.linkedItemName ?? '',
        rec.location,
        rec.pic,
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, checklistRecords, searchQuery]);

  // Saringan Tahun+Bulan hanya menyaring riwayat yang terlihat; ringkasan
  // dan Export Rekap tetap memakai cakupan checklistRecords/filteredRecords.
  const ym = useYearMonthFilter(filteredRecords, (r) => r.date || r.createdAt);

  const applyInventorySelection = (target: HseRecord | undefined, cat: InventoryCategoryKind) => {
    flushCurrentDraft();
    const nextData: InventoryDraftData = {
      category: cat,
      linkedInventoryId: target ? target.id : '',
      linkedAssetCode: target ? target.inventoryData?.assetCode || target.code : '',
      linkedItemName: target ? target.inventoryData?.itemName || target.title : '',
      location: target ? target.location : INVENTORY_UNITS_LOCATIONS[0],
      date: new Date().toISOString().slice(0, 10),
      pic: user.name,
      followUpAction: '',
      notes: '',
      documentationPhotos: [],
      items: createInventoryChecklistItems(cat, 'S'),
    };
    setCategory(nextData.category);
    setItems(nextData.items);
    setLinkedInventoryId(nextData.linkedInventoryId);
    setLinkedAssetCode(nextData.linkedAssetCode);
    setLinkedItemName(nextData.linkedItemName);
    setLocation(nextData.location);
    setDate(nextData.date);
    setPic(nextData.pic);
    setFollowUpAction(nextData.followUpAction);
    setNotes(nextData.notes);
    setDocumentationPhotos(nextData.documentationPhotos ?? []);
    setFormError('');
    const fp = inventoryDraftFingerprint(nextData);
    setInitialFingerprint(fp);
    resetDraftTouched();
    checkDraftForContext(cat, nextData.linkedInventoryId, fp);
  };

  const openCreate = (prefillInventory?: HseRecord) => {
    if (prefillInventory) {
      const cat: InventoryCategoryKind = isSpillKitInventoryRecord(prefillInventory)
        ? 'SPILL_KIT'
        : 'B3';
      applyInventorySelection(prefillInventory, cat);
    } else {
      applyInventorySelection(b3Inventory[0], 'B3');
    }
    setFormOpen(true);
  };

  const handleExportAll = () => {
    onOpenPrintReport(buildInventoryChecklistArchiveReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: openCreate,
    openExportReport: handleExportAll,
  }));

  const handleCategorySwitch = (nextCat: InventoryCategoryKind) => {
    const first = nextCat === 'B3' ? b3Inventory[0] : spillKitInventory[0];
    applyInventorySelection(first, nextCat);
  };

  const handleSelectInventory = (invId: string) => {
    flushCurrentDraft();
    const found = selectableInventories.find((r) => r.id === invId);
    const nextData: InventoryDraftData = found
      ? {
          ...buildDraftData(),
          linkedInventoryId: found.id,
          linkedAssetCode: found.inventoryData?.assetCode || found.code,
          linkedItemName: found.inventoryData?.itemName || found.title,
          location: found.location,
        }
      : {
          ...buildDraftData(),
          linkedInventoryId: '',
          linkedAssetCode: '',
          linkedItemName: '',
        };
    setLinkedInventoryId(nextData.linkedInventoryId);
    setLinkedAssetCode(nextData.linkedAssetCode);
    setLinkedItemName(nextData.linkedItemName);
    if (found) setLocation(nextData.location);
    const fp = inventoryDraftFingerprint(nextData);
    setInitialFingerprint(fp);
    resetDraftTouched();
    checkDraftForContext(category, nextData.linkedInventoryId, fp);
  };

  const updateItem = (id: string, patch: Partial<InventoryChecklistItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!linkedItemName.trim()) {
      setFormError('Pilih item inventaris B3 atau Spill Kit yang akan diperiksa.');
      return;
    }
    const tsNotes = items
      .filter((it) => it.mark === 'TS')
      .map((it) => it.actionPlan || it.finding)
      .filter(Boolean)
      .join('; ');
    const resolvedFollowUp =
      followUpAction.trim() ||
      tsNotes ||
      (liveSummary.tidakSesuai > 0
        ? 'Segera lengkapi temuan checklist tidak sesuai.'
        : 'Pertahankan inspeksi rutin berkala.');

    setSubmitting(true);
    setFormError('');
    try {
      await onCreateRecord({
        moduleId: 'ling_inventaris',
        subCategory:
          category === 'B3'
            ? INVENTORY_CHECKLIST_B3_SUBCATEGORY
            : INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
        title: `Checklist Pemeriksaan ${category === 'B3' ? 'B3' : 'Spill Kit'} — ${linkedItemName.trim()}${linkedAssetCode ? ` (${linkedAssetCode})` : ''}`,
        reportTitle: `Checklist Pemeriksaan Berkala ${category === 'B3' ? 'B3' : 'Spill Kit'} — ${linkedItemName.trim()}`,
        location,
        date,
        status: liveSummary.tidakSesuai > 0 ? 'Perlu Tindak Lanjut' : 'Sesuai',
        riskLevel: liveSummary.riskLevel,
        pic: pic.trim() || user.name,
        documentRef: linkedAssetCode || undefined,
        numericValue: liveSummary.compliancePct,
        numericTarget: 100,
        numericUnit: '%',
        checklist: items.map((it) => ({
          id: it.id,
          label: `[${it.aspect}] ${it.item}`,
          checked: it.mark === 'S',
          note:
            it.mark === 'TS'
              ? `TS — ${it.finding || 'Perlu perbaikan'}`
              : it.mark === 'NA'
                ? 'N/A'
                : 'Sesuai',
        })),
        documentationPhotos,
        notes:
          notes.trim() ||
          `Skor kepatuhan ${liveSummary.compliancePct}% (${liveSummary.sesuai} S, ${liveSummary.tidakSesuai} TS, ${liveSummary.na} N/A).`,
        inventoryData: {
          kind: 'inventory_checklist',
          category,
          linkedInventoryId: linkedInventoryId || undefined,
          linkedAssetCode: linkedAssetCode || undefined,
          linkedItemName: linkedItemName.trim(),
          inspectionPeriod: date.slice(0, 7),
          checklistItems: items,
          followUpAction: resolvedFollowUp,
        },
      });
      clearFormDraft(inventoryDraftKey(category, linkedInventoryId));
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setInitialFingerprint(draftFingerprint);
      resetDraftTouched();
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan hasil checklist.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch {
      // Pesan kegagalan tampil lewat toast global; pop-up tetap terbuka.
    } finally {
      setDeleting(false);
    }
  };

  const handleVerify = async (status: RecordStatus) => {
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(
        inspectRecord.id,
        status,
        verifyNote.trim() || `Verifikasi Checklist Inventaris oleh ${user.name}`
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
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Pemeriksaan Checklist
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.b3Count} B3 · {summary.spkCount} Spill Kit
          </p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rata-rata Skor Kepatuhan
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
            {summary.avgPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Kelengkapan, penyimpanan, label/MSDS</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Checklist dengan Temuan TS
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {summary.withFindings}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Masuk rekap Pemantauan Terpusat</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Koneksi Pemantauan
          </p>
          <p className="mt-1 text-sm font-bold text-[#0054A6] dark:text-sky-400">
            Otomatis Terpusat
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Setiap hasil langsung memperbarui tab Pemantauan
          </p>
        </div>
      </div>

      {/* Checklist History Table */}
      <div className={`rounded-xl border p-3.5 ${surface}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode checklist, aset B3/Spill Kit, lokasi..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | InventoryCategoryKind)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="ALL">Semua Kategori (B3 & Spill Kit)</option>
              <option value="B3">Checklist B3</option>
              <option value="SPILL_KIT">Checklist Spill Kit</option>
            </select>
            <YearMonthFilter
              idPrefix="inventaris-checklist"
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Rekap
            </button>
            <button
              type="button"
              onClick={() => openCreate()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Isi Checklist Baru
            </button>
          </div>
        </div>

        <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3">Kode & Tanggal</th>
                <th className="py-2.5 px-3">Kategori & Inventaris Terkait</th>
                <th className="py-2.5 px-3">Ringkasan (S / TS / N/A)</th>
                <th className="py-2.5 px-3">Skor & Status</th>
                <th className="py-2.5 px-3">Tindak Lanjut</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {ym.filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada riwayat checklist pemeriksaan B3 atau Spill Kit.
                  </td>
                </tr>
              ) : (
                ym.filtered.map((rec) => {
                  const d = rec.inventoryData;
                  const calc = computeInventoryChecklistSummary(d?.checklistItems ?? []);
                  const pct =
                    (d?.checklistItems?.length ?? 0) > 0
                      ? calc.compliancePct
                      : (rec.numericValue ?? 0);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                          {rec.code}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">{rec.date}</div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-xs">
                        <div className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400">
                          {d?.category === 'SPILL_KIT' ? 'Spill Kit' : 'B3'} ·{' '}
                          <span className="font-mono">{d?.linkedAssetCode || rec.documentRef || '-'}</span>
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {d?.linkedItemName || rec.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{rec.location}</div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap font-mono text-[11px] tabular-nums">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {calc.sesuai} S
                        </span>{' '}
                        ·{' '}
                        <span className="text-red-600 dark:text-red-400 font-semibold">
                          {calc.tidakSesuai} TS
                        </span>{' '}
                        · <span className="text-slate-500">{calc.na} N/A</span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div
                          className={`font-mono font-bold text-sm tabular-nums ${
                            pct >= 90
                              ? 'text-[#00A651]'
                              : pct >= 75
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {pct}%
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rec.status} · {rec.pic}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-xs text-[11px] text-slate-600 dark:text-slate-300">
                        {d?.followUpAction || rec.notes || '-'}
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(buildSingleInventoryChecklistReport(rec, user.name))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0054A6]/30 text-[11px] font-medium text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            Export
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              aria-label={`Hapus checklist ${rec.code}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-700/70 bg-red-50 dark:bg-red-950/40 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer"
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

      {/* Create Checklist Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
              <div>
                <h3 className="text-sm font-bold">
                  Formulir Checklist Pemeriksaan Berkala {category === 'B3' ? 'B3 & MSDS' : 'Spill Kit'}
                </h3>
                <p className="text-[11px] text-sky-100">
                  Pemeriksaan kelengkapan, kondisi penyimpanan, label GHS / MSDS — hasil otomatis masuk ke Pemantauan Terpusat
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseForm}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              {draftBannerVisible && savedDraft && (
                <DraftResumeBanner
                  title={`Draf Ceklis ${savedDraft.data.category === 'B3' ? 'B3' : 'Spill Kit'} Belum Selesai`}
                  savedAt={savedDraft.savedAt}
                  photosDropped={savedDraft.photosDropped}
                  detail={
                    savedDraft.data.linkedItemName.trim()
                      ? `Inventaris: ${savedDraft.data.linkedItemName.trim()}${savedDraft.data.linkedAssetCode ? ` (${savedDraft.data.linkedAssetCode})` : ''}.`
                      : undefined
                  }
                  onResume={resumeDraft}
                  onDiscard={() => setDraftDiscardOpen(true)}
                />
              )}
              <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

              {/* Category Toggle & Live Score */}
              <div className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${subtleSurface}`}>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCategorySwitch('B3')}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      category === 'B3'
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    Checklist B3 (10 Item)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCategorySwitch('SPILL_KIT')}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      category === 'SPILL_KIT'
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    Checklist Spill Kit (10 Item)
                  </button>
                </div>
                <div className="text-xs font-mono font-bold tabular-nums">
                  Skor Kepatuhan:{' '}
                  <span className="text-[#00A651] dark:text-emerald-400">
                    {liveSummary.compliancePct}%
                  </span>{' '}
                  <span className="text-slate-500 font-normal">
                    ({liveSummary.sesuai} S · {liveSummary.tidakSesuai} TS · {liveSummary.na} N/A)
                  </span>
                </div>
              </div>

              {/* Linked Inventory Selector */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">
                    Pilih Inventaris {category === 'B3' ? 'B3' : 'Spill Kit'} Terdaftar *
                  </label>
                  <select
                    value={linkedInventoryId}
                    onChange={(e) => handleSelectInventory(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">-- Pilih dari daftar inventaris --</option>
                    {selectableInventories.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.inventoryData?.assetCode || inv.code} —{' '}
                        {inv.inventoryData?.itemName || inv.title} ({inv.location})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Tahun &amp; Tanggal Pemeriksaan</label>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Tahun Pemeriksaan Inventaris"
                      value={Number((date || '').slice(0, 4)) || new Date().getFullYear()}
                      onChange={(e) => setDate((prev) => replaceIsoDateYear(prev, Number(e.target.value)))}
                      className={`${inputClass} w-24 shrink-0 font-mono font-semibold cursor-pointer`}
                    >
                      {getDynamicChecklistYears([Number((date || '').slice(0, 4)) || 2026]).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`${inputClass} flex-1 min-w-0`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Lokasi / Unit</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Petugas Pemeriksa</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Kode Aset Terkait</label>
                  <input
                    type="text"
                    value={linkedAssetCode}
                    onChange={(e) => setLinkedAssetCode(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              {/* 10-Item Checklist Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[820px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                      <th className="py-2 px-3 w-10 text-center">No</th>
                      <th className="py-2 px-3 w-28">Aspek</th>
                      <th className="py-2 px-3">Item & Kriteria Standar</th>
                      <th className="py-2 px-3 w-36 text-center">Hasil (S / TS / N/A)</th>
                      <th className="py-2 px-3 w-52">Temuan & Tindak Lanjut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {items.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[11px] text-[#0054A6] dark:text-sky-400">
                          {item.aspect}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold">{item.item}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.criteria}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center justify-center gap-1">
                            {(['S', 'TS', 'NA'] as InventoryChecklistMark[]).map((mark) => (
                              <button
                                key={mark}
                                type="button"
                                onClick={() => updateItem(item.id, { mark })}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                  item.mark === mark
                                    ? mark === 'S'
                                      ? 'bg-[#00A651] text-white border-[#00A651]'
                                      : mark === 'TS'
                                        ? 'bg-red-600 text-white border-red-600'
                                        : 'bg-slate-600 text-white border-slate-600'
                                    : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {mark === 'NA' ? 'N/A' : mark}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-2 space-y-1">
                          <input
                            type="text"
                            value={item.finding || ''}
                            onChange={(e) => updateItem(item.id, { finding: e.target.value })}
                            placeholder={item.mark === 'TS' ? 'Uraian temuan...' : 'Temuan (opsional)'}
                            className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                          />
                          {item.mark === 'TS' && (
                            <input
                              type="text"
                              value={item.actionPlan || ''}
                              onChange={(e) => updateItem(item.id, { actionPlan: e.target.value })}
                              placeholder="Rencana tindak lanjut perbaikan..."
                              className="w-full h-7 px-2 rounded border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-[11px]"
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ChecklistDocumentationPhotos
                photos={documentationPhotos}
                onChange={setDocumentationPhotos}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Rencana Tindak Lanjut Utama (Terekap di Pemantauan)
                  </label>
                  <input
                    type="text"
                    value={followUpAction}
                    onChange={(e) => setFollowUpAction(e.target.value)}
                    placeholder="Contoh: Refill sarung tangan / cetak ulang label GHS..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Catatan Pemeriksaan</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Hasil Checklist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        itemName={deleteTarget ? `${deleteTarget.code} — ${deleteTarget.title}` : ''}
        itemDetail={deleteTarget ? deleteTarget.location : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRecord}
      />

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName={`Draf ceklis ${category === 'B3' ? 'B3' : 'Spill Kit'} yang belum selesai`}
        itemDetail={
          savedDraft?.data.linkedItemName.trim()
            ? `Inventaris: ${savedDraft.data.linkedItemName.trim()}`
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />

      {/* Inspect Checklist Modal */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {inspectRecord.inventoryData?.linkedAssetCode || inspectRecord.documentRef} · Skor {inspectRecord.numericValue ?? 0}%
                </div>
                <h3 className="text-sm font-bold mt-0.5">
                  {inspectRecord.inventoryData?.linkedItemName || inspectRecord.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(buildSingleInventoryChecklistReport(inspectRecord, user.name))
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
              {inspectRecord.inventoryData?.spillKitCard ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#0054A6] dark:text-sky-400">
                        KARTU PEMERIKSAAN PERALATAN / ISI SPILL KIT B3 (
                        {inspectRecord.inventoryData.spillKitCard.documentCode})
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        Unit / Area:{' '}
                        <span className="font-semibold">
                          {inspectRecord.inventoryData.spillKitCard.unitArea}
                        </span>{' '}
                        · Bulan / Tahun:{' '}
                        <span className="font-semibold">
                          {inspectRecord.inventoryData.spillKitCard.monthYear}
                        </span>
                      </p>
                    </div>
                    {onOpenSpillKitCard && (() => {
                      const linked = spillKitInventory.find(
                        (spk) =>
                          spk.id === inspectRecord.inventoryData?.linkedInventoryId ||
                          (spk.inventoryData?.assetCode || spk.code).toUpperCase() ===
                            (
                              inspectRecord.inventoryData?.linkedAssetCode ||
                              inspectRecord.documentRef ||
                              ''
                            ).toUpperCase()
                      );
                      if (!linked) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRecord(null);
                            onOpenSpillKitCard(linked);
                          }}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Perbarui Kartu Minggu Berikutnya
                        </button>
                      );
                    })()}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700">
                    <table className="w-full min-w-[740px] border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                          <th
                            rowSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center w-10"
                          >
                            NO
                          </th>
                          <th
                            rowSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-3 py-2 text-left"
                          >
                            PERALATAN / ISI SPILL KIT B3
                          </th>
                          <th
                            rowSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center w-16"
                          >
                            JUMLAH
                          </th>
                          <th
                            colSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center"
                          >
                            MINGGU KE 1
                          </th>
                          <th
                            colSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center"
                          >
                            MINGGU KE 2
                          </th>
                          <th
                            colSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center"
                          >
                            MINGGU KE 3
                          </th>
                          <th
                            colSpan={2}
                            className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center"
                          >
                            MINGGU KE 4
                          </th>
                        </tr>
                        <tr className="bg-slate-50 dark:bg-slate-800/70 text-[10px]">
                          {[1, 2, 3, 4].map((w) => (
                            <th
                              key={`ada-${w}`}
                              colSpan={1}
                              className="border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-center text-emerald-700 dark:text-emerald-400"
                            >
                              ADA
                            </th>
                          )).flatMap((adaTh, idx) => [
                            adaTh,
                            <th
                              key={`tdk-${idx + 1}`}
                              className="border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-center text-rose-700 dark:text-rose-400"
                            >
                              TIDAK
                            </th>,
                          ])}
                        </tr>
                      </thead>
                      <tbody>
                        {inspectRecord.inventoryData.spillKitCard.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-mono">
                              {row.no}
                            </td>
                            <td className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold">
                              {row.itemName}
                            </td>
                            <td className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-mono">
                              {row.standardQty}
                            </td>
                            {([row.week1, row.week2, row.week3, row.week4] as const).flatMap(
                              (mark, idx) => [
                                <td
                                  key={`${row.id}-a-${idx}`}
                                  className="border border-slate-300 dark:border-slate-700 px-1.5 py-1.5 text-center font-bold text-emerald-700 dark:text-emerald-400"
                                >
                                  {mark === 'ADA' ? '✓' : ''}
                                </td>,
                                <td
                                  key={`${row.id}-t-${idx}`}
                                  className="border border-slate-300 dark:border-slate-700 px-1.5 py-1.5 text-center font-bold text-rose-700 dark:text-rose-400"
                                >
                                  {mark === 'TIDAK' ? '✓' : ''}
                                </td>,
                              ]
                            )}
                          </tr>
                        ))}
                        <tr className="bg-slate-50 dark:bg-slate-900/50">
                          <td
                            colSpan={3}
                            className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold"
                          >
                            Tanggal diperiksa
                          </td>
                          {(
                            [
                              inspectRecord.inventoryData.spillKitCard.weekDates.week1,
                              inspectRecord.inventoryData.spillKitCard.weekDates.week2,
                              inspectRecord.inventoryData.spillKitCard.weekDates.week3,
                              inspectRecord.inventoryData.spillKitCard.weekDates.week4,
                            ] as const
                          ).map((dt, idx) => (
                            <td
                              key={`wd-${idx}`}
                              colSpan={2}
                              className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center font-mono text-[11px]"
                            >
                              {dt || '-'}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td
                            colSpan={3}
                            className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold"
                          >
                            Nama dan paraf pemeriksa
                          </td>
                          {(
                            [
                              inspectRecord.inventoryData.spillKitCard.weekInspectors.week1,
                              inspectRecord.inventoryData.spillKitCard.weekInspectors.week2,
                              inspectRecord.inventoryData.spillKitCard.weekInspectors.week3,
                              inspectRecord.inventoryData.spillKitCard.weekInspectors.week4,
                            ] as const
                          ).map((nm, idx) => (
                            <td
                              key={`wi-${idx}`}
                              colSpan={2}
                              className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center text-[11px]"
                            >
                              {nm || '-'}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td
                            colSpan={3}
                            className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold"
                          >
                            Jabatan pemeriksa
                          </td>
                          {(
                            [
                              inspectRecord.inventoryData.spillKitCard.weekInspectorTitles
                                ?.week1,
                              inspectRecord.inventoryData.spillKitCard.weekInspectorTitles
                                ?.week2,
                              inspectRecord.inventoryData.spillKitCard.weekInspectorTitles
                                ?.week3,
                              inspectRecord.inventoryData.spillKitCard.weekInspectorTitles
                                ?.week4,
                            ] as const
                          ).map((title, idx) => (
                            <td
                              key={`wt-${idx}`}
                              colSpan={2}
                              className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center text-[11px]"
                            >
                              {title?.trim() || 'Petugas Pemeriksa'}
                            </td>
                          ))}
                        </tr>
                        <tr className="bg-slate-50 dark:bg-slate-900/50">
                          <td
                            colSpan={11}
                            className="border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                          >
                            <span className="font-bold">Saran / Rekomendasi: </span>
                            <span>
                              {inspectRecord.inventoryData.spillKitCard.recommendation || '-'}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[720px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                        <th className="py-2 px-3 w-10 text-center">No</th>
                        <th className="py-2 px-3 w-28">Aspek</th>
                        <th className="py-2 px-3">Item Pemeriksaan</th>
                        <th className="py-2 px-3 w-20 text-center">Hasil</th>
                        <th className="py-2 px-3">Temuan &amp; Tindak Lanjut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      <ChecklistDocumentationGallery photos={inspectRecord.documentationPhotos ?? []} />
                      {(inspectRecord.inventoryData?.checklistItems ?? []).map((it, idx) => (
                        <tr key={it.id}>
                          <td className="py-2 px-3 text-center font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 text-[11px] font-medium text-slate-500">
                            {it.aspect}
                          </td>
                          <td className="py-2 px-3 font-medium">{it.item}</td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded font-semibold text-[11px] ${
                                it.mark === 'S'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : it.mark === 'TS'
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {it.mark === 'NA' ? 'N/A' : it.mark || '-'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                            {it.finding || '-'}
                            {it.actionPlan && (
                              <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                                RTL: {it.actionPlan}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {canVerify && (
                <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                  <div className="text-xs font-semibold">Verifikasi Checklist Pemeriksaan</div>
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
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verifikasi Sesuai
                    </button>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify('Perlu Tindak Lanjut')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold"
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
    </div>
  );
});

// ============================================================================
// 4. PEMANTAUAN TERPUSAT (MUARA HASIL CHECKLIST B3 & SPILL KIT)
// ============================================================================
interface InventoryMonitoringSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onStartChecklistForItem: (inventoryRecord: HseRecord) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function InventoryMonitoringSection({
  user,
  theme,
  records,
  onStartChecklistForItem,
  onOpenPrintReport,
}: InventoryMonitoringSectionProps) {
  const isDark = theme === 'dark';
  const monitoringRows = useMemo(() => buildInventoryMonitoringRows(records), [records]);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InventoryCategoryKind>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MonitoringComplianceStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const unitOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of monitoringRows) {
      counts.set(row.location, (counts.get(row.location) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [monitoringRows]);

  const summary = useMemo(() => {
    const total = monitoringRows.length;
    const patuh = monitoringRows.filter((r) => r.monitoringStatus === 'Patuh / Sesuai').length;
    const tindakLanjut = monitoringRows.filter(
      (r) => r.monitoringStatus === 'Perlu Tindak Lanjut'
    ).length;
    const belum = monitoringRows.filter((r) => r.monitoringStatus === 'Belum Diperiksa').length;
    const checkedRows = monitoringRows.filter((r) => r.compliancePct !== null);
    const avgCompliance =
      checkedRows.length > 0
        ? Math.round(
            checkedRows.reduce((acc, r) => acc + (r.compliancePct ?? 0), 0) / checkedRows.length
          )
        : 0;
    return { total, patuh, tindakLanjut, belum, avgCompliance };
  }, [monitoringRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monitoringRows.filter((row) => {
      if (categoryFilter !== 'ALL' && row.category !== categoryFilter) return false;
      if (unitFilter !== 'ALL' && row.location !== unitFilter) return false;
      if (statusFilter !== 'ALL' && row.monitoringStatus !== statusFilter) return false;
      if (!q) return true;
      return [
        row.assetCode,
        row.itemName,
        row.location,
        row.pic,
        row.findingsSummary,
        row.followUpAction,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, monitoringRows, searchQuery, statusFilter, unitFilter]);

  // Saringan Tahun+Bulan berdasarkan tanggal checklist terakhir tiap aset
  // (cadangan: tanggal record inventaris). Hanya menyaring baris yang
  // terlihat; ringkasan KPI dan Export Pemantauan tetap cakupan semula.
  const ym = useYearMonthFilter(
    filteredRows,
    (row) => row.latestChecklist?.date || row.inventoryRecord.date || row.inventoryRecord.createdAt
  );

  const totalPages = pageSize <= 0 ? 1 : Math.max(1, Math.ceil(ym.filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    if (pageSize <= 0) return ym.filtered;
    const start = (safePage - 1) * pageSize;
    return ym.filtered.slice(start, start + pageSize);
  }, [ym.filtered, pageSize, safePage]);

  const surface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const inputClass =
    'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

  return (
    <div className="space-y-4">
      {/* Executive Monitoring KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Inventaris Dipantau
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
            {summary.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Gabungan B3 & Spill Kit</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Patuh / Sesuai Standar
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
            {summary.patuh}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Rata-rata skor checklist: {summary.avgCompliance}%
          </p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Perlu Tindak Lanjut
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {summary.tindakLanjut}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Temuan TS / label / MSDS / segel</p>
        </div>
        <div className={`rounded-xl border p-4 ${surface}`}>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Belum Diperiksa Checklist
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {summary.belum}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Menunggu inspeksi berkala</p>
        </div>
      </div>

      {/* Actionable Follow-up Alert if any item needs attention */}
      {summary.tindakLanjut > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Terdapat <strong>{summary.tindakLanjut} item inventaris</strong> yang memerlukan tindak lanjut perbaikan (label GHS, pembaruan MSDS/masa berlaku, segel, atau kelengkapan Spill Kit).
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('Perlu Tindak Lanjut');
              setCurrentPage(1);
            }}
            className="h-7 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold whitespace-nowrap"
          >
            Tampilkan Item Tindak Lanjut
          </button>
        </div>
      )}

      {/* Centralized Monitoring Table */}
      <div className={`rounded-xl border p-3.5 ${surface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari aset B3/Spill Kit, unit, temuan, RTL..."
                className={`${inputClass} pl-8`}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'ALL' | InventoryCategoryKind);
                setCurrentPage(1);
              }}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="B3">B3 (Bahan Berbahaya & Beracun)</option>
              <option value="SPILL_KIT">Spill Kit</option>
            </select>
            <select
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[220px]"
            >
              <option value="ALL">Semua Unit ({unitOptions.length})</option>
              {unitOptions.map(([u, cnt]) => (
                <option key={u} value={u}>
                  {u} ({cnt})
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | MonitoringComplianceStatus);
                setCurrentPage(1);
              }}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="ALL">Semua Status Pemantauan</option>
              <option value="Patuh / Sesuai">Patuh / Sesuai</option>
              <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
              <option value="Belum Diperiksa">Belum Diperiksa</option>
            </select>
            <YearMonthFilter
              idPrefix="inventaris-monitoring"
              year={ym.year}
              month={ym.month}
              onYearChange={(v) => {
                ym.setYear(v);
                setCurrentPage(1);
              }}
              onMonthChange={(v) => {
                ym.setMonth(v);
                setCurrentPage(1);
              }}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={ym.shownCount}
              countNoun="aset"
            />
          </div>
          <button
            type="button"
            onClick={() => onOpenPrintReport(buildInventoryMonitoringReport(records, user.name))}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Pemantauan Terpusat
          </button>
        </div>

        <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[980px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3">Kategori & Aset</th>
                <th className="py-2.5 px-3">Lokasi & Kondisi Label/MSDS/Segel</th>
                <th className="py-2.5 px-3">Checklist Terakhir & Skor</th>
                <th className="py-2.5 px-3">Temuan & Tindak Lanjut</th>
                <th className="py-2.5 px-3">Status Pemantauan</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada data pemantauan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr
                    key={row.inventoryRecord.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-3 align-top max-w-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[#0054A6] dark:text-sky-400">
                          {row.assetCode}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {row.category === 'SPILL_KIT' ? 'Spill Kit' : 'B3'}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {row.itemName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{row.specSummary}</div>
                    </td>
                    <td className="py-3 px-3 align-top max-w-xs">
                      <div className="font-medium">{row.location}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {row.labelOrSealStatus}
                      </div>
                      <div className="text-[11px] text-slate-500">PIC: {row.pic}</div>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      {row.latestChecklist ? (
                        <div>
                          <div className="font-mono font-bold text-sm tabular-nums">
                            {row.compliancePct}%
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {row.latestChecklist.date} ({row.checklistCount}× cek)
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum ada checklist</span>
                      )}
                    </td>
                    <td className="py-3 px-3 align-top max-w-sm text-[11px]">
                      <div className="text-slate-700 dark:text-slate-200">{row.findingsSummary}</div>
                      <div className="text-[#0054A6] dark:text-sky-400 font-medium mt-1">
                        RTL: {row.followUpAction}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          row.monitoringStatus === 'Patuh / Sesuai'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                            : row.monitoringStatus === 'Perlu Tindak Lanjut'
                              ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-400/40'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-400/40'
                        }`}
                      >
                        {row.monitoringStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onStartChecklistForItem(row.inventoryRecord)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-[11px] font-semibold"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Periksa
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {ym.filtered.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Menampilkan{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono">
                {pageSize <= 0 ? 1 : (safePage - 1) * pageSize + 1}–
                {pageSize <= 0 ? ym.filtered.length : Math.min(safePage * pageSize, ym.filtered.length)}
              </strong>{' '}
              dari{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono">
                {ym.filtered.length}
              </strong>{' '}
              aset dipantau
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value={25}>25 / halaman</option>
                <option value={50}>50 / halaman</option>
                <option value={100}>100 / halaman</option>
                <option value={0}>Semua ({ym.filtered.length})</option>
              </select>
              {pageSize > 0 && totalPages > 1 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Sebelumnya
                  </button>
                  <span className="px-2 font-mono text-[11px]">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
