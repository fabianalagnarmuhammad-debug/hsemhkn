import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  Activity,
  Baby,
  CheckCircle2,
  ClipboardList,
  Edit3,
  HeartPulse,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
import {
  isDisasterDrillRecord,
  isHsiRecord,
  isHvaRecord,
} from '../data/emergencyDisasterConfig';
import {
  EVACUATION_CATEGORIES_ORDER,
  EVACUATION_CATEGORY_META,
  EVACUATION_CONDITIONS,
  EVACUATION_FLOORS_ORDER,
  summarizeEvacuationEquipment,
} from '../data/evacuationEquipmentSeed';
import type {
  EvacuationEquipmentCategory,
  EvacuationEquipmentCondition,
  EvacuationEquipmentFloor,
  EvacuationEquipmentItem,
  HseRecord,
  ModuleId,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildEvacuationInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { DisasterDrillSection, type DisasterDrillHandle } from './DisasterDrillSection';
import { PascaBencanaSection, type PascaBencanaHandle } from './PascaBencanaSection';
import { isPascaBencanaRecord } from '../data/pascaBencanaForms';
import {
  HospitalSafetyIndexSection,
  type HospitalSafetyIndexHandle,
} from './HospitalSafetyIndexSection';
import { HvaAnalysisSection, type HvaAnalysisHandle } from './HvaAnalysisSection';
import {
  HVA_FMS_META,
  HVA_FMS_ORDER,
  loadHvaCustomFms,
  computeHvaEventRiskPct,
  computeHvaOverallSummary,
  getHvaRiskTier,
  loadHvaWorkbooks,
} from '../data/hvaOfficial2026Data';
import {
  HSI_MODULES_META,
  HSI_MODULE_ORDER,
  HSI_SUBSECTIONS,
  computeHsiSummary,
  loadHsiWorkbooks,
} from '../data/hsiOfficial2026Data';
import {
  buildCountRecapSheet,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
  type ExportSheetData,
} from '../utils/exportAllData';
import { catalogFlow } from '../utils/exportFlows';
import {
  buildYearOptions,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import { MonthSelect } from './YearMonthFilter';
import { matchesYearMonth } from '../utils/yearMonthFilter';

interface EmergencyDisasterWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  items: EvacuationEquipmentItem[];
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateItem: (payload: Partial<EvacuationEquipmentItem>) => Promise<void>;
  onUpdateItem: (id: string, payload: Partial<EvacuationEquipmentItem>) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onAddRecord?: (moduleId: ModuleId, defaultSubCategory?: string) => void;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type DisasterPillar = 'hva' | 'disaster_drill' | 'evacuation_inventory' | 'hsi' | 'pasca_bencana';

interface DraftFormState {
  category: EvacuationEquipmentCategory;
  lantai: EvacuationEquipmentFloor;
  posisi: string;
  jenis: string;
  jumlah: string;
  keterangan: EvacuationEquipmentCondition;
  catatan: string;
}

const inputClass =
  'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

function getConditionStyles(cond: EvacuationEquipmentCondition): {
  bg: string;
  text: string;
  border: string;
} {
  if (cond === 'LAYAK PAKAI') {
    return {
      bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
      text: 'text-emerald-700 dark:text-emerald-300',
      border: 'border-emerald-400/50 dark:border-emerald-700/70',
    };
  }
  if (cond === 'PERLU PERBAIKAN') {
    return {
      bg: 'bg-amber-500/15 dark:bg-amber-500/20',
      text: 'text-amber-800 dark:text-amber-300',
      border: 'border-amber-400/60 dark:border-amber-700/70',
    };
  }
  return {
    bg: 'bg-red-500/15 dark:bg-red-500/20',
    text: 'text-red-700 dark:text-red-300',
    border: 'border-red-400/60 dark:border-red-700/70',
  };
}

export function EmergencyDisasterWorkspace({
  user,
  theme,
  items,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: EmergencyDisasterWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const [monthFilter, setMonthFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'k3_kedaruratan_bencana'),
    [allRecords]
  );
  const availableYears = useMemo(
    () =>
      buildYearOptions([
        ...moduleAllRecords.map((r) => recordYear(r)),
        ...Object.keys(loadHvaWorkbooks()).map(Number),
        ...Object.keys(loadHsiWorkbooks()).map(Number),
      ]),
    [moduleAllRecords]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );

  // Saringan bulan hanya mempersempit daftar record yang dirender
  // (daftar Disaster Drill). Hitungan pilar, statistik, dan ekspor tetap
  // memakai cakupan tahun (records / yearScopedModuleRecords / yearFilter)
  // seperti sebelumnya; inventaris evakuasi adalah data master dan tidak
  // disaring bulan. Tahun sudah diterapkan di records, jadi di sini hanya
  // bulan yang dicocokkan pada tanggal record (date, lalu createdAt).
  const displayedRecords = useMemo(
    () =>
      records.filter((r) =>
        matchesYearMonth(r.date ?? r.createdAt, 'SEMUA', monthFilter)
      ),
    [records, monthFilter]
  );
  const drillYearScopedCount = useMemo(
    () => records.filter(isDisasterDrillRecord).length,
    [records]
  );
  const drillDisplayedCount = useMemo(
    () => displayedRecords.filter(isDisasterDrillRecord).length,
    [displayedRecords]
  );

  const buildEvacuationSheets = (): ExportSheetData[] => [
    objectsToSheet(
      'Inventaris Evakuasi',
      items as unknown as Record<string, unknown>[],
      undefined,
      'Inventaris peralatan evakuasi (data master, tidak terikat tahun).'
    ),
    ...EVACUATION_CATEGORIES_ORDER.map((cat) =>
      objectsToSheet(
        EVACUATION_CATEGORY_META[cat].shortLabel,
        items.filter((i) => i.category === cat) as unknown as Record<string, unknown>[]
      )
    ),
    buildCountRecapSheet('Rekap Evakuasi', items, [
      { label: 'Per Kategori', keyFn: (i) => EVACUATION_CATEGORY_META[i.category].shortLabel },
      { label: 'Per Kondisi', keyFn: (i) => i.keterangan },
      { label: 'Per Lantai', keyFn: (i) => i.lantai },
    ], [['Total unit peralatan', items.reduce((s, i) => s + (i.jumlah ?? 0), 0)]]),
  ];

  const buildHvaSheetsForExport = (): ExportSheetData[] => {
    const fromSection = hvaRef.current?.getExportSheets();
    if (fromSection && fromSection.length > 0) return fromSection;
    const workbooks = loadHvaWorkbooks();
    const years = Object.keys(workbooks).map(Number).filter(Number.isFinite).sort((a, b) => b - a);
    const year = yearFilter !== 'SEMUA' ? Number(yearFilter) : years[0] ?? 2026;
    const wb = workbooks[year];
    const headers = ['Kode FMS', 'Kategori FMS', 'Peristiwa (Hazard)', 'Probabilitas', 'Dampak Manusia', 'Dampak Properti', 'Dampak Bisnis', 'Kesiapsiagaan', 'Respons Internal', 'Respons Eksternal', 'Risiko Relatif (%)', 'Tingkat Risiko', 'Catatan'];
    if (!wb) {
      return [{ name: 'Data HVA', headers, rows: [], note: `Belum ada data instrumen HVA untuk Tahun ${year}.` }];
    }
    const customFms = loadHvaCustomFms();
    const fmsOrder = [...HVA_FMS_ORDER, ...customFms.map((m) => m.id)];
    const fmsMeta: Record<string, (typeof HVA_FMS_META)['fms5']> = {
      ...HVA_FMS_META,
    };
    for (const m of customFms) fmsMeta[m.id] = m;
    const summary = computeHvaOverallSummary(wb, fmsOrder);
    const rows = fmsOrder.flatMap((fmsId) =>
      (wb.categories[fmsId] ?? []).map((r) => {
        const pct = computeHvaEventRiskPct(r);
        return [fmsMeta[fmsId].code, fmsMeta[fmsId].indonesianTitle, r.event, r.probability, r.humanImpact, r.propertyImpact, r.businessImpact, r.preparedness, r.internalResponse, r.externalResponse, Math.round(pct * 100) / 100, getHvaRiskTier(pct).label, r.notes ?? ''];
      })
    );
    return [
      { name: 'Data HVA', headers, rows, note: `Instrumen HVA Tahun ${year} (JCI FMS 5-12${customFms.length > 0 ? ' + FMS tambahan' : ''}).` },
      {
        name: 'Rekapitulasi HVA',
        headers: ['Kode FMS', 'Kategori FMS', 'Jumlah Peristiwa', 'Risiko Relatif (%)'],
        rows: fmsOrder.map((id) => [fmsMeta[id].code, fmsMeta[id].indonesianTitle, summary.byCategory[id].eventCount, summary.byCategory[id].relativeRiskPct]),
      },
    ];
  };

  const buildHsiSheetsForExport = (): ExportSheetData[] => {
    const fromSection = hsiRef.current?.getExportSheets();
    if (fromSection && fromSection.length > 0) return fromSection;
    const workbooks = loadHsiWorkbooks();
    const years = Object.keys(workbooks).map(Number).filter(Number.isFinite).sort((a, b) => b - a);
    const year = yearFilter !== 'SEMUA' ? Number(yearFilter) : years[0] ?? 2026;
    const wb = workbooks[year];
    const headers = ['No', 'Modul', 'Subbagian', 'Item Penilaian', 'Bahaya', 'Bobot', 'Penilaian'];
    if (!wb) {
      return [{ name: 'Data HSI', headers, rows: [], note: `Belum ada data instrumen HSI untuk Tahun ${year}.` }];
    }
    const summary = computeHsiSummary(wb);
    const ratingId = (r: string) => (r === 'low' ? 'Rendah' : r === 'average' ? 'Sedang' : r === 'high' ? 'Tinggi' : 'Tidak diisi');
    return [
      {
        name: 'Data HSI',
        headers,
        rows: [...wb.items].sort((a, b) => a.number - b.number).map((it) => [
          it.number, HSI_MODULES_META[it.moduleId]?.indonesianTitle ?? it.moduleId,
          HSI_SUBSECTIONS.find((s) => s.id === it.subSectionId)?.title ?? it.subSectionId,
          it.title, it.hazard, it.weight, ratingId(it.rating),
        ]),
        note: `Instrumen HSI Tahun ${year} (WHO/PAHO Modul 2, 3, 4).`,
      },
      {
        name: 'Ringkasan per Modul HSI',
        headers: ['Modul', 'Total Item', 'Rendah', 'Sedang', 'Tinggi', 'Tidak Diisi', 'Indeks Keamanan', 'Indeks Kerentanan', 'Kategori'],
        rows: HSI_MODULE_ORDER.map((modId) => {
          const st = summary.byModule[modId];
          return [HSI_MODULES_META[modId].indonesianTitle, st.totalItems, st.countLow, st.countAverage, st.countHigh, st.countBlank, Math.round(st.safetyIndex * 1000) / 1000, Math.round(st.vulnerabilityIndex * 1000) / 1000, st.category];
        }),
      },
    ];
  };

  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: catalogFlow('k3_kedaruratan_bencana'),
      title: 'Export Semua Data - Penanganan Kedaruratan Bencana',
      slug: 'kedaruratan-bencana',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords, { dataSheetName: 'Data Simulasi & Catatan' }),
        ...buildEvacuationSheets(),
        ...buildHvaSheetsForExport(),
        ...buildHsiSheetsForExport(),
      ],
    }, format);
  };

  const handleExportSubbagian = async (format: ExportFormat) => {
    if (activePillar === 'hva') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_kedaruratan_bencana'),
        title: 'Export Subbagian - Hazard Vulnerability Assessment (HVA)',
        slug: 'kedaruratan-hva',
        yearLabel: String(hvaRef.current?.getActiveYear() ?? yearFilterLabel(yearFilter)),
        preparedBy: user.name,
        sheets: buildHvaSheetsForExport(),
      }, format);
      return;
    }
    if (activePillar === 'hsi') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_kedaruratan_bencana'),
        title: 'Export Subbagian - Hospital Safety Index (HSI)',
        slug: 'kedaruratan-hsi',
        yearLabel: String(hsiRef.current?.getActiveYear() ?? yearFilterLabel(yearFilter)),
        preparedBy: user.name,
        sheets: buildHsiSheetsForExport(),
      }, format);
      return;
    }
    if (activePillar === 'evacuation_inventory') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_kedaruratan_bencana'),
        title: 'Export Subbagian - Inventaris Peralatan Evakuasi',
        slug: 'kedaruratan-evakuasi',
        yearLabel: 'semua',
        preparedBy: user.name,
        sheets: buildEvacuationSheets(),
      }, format);
      return;
    }
    await downloadExportWorkbook({
      flows: catalogFlow('k3_kedaruratan_bencana'),
      title: 'Export Subbagian - Simulasi Bencana (Disaster Drill)',
      slug: 'kedaruratan-drill',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter(isDisasterDrillRecord)),
    }, format);
  };

  const [activePillar, setActivePillar] = useState<DisasterPillar>('hva');
  const hvaRef = useRef<HvaAnalysisHandle | null>(null);
  const drillRef = useRef<DisasterDrillHandle | null>(null);
  const hsiRef = useRef<HospitalSafetyIndexHandle | null>(null);
  const pascaRef = useRef<PascaBencanaHandle | null>(null);

  // Evacuation equipment sub-tab state (preserved inside Pillar 3)
  const [activeCategory, setActiveCategory] = useState<EvacuationEquipmentCategory>('TANDU');
  const [floorFilter, setFloorFilter] = useState<string>('SEMUA');
  const [conditionFilter, setConditionFilter] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state for Add / Edit Evacuation Equipment
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EvacuationEquipmentItem | null>(null);
  const [draft, setDraft] = useState<DraftFormState>({
    category: 'TANDU',
    lantai: 'LANTAI 1',
    posisi: '',
    jenis: 'DOUBLE FOLDED STRETCHER',
    jumlah: '1',
    keterangan: 'LAYAK PAKAI',
    catatan: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteItemName, setDeleteItemName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAdmin = user.role === 'ADMIN';

  const overallSummary = useMemo(() => summarizeEvacuationEquipment(items), [items]);
  const summaryByCategory = useMemo(
    () => ({
      TANDU: summarizeEvacuationEquipment(items.filter((i) => i.category === 'TANDU')),
      BABEVAC: summarizeEvacuationEquipment(items.filter((i) => i.category === 'BABEVAC')),
      SKI_SHEET: summarizeEvacuationEquipment(items.filter((i) => i.category === 'SKI_SHEET')),
    }),
    [items]
  );

  const [hvaEventCount, setHvaEventCount] = useState<number>(() => {
    const wbs = loadHvaWorkbooks();
    const target = wbs[2026] ?? Object.values(wbs)[0];
    return target ? computeHvaOverallSummary(target).totalEvents : 114;
  });

  const [hsiItemCount, setHsiItemCount] = useState<number>(() => {
    const wbs = loadHsiWorkbooks();
    const target = wbs[2026] ?? Object.values(wbs)[0];
    return target ? computeHsiSummary(target).totalItems : 151;
  });

  const pillarCounts = useMemo(
    () => ({
      hva: hvaEventCount,
      disaster_drill: records.filter(isDisasterDrillRecord).length,
      evacuation_inventory: overallSummary.totalUnits,
      hsi: hsiItemCount,
      pasca_bencana: records.filter(isPascaBencanaRecord).length,
    }),
    [hvaEventCount, hsiItemCount, records, overallSummary.totalUnits]
  );

  // Route incoming record deep-link from Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isHvaRecord(target)) setActivePillar('hva');
      else if (isHsiRecord(target)) setActivePillar('hsi');
      else if (isDisasterDrillRecord(target)) setActivePillar('disaster_drill');
      else if (isPascaBencanaRecord(target)) setActivePillar('pasca_bencana');
      onClearInitialInspect?.();
    }
  }, [initialInspectRecordId, records, onClearInitialInspect]);

  const activeCategoryItems = useMemo(
    () => items.filter((i) => i.category === activeCategory),
    [items, activeCategory]
  );

  const availableFloors = useMemo(() => {
    const present = new Set(activeCategoryItems.map((i) => i.lantai));
    return EVACUATION_FLOORS_ORDER.filter((fl) => present.has(fl));
  }, [activeCategoryItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeCategoryItems.filter((item) => {
      if (floorFilter !== 'SEMUA' && item.lantai !== floorFilter) return false;
      if (conditionFilter !== 'SEMUA' && item.keterangan !== conditionFilter) return false;
      if (q) {
        const hay =
          `${item.lantai} ${item.posisi} ${item.jenis} ${item.keterangan} ${item.catatan || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeCategoryItems, floorFilter, conditionFilter, searchQuery]);

  const floorGroupTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of filteredItems) {
      map.set(item.lantai, (map.get(item.lantai) ?? 0) + item.jumlah);
    }
    return map;
  }, [filteredItems]);

  const filteredSummary = useMemo(
    () => summarizeEvacuationEquipment(filteredItems),
    [filteredItems]
  );

  const handleSelectCategory = (cat: EvacuationEquipmentCategory) => {
    setActiveCategory(cat);
    setFloorFilter('SEMUA');
    setConditionFilter('SEMUA');
    setSearchQuery('');
    setConfirmDeleteId(null);
  };

  const openCreateModal = (cat: EvacuationEquipmentCategory) => {
    const defaultJenis = EVACUATION_CATEGORY_META[cat].defaultJenisOptions[0] || '';
    setEditingItem(null);
    setDraft({
      category: cat,
      lantai: 'LANTAI 1',
      posisi: '',
      jenis: defaultJenis,
      jumlah: '1',
      keterangan: 'LAYAK PAKAI',
      catatan: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: EvacuationEquipmentItem) => {
    setEditingItem(item);
    setDraft({
      category: item.category,
      lantai: item.lantai,
      posisi: item.posisi,
      jenis: item.jenis,
      jumlah: String(item.jumlah),
      keterangan: item.keterangan,
      catatan: item.catatan || '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const posisi = draft.posisi.trim().toUpperCase();
    const jenis = draft.jenis.trim().toUpperCase();
    const jumlah = Number(draft.jumlah);

    if (!posisi || !jenis) {
      setFormError('Posisi dan Jenis alat evakuasi wajib diisi.');
      return;
    }
    if (!Number.isFinite(jumlah) || jumlah < 0 || jumlah > 999) {
      setFormError('Jumlah unit harus berupa angka antara 0 sampai 999.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<EvacuationEquipmentItem> = {
        category: draft.category,
        lantai: draft.lantai,
        posisi,
        jenis,
        jumlah: Math.round(jumlah),
        keterangan: draft.keterangan,
        catatan: draft.catatan.trim() || undefined,
      };
      if (editingItem) {
        await onUpdateItem(editingItem.id, payload);
      } else {
        await onCreateItem(payload);
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data inventaris.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteItem(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportEvacuation = () => {
    const floorLabel = floorFilter === 'SEMUA' ? 'Semua Lantai' : floorFilter;
    onOpenPrintReport(
      buildEvacuationInventoryReport(filteredItems, {
        category: activeCategory,
        floorLabel,
        preparedBy: user.name,
      })
    );
  };

  const handleExportAllCombined = () => {
    onOpenPrintReport(
      buildEvacuationInventoryReport(items, {
        category: 'ALL',
        floorLabel: 'Semua Lantai',
        preparedBy: user.name,
      })
    );
  };

  const handleExportCurrent = () => {
    if (activePillar === 'hva') {
      hvaRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'disaster_drill') {
      drillRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'hsi') {
      hsiRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'pasca_bencana') {
      pascaRef.current?.openExportReport();
      return;
    }
    handleExportEvacuation();
  };

  const primaryActionLabel = useMemo(() => {
    if (activePillar === 'hva') return 'Input Analisis HVA';
    if (activePillar === 'disaster_drill') return 'Isi Laporan Drill Bencana';
    if (activePillar === 'hsi') return 'Isi Penilaian HSI';
    if (activePillar === 'pasca_bencana') return 'Isi Dokumen Pasca Bencana';
    return `Tambah ${EVACUATION_CATEGORY_META[activeCategory].shortLabel}`;
  }, [activePillar, activeCategory]);

  const showPrimaryAction = activePillar !== 'disaster_drill' || isAdmin;

  const handlePrimaryAction = () => {
    if (activePillar === 'hva') {
      hvaRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'disaster_drill') {
      drillRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'hsi') {
      hsiRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'pasca_bencana') {
      pascaRef.current?.openCreateModal();
      return;
    }
    openCreateModal(activeCategory);
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
            <ModuleHeaderCard
        icon={Siren}
        tone="orange"
        groupLabel="HSE · MHKN"
        title="Penanganan Kedaruratan Bencana"
        actions={
          <>
            <YearSelect id="kedaruratan-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <MonthSelect id="kedaruratan-month-filter" value={monthFilter} onChange={setMonthFilter} />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
              Menampilkan {drillDisplayedCount} dari {drillYearScopedCount} data
            </span>
            <ExportAllButton onExport={handleExportAllData} label="Export Semua Data" />
            <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
            <button
              type="button"
              onClick={handleExportCurrent}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Pratinjau &amp; Export</span>
            </button>

            {showPrimaryAction && (
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{primaryActionLabel}</span>
              </button>
            )}

          </>
        }
      >
        {[
          {
            id: 'hva' as const,
            num: '1',
            label: 'Identifikasi Risiko Bencana Internal & Eksternal (HVA)',
            count: pillarCounts.hva,
            Icon: Activity,
          },
          {
            id: 'disaster_drill' as const,
            num: '2',
            label: 'Simulasi Wabah & Kedaruratan Bencana (Disaster Drill)',
            count: pillarCounts.disaster_drill,
            Icon: Siren,
          },
          {
            id: 'evacuation_inventory' as const,
            num: '3',
            label: 'Inventaris Alat Evakuasi',
            count: pillarCounts.evacuation_inventory,
            Icon: HeartPulse,
          },
          {
            id: 'hsi' as const,
            num: '4',
            label: 'Hospital Safety Index (HSI)',
            count: pillarCounts.hsi,
            Icon: ShieldCheck,
          },
          {
            id: 'pasca_bencana' as const,
            num: '5',
            label: 'Dokumen Pasca Bencana',
            count: pillarCounts.pasca_bencana,
            Icon: ClipboardList,
          },
        ].map(({ id, num, label, count, Icon }) => {
          const active = activePillar === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActivePillar(id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-normal text-left max-w-full cursor-pointer ${
                active
                  ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-orange-500/60 hover:text-orange-600 dark:hover:text-orange-300'
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-orange-50 dark:bg-slate-800 text-orange-600 dark:text-orange-300'
                }`}
              >
                {num}
              </span>
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

      </ModuleHeaderCard>

      {/* PILLAR 1: HVA INTERNAL & EKSTERNAL */}
      {activePillar === 'hva' ? (
        <HvaAnalysisSection
          ref={hvaRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
                    onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
          onEventCountChange={setHvaEventCount}
        />
      ) : activePillar === 'disaster_drill' ? (
        /* PILLAR 2: SIMULASI WABAH & KEDARURATAN BENCANA */
        <DisasterDrillSection
          ref={drillRef}
          user={user}
          theme={theme}
          records={displayedRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'pasca_bencana' ? (
        /* PILLAR 5: DOKUMEN PASCA BENCANA (036/037/038/039) */
        <PascaBencanaSection
          ref={pascaRef}
          user={user}
          theme={theme}
          records={displayedRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'hsi' ? (
        /* PILLAR 4: HOSPITAL SAFETY INDEX (HSI) */
        <HospitalSafetyIndexSection
          ref={hsiRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
                    onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
          onItemCountChange={setHsiItemCount}
        />
      ) : (
        /* PILLAR 3: INVENTARIS ALAT EVAKUASI (PRESERVED) */
        <div className="space-y-4">
          {/* 4-Column Summary + Category Tabs */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {EVACUATION_CATEGORY_META[activeCategory].documentTitle}
              </h3>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportAllCombined}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                  <span>Export Rekap Gabungan</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectCategory('TANDU')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  activeCategory === 'TANDU'
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5" />
                <span>Tandu ({summaryByCategory.TANDU.totalUnits})</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategory('BABEVAC')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  activeCategory === 'BABEVAC'
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Baby className="w-3.5 h-3.5" />
                <span>Evakuasi Bayi / Babevac ({summaryByCategory.BABEVAC.totalUnits})</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategory('SKI_SHEET')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  activeCategory === 'SKI_SHEET'
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Ski Sheet Evacuation ({summaryByCategory.SKI_SHEET.totalUnits})</span>
              </button>
            </div>

            {/* Filters Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={floorFilter}
                  onChange={(e) => setFloorFilter(e.target.value)}
                  aria-label="Filter lantai"
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                >
                  <option value="SEMUA">Semua Lantai ({activeCategoryItems.length})</option>
                  {availableFloors.map((fl) => (
                    <option key={fl} value={fl}>
                      {fl}
                    </option>
                  ))}
                </select>

                <select
                  value={conditionFilter}
                  onChange={(e) => setConditionFilter(e.target.value)}
                  aria-label="Filter kondisi"
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                >
                  <option value="SEMUA">Semua Kondisi</option>
                  {EVACUATION_CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari lantai, posisi, atau jenis alat..."
                  aria-label="Cari alat evakuasi"
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                />
              </div>
            </div>

            {/* Official Inventory Table */}
            <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
              {filteredItems.length === 0 ? (
                <div className="py-12 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Tidak ada data alat evakuasi pada filter ini
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ubah filter pencarian atau tambahkan data inventaris baru.
                  </p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse min-w-[780px] text-xs">
                  <thead>
                    <tr className="bg-[#003B73] text-white">
                      <th className="py-2.5 px-3 text-center font-semibold w-12">NO</th>
                      <th className="py-2.5 px-3 font-semibold">LANTAI</th>
                      <th className="py-2.5 px-3 font-semibold">POSISI</th>
                      <th className="py-2.5 px-3 font-semibold">JENIS</th>
                      <th className="py-2.5 px-3 text-center font-semibold">JUMLAH</th>
                      <th className="py-2.5 px-3 text-center font-semibold">KET</th>
                      <th className="py-2.5 px-3 text-center font-semibold">TOTAL LANTAI</th>
                      <th className="py-2.5 px-3 text-right font-semibold">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredItems.map((item, idx) => {
                      const condStyle = getConditionStyles(item.keterangan);
                      const isDeletingThis = confirmDeleteId === item.id;
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.lantai}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                            {item.posisi}
                            {item.catatan && (
                              <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.catatan}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 font-medium">
                            {item.jenis}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                            {item.jumlah}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${condStyle.text}`}
                            >
                              {item.keterangan === 'LAYAK PAKAI' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{item.keterangan}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {floorGroupTotals.get(item.lantai) ?? item.jumlah}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-400 hover:underline font-semibold cursor-pointer"
                                  aria-label={`Ubah ${item.posisi}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Ubah</span>
                                </button>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteId(item.id);
                                      setDeleteItemName(`${item.jenis} — ${item.posisi}, ${item.lantai}`);
                                    }}
                                    className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline font-semibold cursor-pointer"
                                    aria-label={`Hapus ${item.posisi}`}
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
                  <tfoot>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                      <td colSpan={4} className="py-2.5 px-3 text-right">
                        JUMLAH TOTAL
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0054A6] dark:text-sky-300">
                        {filteredSummary.totalUnits}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[11px] text-emerald-700 dark:text-emerald-300">
                        {filteredSummary.layakUnits} LAYAK PAKAI
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                        {filteredSummary.totalUnits}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT EVACUATION EQUIPMENT MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? 'Ubah Data Alat Evakuasi' : 'Tambah Data Alat Evakuasi'}
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {editingItem ? 'Ubah Inventaris Alat Evakuasi' : 'Tambah Inventaris Alat Evakuasi'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tandu, Evakuasi Bayi (Babevac), atau Ski Sheet Evacuation MHKN
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Kategori Inventaris
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) => {
                      const nextCat = e.target.value as EvacuationEquipmentCategory;
                      setDraft((prev) => ({
                        ...prev,
                        category: nextCat,
                        jenis: EVACUATION_CATEGORY_META[nextCat].defaultJenisOptions[0] || prev.jenis,
                      }));
                    }}
                    className={inputClass}
                  >
                    {EVACUATION_CATEGORIES_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {EVACUATION_CATEGORY_META[cat].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Lantai / Area
                  </label>
                  <select
                    value={draft.lantai}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        lantai: e.target.value as EvacuationEquipmentFloor,
                      }))
                    }
                    className={inputClass}
                  >
                    {EVACUATION_FLOORS_ORDER.map((fl) => (
                      <option key={fl} value={fl}>
                        {fl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Posisi / Unit Penempatan
                </label>
                <input
                  type="text"
                  required
                  value={draft.posisi}
                  onChange={(e) => setDraft((prev) => ({ ...prev, posisi: e.target.value }))}
                  placeholder="Contoh: IGD, ICU, NICU/PICU, ISOLASI IPD 7..."
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Jenis Alat Evakuasi
                </label>
                <input
                  type="text"
                  required
                  list="evac-jenis-options"
                  value={draft.jenis}
                  onChange={(e) => setDraft((prev) => ({ ...prev, jenis: e.target.value }))}
                  placeholder="Contoh: DOUBLE FOLDED STRETCHER, BUSCOT BABEVACCOT, EVACUATION SHEET"
                  className={inputClass}
                />
                <datalist id="evac-jenis-options">
                  {EVACUATION_CATEGORY_META[draft.category].defaultJenisOptions.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Jumlah Unit
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    required
                    value={draft.jumlah}
                    onChange={(e) => setDraft((prev) => ({ ...prev, jumlah: e.target.value }))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Keterangan / Kondisi
                  </label>
                  <select
                    value={draft.keterangan}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        keterangan: e.target.value as EvacuationEquipmentCondition,
                      }))
                    }
                    className={inputClass}
                  >
                    {EVACUATION_CONDITIONS.map((cond) => (
                      <option key={cond} value={cond}>
                        {cond}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={draft.catatan}
                  onChange={(e) => setDraft((prev) => ({ ...prev, catatan: e.target.value }))}
                  placeholder="Catatan inspeksi atau kelengkapan alat..."
                  className={inputClass}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={confirmDeleteId !== null}
        itemName={deleteItemName || 'Peralatan evakuasi'}
        deleting={deletingId !== null}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) void handleConfirmDelete(confirmDeleteId);
        }}
      />

    </div>
  );
}
