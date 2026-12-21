import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  ChevronRight,
  ClipboardCheck,
  CopyPlus,
  Edit3,
  FileDown,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEFAULT_HORIZONTAL_WEIGHTS,
  HSI_CATEGORY_RECOMMENDATIONS,
  HSI_MODULES_META,
  HSI_MODULE_ORDER,
  HSI_SUBSECTIONS,
  MODEL_1_VERTICAL_WEIGHTS,
  MODEL_2_VERTICAL_WEIGHTS,
  computeHsiSummary,
  createOfficialHsi2026Workbook,
  getHsiCategoryStyle,
  loadHsiWorkbooks,
  saveHsiWorkbooks,
  type HsiChecklistItem,
  type HsiModuleId,
  type HsiRating,
  type HsiSignatory,
  type HsiYearWorkbook,
} from '../data/hsiOfficial2026Data';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import {
  buildOfficialHsiWorkbookReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { normalizeOfficialSignatoryTitle } from '../utils/signerTitles';
import {
  buildRecapSheet,
  downloadExportWorkbook,
  type ExportFormat,
  type ExportSheetData,
} from '../utils/exportAllData';
import { subflowFlow } from '../utils/exportFlows';
import { buildYearOptions } from '../utils/yearOptions';
import { extractMonth } from '../utils/yearMonthFilter';
import { ExportAllButton } from './ExportAllButton';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface HospitalSafetyIndexHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
  /** Sheet Excel seluruh data HSI tahun aktif (untuk Export Semua Data). */
  getExportSheets: () => ExportSheetData[];
  getActiveYear: () => number;
}

interface HospitalSafetyIndexSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onItemCountChange?: (count: number) => void;
}

type HsiSubTab = 'summary' | 'checklist' | 'calculation' | 'weights' | 'approval';
type RatingFilter = 'ALL' | HsiRating;

interface DraftNewHsiItem {
  moduleId: HsiModuleId;
  subSectionId: string;
  title: string;
  hazard: string;
  weight: string;
  rating: HsiRating;
  criteriaLow: string;
  criteriaAverage: string;
  criteriaHigh: string;
  allowBlank: boolean;
}

function createEmptyItemDraft(moduleId: HsiModuleId): DraftNewHsiItem {
  const firstSub =
    HSI_SUBSECTIONS.find((s) => s.moduleId === moduleId)?.id ?? '2.1';
  return {
    moduleId,
    subSectionId: firstSub,
    title: '',
    hazard: 'A',
    weight: '1.0',
    rating: 'average',
    criteriaLow: 'Kondisi belum memadai atau prosedur belum tersedia.',
    criteriaAverage: 'Kondisi cukup memadai dengan perlindungan parsial.',
    criteriaHigh: 'Kondisi sangat baik, teruji rutin, dan siap operasional penuh.',
    allowBlank: false,
  };
}

function fmt2(v: number): string {
  return v.toFixed(2);
}

function fmt3(v: number): string {
  return v.toFixed(3);
}

function ratingLabelId(r: HsiRating): string {
  if (r === 'low') return 'Rendah';
  if (r === 'average') return 'Sedang';
  if (r === 'high') return 'Tinggi';
  return 'Tidak diisi';
}

export const HospitalSafetyIndexSection = forwardRef<
  HospitalSafetyIndexHandle,
  HospitalSafetyIndexSectionProps
>(function HospitalSafetyIndexSection(
  { user, theme, onOpenPrintReport, onItemCountChange },
  ref
) {
  const isDark = theme === 'dark';

  const [workbooks, setWorkbooks] = useState<Record<number, HsiYearWorkbook>>(() =>
    loadHsiWorkbooks()
  );

  const workbookYears = useMemo(
    () =>
      Object.keys(workbooks)
        .map(Number)
        .filter(Number.isFinite)
        .sort((a, b) => b - a),
    [workbooks]
  );
  // Dropdown tahun memakai rentang bersama (s.d. tahun berjalan + 10);
  // tahun tanpa workbook tampil sebagai keadaan kosong, bukan data karangan.
  const availableYears = useMemo(
    () => buildYearOptions(workbookYears),
    [workbookYears]
  );

  const [activeYear, setActiveYear] = useState<number>(() =>
    workbooks[2026] ? 2026 : workbookYears[0] ?? 2026
  );
  const [activeSubTab, setActiveSubTab] = useState<HsiSubTab>('summary');
  const [selectedModuleId, setSelectedModuleId] = useState<HsiModuleId>('module2');
  const [subSectionFilter, setSubSectionFilter] = useState<string>('ALL');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRubricInChecklist, setShowRubricInChecklist] = useState(true);
  const [isNarrowScreen, setIsNarrowScreen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Weight table filters
  const [weightModuleFilter, setWeightModuleFilter] = useState<'ALL' | HsiModuleId>('ALL');
  const [weightSearch, setWeightSearch] = useState('');

  // Inline item edit & delete
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingWeight, setEditingWeight] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteItemName, setDeleteItemName] = useState('');
  const [deleteWorkbookOpen, setDeleteWorkbookOpen] = useState(false);

  // Reset 2026 confirmation
  const [confirmReset2026, setConfirmReset2026] = useState(false);

  // Add Year Modal
  const [addYearModalOpen, setAddYearModalOpen] = useState(false);
  const [newYearInput, setNewYearInput] = useState('');
  const [newYearMode, setNewYearMode] = useState<'clone' | 'official'>('clone');
  const [newYearError, setNewYearError] = useState<string | null>(null);

  // Add Item Modal
  const [addItemModalOpen, setAddItemModalOpen] = useState(false);
  const [itemDraft, setItemDraft] = useState<DraftNewHsiItem>(() =>
    createEmptyItemDraft('module2')
  );
  const [itemFormError, setItemFormError] = useState<string | null>(null);

  // Signatories editing
  const [editingSignatories, setEditingSignatories] = useState(false);
  const [signatoriesDraft, setSignatoriesDraft] = useState<HsiSignatory[]>([]);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Persist to localStorage
  useEffect(() => {
    saveHsiWorkbooks(workbooks);
  }, [workbooks]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const currentWorkbook: HsiYearWorkbook = useMemo(
    () => workbooks[activeYear] ?? createOfficialHsi2026Workbook(activeYear),
    [workbooks, activeYear]
  );

  const summary = useMemo(
    () => computeHsiSummary(currentWorkbook),
    [currentWorkbook]
  );
  const hasWorkbook = Boolean(workbooks[activeYear]);

  useEffect(() => {
    onItemCountChange?.(hasWorkbook ? summary.totalItems : 0);
  }, [summary.totalItems, hasWorkbook, onItemCountChange]);

  const buildHsiExportSheets = (): ExportSheetData[] => {
    const headers = [
      'No', 'Modul', 'Subbagian', 'Item Penilaian', 'Bahaya', 'Bobot',
      'Penilaian', 'Kriteria Rendah', 'Kriteria Sedang', 'Kriteria Tinggi', 'Catatan Kosong',
    ];
    const rowOf = (it: HsiChecklistItem) => [
      it.number,
      HSI_MODULES_META[it.moduleId]?.indonesianTitle ?? it.moduleId,
      HSI_SUBSECTIONS.find((s) => s.id === it.subSectionId)?.title ?? it.subSectionId,
      it.title, it.hazard, it.weight, ratingLabelId(it.rating),
      it.criteriaLow, it.criteriaAverage, it.criteriaHigh, it.blankNote ?? '',
    ];
    if (!hasWorkbook) {
      return [
        { name: 'Data HSI', headers, rows: [], note: `Belum ada data instrumen HSI untuk Tahun ${activeYear}. Buat buku kerja tahun ini melalui tombol Tahun Baru untuk mulai mengisi.` },
        buildRecapSheet('Rekapitulasi HSI', [['Total item', 0]], []),
      ];
    }
    const items = [...currentWorkbook.items].sort((a, b) => a.number - b.number);
    return [
      { name: 'Data HSI', headers, rows: items.map(rowOf), note: `Instrumen HSI Tahun ${activeYear} (WHO/PAHO Modul 2, 3, 4).` },
      ...HSI_MODULE_ORDER.map((modId) => ({
        name: HSI_MODULES_META[modId].code,
        headers,
        rows: items.filter((it) => it.moduleId === modId).map(rowOf),
      })),
      {
        name: 'Ringkasan per Modul HSI',
        headers: ['Modul', 'Total Item', 'Rendah', 'Sedang', 'Tinggi', 'Tidak Diisi', 'Indeks Keamanan', 'Indeks Kerentanan', 'Kategori'],
        rows: HSI_MODULE_ORDER.map((modId) => {
          const st = summary.byModule[modId];
          return [
            HSI_MODULES_META[modId].indonesianTitle, st.totalItems, st.countLow,
            st.countAverage, st.countHigh, st.countBlank,
            Math.round(st.safetyIndex * 1000) / 1000,
            Math.round(st.vulnerabilityIndex * 1000) / 1000, st.category,
          ];
        }),
      },
      buildRecapSheet(
        'Rekapitulasi HSI',
        [
          ['Total item', summary.totalItems],
          ['Indeks keamanan keseluruhan', Math.round(summary.overallSafetyIndex * 1000) / 1000],
          ['Indeks kerentanan keseluruhan', Math.round(summary.overallVulnerabilityIndex * 1000) / 1000],
          ['Kategori keseluruhan', summary.overallCategory],
          ['Modul terlemah', HSI_MODULES_META[summary.weakestModule.moduleId]?.indonesianTitle ?? '-'],
        ],
        [
          { label: 'Penilaian per Modul (Rendah)', entries: HSI_MODULE_ORDER.map((id) => [HSI_MODULES_META[id].code, summary.byModule[id].countLow] as [string, number]) },
          { label: 'Penilaian per Modul (Sedang)', entries: HSI_MODULE_ORDER.map((id) => [HSI_MODULES_META[id].code, summary.byModule[id].countAverage] as [string, number]) },
          { label: 'Penilaian per Modul (Tinggi)', entries: HSI_MODULE_ORDER.map((id) => [HSI_MODULES_META[id].code, summary.byModule[id].countHigh] as [string, number]) },
        ]
      ),
    ];
  };

  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: subflowFlow('k3_kedaruratan_bencana', 'emg_hsi'),
      title: `Export Semua Data - Hospital Safety Index (HSI) ${activeYear}`,
      slug: 'hsi',
      yearLabel: String(activeYear),
      preparedBy: user.name,
      sheets: buildHsiExportSheets(),
    }, format);
  };

  const overallGradeStyle = getHsiCategoryStyle(summary.overallCategory);
  const overallRec = HSI_CATEGORY_RECOMMENDATIONS[summary.overallCategory];

  // Sub-sections belonging to selected module
  const activeModuleSubSections = useMemo(
    () => HSI_SUBSECTIONS.filter((s) => s.moduleId === selectedModuleId),
    [selectedModuleId]
  );

  // Filtered checklist items for active module
  const filteredChecklistItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentWorkbook.items
      .filter((it) => {
        if (it.moduleId !== selectedModuleId) return false;
        if (subSectionFilter !== 'ALL' && it.subSectionId !== subSectionFilter)
          return false;
        if (ratingFilter !== 'ALL' && it.rating !== ratingFilter) return false;
        if (q) {
          const hay =
            `${it.number} ${it.subSectionId} ${it.title} ${it.criteriaLow} ${it.criteriaAverage} ${it.criteriaHigh}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.number - b.number);
  }, [
    currentWorkbook.items,
    selectedModuleId,
    subSectionFilter,
    ratingFilter,
    searchQuery,
  ]);

  // Saringan Tahun+Bulan daftar periksa HSI: dirangkai sesudah pencarian/
  // sub-bagian/penilaian dan hanya menyaring tampilan daftar (ringkasan,
  // diagram, dan ekspor tetap memakai buku kerja tahun aktif utuh).
  // HSI dinilai per tahun dan buku kerjanya tidak punya field tanggal
  // penilaian, jadi tahun memakai tahun penilaian buku kerja dan bulan
  // memakai bulan updatedAt buku kerja (terakhir diperbarui).
  const ym = useYearMonthFilter(
    filteredChecklistItems,
    () =>
      `${currentWorkbook.year}-${extractMonth(currentWorkbook.updatedAt) ?? '01'}-01`
  );

  // Ganti tahun buku kerja di kepala halaman mengembalikan saringan
  // periode daftar ke Semua Tahun/Semua Bulan agar daftar tidak kosong
  // tanpa sebab yang terlihat.
  useEffect(() => {
    ym.setYear('SEMUA');
    ym.setMonth('SEMUA');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeYear]);

  // Chart 1 data: Safety Index vs Vulnerability Index per Module + Overall
  const moduleIndexChartData = useMemo(
    () => [
      ...HSI_MODULE_ORDER.map((id) => {
        const meta = HSI_MODULES_META[id];
        const st = summary.byModule[id];
        return {
          moduleId: id as HsiModuleId | 'overall',
          name: meta.code,
          fullName: meta.indonesianTitle,
          safetyIndex: Number(st.safetyIndex.toFixed(3)),
          vulnerabilityIndex: Number(st.vulnerabilityIndex.toFixed(3)),
          crudeIndex: Number(st.crudeIndex.toFixed(3)),
          category: st.category,
          weight: st.verticalWeight,
        };
      }),
      {
        moduleId: 'overall' as HsiModuleId | 'overall',
        name: 'HSI Keseluruhan',
        fullName: 'Indeks Keselamatan Keseluruhan Rumah Sakit (MHKN)',
        safetyIndex: Number(summary.overallSafetyIndex.toFixed(3)),
        vulnerabilityIndex: Number(summary.overallVulnerabilityIndex.toFixed(3)),
        crudeIndex: Number(summary.overallSafetyIndex.toFixed(3)),
        category: summary.overallCategory,
        weight: summary.verticalWeightTotal,
      },
    ],
    [summary]
  );

  // Chart 2 data: Weighted Low / Average / High % per Module
  const moduleWeightedStackData = useMemo(
    () =>
      HSI_MODULE_ORDER.map((id) => {
        const meta = HSI_MODULES_META[id];
        const st = summary.byModule[id];
        return {
          moduleId: id,
          name: meta.code,
          fullName: meta.indonesianTitle,
          Rendah: Number(st.weightedLow.toFixed(2)),
          Sedang: Number(st.weightedAverage.toFixed(2)),
          Tinggi: Number(st.weightedHigh.toFixed(2)),
        };
      }),
    [summary]
  );

  // Chart 3 data: Leaf sub-sections horizontal stacked bar chart
  const subSectionChartData = useMemo(
    () =>
      summary.leafSubSections.map((s) => ({
        id: s.id,
        moduleId: s.moduleId,
        label: `${s.id} ${s.title.length > 26 ? `${s.title.slice(0, 24)}…` : s.title}`,
        fullTitle: `${s.id} — ${s.title}`,
        Rendah: Number(s.weightedLow.toFixed(2)),
        Sedang: Number(s.weightedAverage.toFixed(2)),
        Tinggi: Number(s.weightedHigh.toFixed(2)),
        targetWeight: s.targetWeight,
      })),
    [summary.leafSubSections]
  );

  // Improvement priority items (Low first, then highest-weight Average)
  const priorityActionItems = useMemo(() => {
    const lowItems = currentWorkbook.items
      .filter((it) => it.rating === 'low')
      .sort((a, b) => b.weight - a.weight);
    const avgItems = currentWorkbook.items
      .filter((it) => it.rating === 'average')
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 12);
    return { lowItems, avgItems };
  }, [currentWorkbook.items]);

  // Filtered weighting reference table
  const filteredWeightItems = useMemo(() => {
    const q = weightSearch.trim().toLowerCase();
    return currentWorkbook.items
      .filter((it) => {
        if (weightModuleFilter !== 'ALL' && it.moduleId !== weightModuleFilter)
          return false;
        if (q) {
          const hay = `${it.number} ${it.subSectionId} ${it.title} ${it.hazard}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.number - b.number);
  }, [currentWorkbook.items, weightModuleFilter, weightSearch]);

  // Mutators
  const updateActiveWorkbook = (
    updater: (prev: HsiYearWorkbook) => HsiYearWorkbook
  ) => {
    setWorkbooks((prev) => {
      const base = prev[activeYear] ?? createOfficialHsi2026Workbook(activeYear);
      const updated = updater(base);
      return {
        ...prev,
        [activeYear]: {
          ...updated,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
      };
    });
  };

  const handleSetItemRating = (itemId: string, rating: HsiRating) => {
    updateActiveWorkbook((wb) => ({
      ...wb,
      items: wb.items.map((it) => (it.id === itemId ? { ...it, rating } : it)),
    }));
  };

  const handleStartEditItem = (it: HsiChecklistItem) => {
    setEditingItemId(it.id);
    setEditingTitle(it.title);
    setEditingWeight(String(it.weight));
    setConfirmDeleteId(null);
  };

  const handleSaveEditItem = (itemId: string) => {
    const trimmed = editingTitle.trim();
    const parsedW = Number(editingWeight);
    if (!trimmed) return;
    const validWeight = Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : 0;
    updateActiveWorkbook((wb) => ({
      ...wb,
      items: wb.items.map((it) =>
        it.id === itemId ? { ...it, title: trimmed, weight: validWeight } : it
      ),
    }));
    setEditingItemId(null);
    setToastMessage('Item penilaian HSI berhasil diperbarui.');
  };

  const handleDeleteWorkbook = () => {
    setWorkbooks((prev) => {
      const next = { ...prev };
      delete next[activeYear];
      return next;
    });
    const remaining = workbookYears.filter((yr) => yr !== activeYear);
    setActiveYear(remaining.includes(2026) ? 2026 : remaining[0] ?? 2026);
    setDeleteWorkbookOpen(false);
    setToastMessage(`Buku kerja HSI Tahun ${activeYear} dihapus.`);
  };

  const handleDeleteItem = (itemId: string) => {
    updateActiveWorkbook((wb) => ({
      ...wb,
      items: wb.items.filter((it) => it.id !== itemId),
    }));
    setConfirmDeleteId(null);
    setToastMessage('Item penilaian dihapus dari daftar periksa HSI.');
  };

  const handleJumpToModule = (modId: HsiModuleId, subId = 'ALL') => {
    setSelectedModuleId(modId);
    setSubSectionFilter(subId);
    setRatingFilter('ALL');
    setSearchQuery('');
    setActiveSubTab('checklist');
  };

  const handleOpenAddItemModal = (modId?: HsiModuleId) => {
    setItemDraft(createEmptyItemDraft(modId ?? selectedModuleId));
    setItemFormError(null);
    setAddItemModalOpen(true);
  };

  const handleSaveNewItem = (e: FormEvent) => {
    e.preventDefault();
    const title = itemDraft.title.trim();
    const weight = Number(itemDraft.weight);
    if (!title) {
      setItemFormError('Nama item penilaian wajib diisi.');
      return;
    }
    if (!Number.isFinite(weight) || weight <= 0 || weight > 100) {
      setItemFormError('Bobot item harus angka positif antara 0.01 sampai 100.');
      return;
    }
    const maxNum = currentWorkbook.items.reduce(
      (max, it) => Math.max(max, it.number),
      0
    );
    const created: HsiChecklistItem = {
      id: `hsi-custom-${Date.now()}`,
      number: maxNum + 1,
      moduleId: itemDraft.moduleId,
      subSectionId: itemDraft.subSectionId,
      title,
      hazard: itemDraft.hazard.trim() || 'A',
      weight,
      rating: itemDraft.rating,
      allowBlank: itemDraft.allowBlank,
      criteriaLow: itemDraft.criteriaLow.trim() || '-',
      criteriaAverage: itemDraft.criteriaAverage.trim() || '-',
      criteriaHigh: itemDraft.criteriaHigh.trim() || '-',
    };
    updateActiveWorkbook((wb) => ({
      ...wb,
      items: [...wb.items, created],
    }));
    setSelectedModuleId(itemDraft.moduleId);
    setSubSectionFilter(itemDraft.subSectionId);
    setActiveSubTab('checklist');
    setAddItemModalOpen(false);
    setToastMessage(
      `Item #${created.number} ditambahkan ke sub-bagian ${created.subSectionId}.`
    );
  };

  const handleOpenAddYearModal = () => {
    const nextYr = (workbookYears[0] ?? 2026) + 1;
    setNewYearInput(String(nextYr));
    setNewYearMode('clone');
    setNewYearError(null);
    setAddYearModalOpen(true);
  };

  const handleCreateYearWorkbook = (e: FormEvent) => {
    e.preventDefault();
    const yr = Number(newYearInput);
    if (!Number.isInteger(yr) || yr < 2020 || yr > 2050) {
      setNewYearError('Masukkan tahun valid antara 2020 sampai 2050.');
      return;
    }
    if (workbooks[yr]) {
      setNewYearError(`Dokumen HSI tahun ${yr} sudah tersedia.`);
      return;
    }
    const source =
      newYearMode === 'clone'
        ? currentWorkbook
        : createOfficialHsi2026Workbook(yr);
    const created: HsiYearWorkbook = {
      year: yr,
      updatedAt: new Date().toISOString().slice(0, 10),
      horizontalWeights: { ...source.horizontalWeights },
      verticalWeights: { ...source.verticalWeights },
      items: source.items.map((it) => ({ ...it })),
      signatories: source.signatories.map((s) => ({ ...s })),
    };
    setWorkbooks((prev) => ({ ...prev, [yr]: created }));
    setActiveYear(yr);
    setAddYearModalOpen(false);
    setToastMessage(`Buku kerja HSI Tahun ${yr} berhasil dibuat.`);
  };

  const handleResetOfficial2026 = () => {
    setWorkbooks((prev) => ({
      ...prev,
      2026: createOfficialHsi2026Workbook(2026),
    }));
    setConfirmReset2026(false);
    setToastMessage('Data HSI 2026 dipulihkan ke dokumen resmi MHKN.');
  };

  const handleUpdateHorizontalWeight = (
    key: 'low' | 'average' | 'high',
    val: string
  ) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0 || num > 10) return;
    updateActiveWorkbook((wb) => ({
      ...wb,
      horizontalWeights: { ...wb.horizontalWeights, [key]: num },
    }));
  };

  const handleUpdateVerticalWeight = (modId: HsiModuleId, val: string) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0 || num > 100) return;
    updateActiveWorkbook((wb) => ({
      ...wb,
      verticalWeights: { ...wb.verticalWeights, [modId]: num },
    }));
  };

  const handleApplyVerticalPreset = (preset: 'model1' | 'model2') => {
    const target =
      preset === 'model1' ? MODEL_1_VERTICAL_WEIGHTS : MODEL_2_VERTICAL_WEIGHTS;
    updateActiveWorkbook((wb) => ({
      ...wb,
      verticalWeights: { ...target },
    }));
    setToastMessage(
      preset === 'model1'
        ? 'Bobot vertikal diterapkan ke Model 1 (50% / 30% / 20%).'
        : 'Bobot vertikal diterapkan ke Model 2 (33.33% / 33.33% / 33.34%).'
    );
  };

  const handleExportReport = (
    scopeOverride?: 'summary' | HsiModuleId | 'all_items'
  ) => {
    const scope =
      scopeOverride ??
      (activeSubTab === 'checklist'
        ? selectedModuleId
        : activeSubTab === 'weights'
          ? 'all_items'
          : 'summary');
    const report = buildOfficialHsiWorkbookReport(
      currentWorkbook,
      scope,
      user.name
    );
    onOpenPrintReport(report);
  };

  const handleStartEditSignatories = () => {
    setSignatoriesDraft(currentWorkbook.signatories.map((s) => ({ ...s })));
    setEditingSignatories(true);
  };

  const handleSaveSignatories = () => {
    updateActiveWorkbook((wb) => ({
      ...wb,
      signatories: signatoriesDraft.map((s) => ({
        roleLabel: s.roleLabel.trim() || 'Pejabat:',
        name: s.name.trim() || '-',
        title: normalizeOfficialSignatoryTitle(s.title.trim()) || '-',
      })),
    }));
    setEditingSignatories(false);
    setToastMessage('Lembar pengesahan HSI berhasil diperbarui.');
  };

  useImperativeHandle(
    ref,
    () => ({
      openCreateModal: () => handleOpenAddItemModal(selectedModuleId),
      openExportReport: () => handleExportReport(),
      getExportSheets: () => buildHsiExportSheets(),
      getActiveYear: () => activeYear,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentWorkbook, activeSubTab, selectedModuleId, user.name]
  );

  // Palet gradasi semantik mengikuti gaya alur Pelaporan Insiden:
  // kategori A hijau, B kuning/oranye, C merah.
  const hsiCategoryGradient = (category: string) =>
    category === 'A'
      ? {
          bar: 'bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400',
          card: 'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-b from-emerald-50/95 via-white to-teal-50/50 dark:from-emerald-950/50 dark:via-[#0F2422] dark:to-[#111C2E]',
          badge: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-emerald-600/40',
          value: 'text-emerald-700 dark:text-emerald-400',
          chip: 'bg-gradient-to-br from-emerald-500 to-teal-600',
          ring: 'ring-2 ring-emerald-500/40 border-emerald-500',
        }
      : category === 'B'
        ? {
            bar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400',
            card: 'border-amber-200/90 dark:border-amber-800/65 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/40 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]',
            badge: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white border-amber-600/40',
            value: 'text-amber-700 dark:text-amber-400',
            chip: 'bg-gradient-to-br from-amber-500 to-orange-500',
            ring: 'ring-2 ring-amber-500/40 border-amber-500',
          }
        : {
            bar: 'bg-gradient-to-r from-red-500 via-rose-500 to-red-400',
            card: 'border-red-200/90 dark:border-red-800/65 bg-gradient-to-b from-red-50/95 via-white to-rose-50/40 dark:from-red-950/45 dark:via-[#241418] dark:to-[#111C2E]',
            badge: 'bg-gradient-to-br from-red-500 to-rose-600 text-white border-red-600/40',
            value: 'text-red-700 dark:text-red-400',
            chip: 'bg-gradient-to-br from-red-500 to-rose-600',
            ring: 'ring-2 ring-red-500/40 border-red-500',
          };
  const overallGradient = hsiCategoryGradient(summary.overallCategory);
  const weakestGradient = hsiCategoryGradient(summary.weakestModule.category);

  const chartAxisStroke = isDark ? '#94A3B8' : '#475569';
  const chartGridStroke = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <div className="space-y-5">
      {/* Top Executive Workbook Header */}
      <div
        className={`overflow-hidden rounded-xl border ${
          isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62]" />
        <div className="p-4 sm:p-5">
        <div className="page-header">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2
                className={`text-lg font-bold tracking-tight sm:text-xl page-header-title ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                Hospital Safety Index (HSI) {activeYear}
              </h2>
              <span
                className={`text-xs font-medium ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {hasWorkbook ? `· Standar WHO/PAHO · Modul 2, 3, dan 4 (${summary.totalItems} Item)` : '· Belum ada data instrumen tahun ini'}
              </span>
            </div>
            <p
              className={`mt-1 text-xs sm:text-sm ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              Dasbor, diagram batang terintegrasi, daftar periksa 151 item penilaian
              keamanan rumah sakit, kalkulator bobot WHO/PAHO Langkah 3–12, dan lembar
              pengesahan Mayapada Hospital Kuningan.
            </p>
          </div>

          <div className="page-header-actions">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="hsi-year-select"
                className={`text-xs font-medium ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                Tahun:
              </label>
              <select
                id="hsi-year-select"
                value={activeYear}
                onChange={(e) => {
                  setActiveYear(Number(e.target.value));
                  setConfirmReset2026(false);
                }}
                className={`h-9 rounded-lg border px-2.5 font-mono text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                    {workbooks[yr] ? '' : ' (belum ada data)'}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleOpenAddYearModal}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CopyPlus className="h-3.5 w-3.5" />
              Tahun Baru
            </button>

            {hasWorkbook && (
              <button
                type="button"
                onClick={() => setDeleteWorkbookOpen(true)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  isDark
                    ? 'border-red-700/70 bg-red-950/40 text-red-300 hover:bg-red-950/70'
                    : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Buku Kerja {activeYear}
              </button>
            )}

            {activeYear === 2026 &&
              (!confirmReset2026 ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset2026(true)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                    isDark
                      ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Atur Ulang 2026
                </button>
              ) : (
                <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-2.5 text-xs dark:border-amber-700 dark:bg-amber-950/50">
                  <span className="font-medium text-amber-900 dark:text-amber-200">
                    Atur ulang ke resmi?
                  </span>
                  <button
                    type="button"
                    onClick={handleResetOfficial2026}
                    className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white hover:bg-amber-700"
                  >
                    Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset2026(false)}
                    className="rounded px-1.5 py-0.5 text-slate-600 hover:bg-amber-100 dark:text-slate-300 dark:hover:bg-amber-900/50"
                  >
                    Batal
                  </button>
                </div>
              ))}

            <button
              type="button"
              onClick={() => handleOpenAddItemModal(selectedModuleId)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#00448A]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Item
            </button>

            <ExportAllButton onExport={handleExportAllData} label="Export Semua Data" />
            <button
              type="button"
              onClick={() => handleExportReport()}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isDark
                  ? 'border-emerald-800/70 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-950/70'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <FileDown className="h-3.5 w-3.5" />
              Export Laporan
            </button>
          </div>
        </div>

        {toastMessage && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="ml-2 text-emerald-700 hover:text-emerald-900 dark:text-emerald-300"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {summary.totalInvalidBlanks > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Terdapat{' '}
              <span className="font-mono font-bold tabular-nums">
                {summary.totalInvalidBlanks}
              </span>{' '}
              item wajib yang belum diisi (Kontrol: GALAT). Lengkapi pada tab Daftar Periksa
              agar perhitungan WHO/PAHO akurat.
            </span>
          </div>
        )}

        {hasWorkbook && (<>
        {/* 4 Executive KPI Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`overflow-hidden rounded-xl border shadow-sm ${overallGradient.card}`}>
            <div className={`h-1.5 w-full ${overallGradient.bar}`} />
            <div className="p-3.5">
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ${overallGradient.chip}`}>
                <ShieldCheck className="h-4 w-4" />
              </span>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Indeks Keselamatan Keseluruhan
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <span className={`font-mono text-3xl font-bold tabular-nums ${overallGradient.value}`}>
                {fmt2(summary.overallSafetyIndex)}
              </span>
              <span className={`rounded-full border px-2 py-0.5 font-mono text-xs font-bold shadow-sm ${overallGradient.badge}`}>
                Kategori {summary.overallCategory}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/60">
              <div
                className={`h-full rounded-full ${overallGradient.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, summary.overallSafetyIndex * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
              Nilai eksak: {summary.overallSafetyIndex.toFixed(6)} · Rentang{' '}
              {overallRec.rangeLabel}
            </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-red-200/90 bg-gradient-to-b from-red-50/95 via-white to-rose-50/40 shadow-sm dark:border-red-800/65 dark:from-red-950/45 dark:via-[#241418] dark:to-[#111C2E]">
            <div className="h-1.5 w-full bg-gradient-to-r from-red-500 via-rose-500 to-red-400" />
            <div className="p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-sm">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Indeks Kerentanan Keseluruhan
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tabular-nums text-red-700 dark:text-red-400">
                {fmt3(summary.overallVulnerabilityIndex)}
              </span>
              <span className="rounded-full border border-red-600/40 bg-gradient-to-br from-red-500 to-rose-600 px-2 py-0.5 font-mono text-xs font-bold text-white shadow-sm">
                {(summary.overallVulnerabilityIndex * 100).toFixed(1)}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-500 via-rose-500 to-red-400"
                style={{ width: `${Math.min(100, Math.max(0, summary.overallVulnerabilityIndex * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Komplemen keamanan (1 − Indeks Keselamatan)
            </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/95 via-white to-teal-50/40 shadow-sm dark:border-sky-800/65 dark:from-sky-950/50 dark:via-[#122238] dark:to-[#111C2E]">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]" />
            <div className="p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm">
                <BarChart3 className="h-4 w-4" />
              </span>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Distribusi {summary.totalItems} Item
              </p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-xs font-bold tabular-nums">
              <span className="rounded-full border border-emerald-600/40 bg-gradient-to-br from-emerald-500 to-teal-600 px-2 py-0.5 text-white shadow-sm">
                {summary.totalHigh} Tinggi
              </span>
              <span className="rounded-full border border-amber-600/40 bg-gradient-to-br from-amber-500 to-orange-500 px-2 py-0.5 text-white shadow-sm">
                {summary.totalAverage} Sedang
              </span>
              <span className="rounded-full border border-red-600/40 bg-gradient-to-br from-red-500 to-rose-600 px-2 py-0.5 text-white shadow-sm">
                {summary.totalLow} Rendah
              </span>
            </div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/60">
              <div className="h-full bg-gradient-to-r from-[#00A651] to-emerald-500" style={{ width: `${summary.totalItems ? (summary.totalHigh / summary.totalItems) * 100 : 0}%` }} />
              <div className="h-full bg-gradient-to-r from-amber-500 to-orange-500" style={{ width: `${summary.totalItems ? (summary.totalAverage / summary.totalItems) * 100 : 0}%` }} />
              <div className="h-full bg-gradient-to-r from-red-500 to-rose-500" style={{ width: `${summary.totalItems ? (summary.totalLow / summary.totalItems) * 100 : 0}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Tidak diisi:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {summary.totalBlank}
              </span>{' '}
              item
            </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleJumpToModule(summary.weakestModule.moduleId)}
            className={`overflow-hidden rounded-xl border text-left shadow-sm transition-all hover:shadow-md ${weakestGradient.card}`}
          >
            <div className={`h-1.5 w-full ${weakestGradient.bar}`} />
            <div className="p-3.5">
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ${weakestGradient.chip}`}>
                <ChevronRight className="h-4 w-4" />
              </span>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Prioritas Peningkatan
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`font-mono text-3xl font-bold tabular-nums ${weakestGradient.value}`}>
                {HSI_MODULES_META[summary.weakestModule.moduleId].code}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {fmt3(summary.weakestModule.safetyIndex)}
              </span>
              <span className={`rounded-full border px-2 py-0.5 font-mono text-xs font-bold shadow-sm ${weakestGradient.badge}`}>
                Kat. {summary.weakestModule.category}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/60">
              <div
                className={`h-full rounded-full ${weakestGradient.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, summary.weakestModule.safetyIndex * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-400">
              {HSI_MODULES_META[summary.weakestModule.moduleId].shortName} · Klik untuk
              audit
            </p>
            </div>
          </button>
        </div>

        {/* 5 Sub-Tabs Navigation */}
        <div
          className={`mt-5 flex flex-wrap gap-1 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}
          role="tablist"
          aria-label="Navigasi Modul HSI"
        >
          {(
            [
              {
                id: 'summary',
                label: 'Ringkasan & Diagram Batang',
                icon: BarChart3,
              },
              {
                id: 'checklist',
                label: `Daftar Periksa Penilaian (1–${summary.totalItems})`,
                icon: ClipboardCheck,
              },
              {
                id: 'calculation',
                label: 'Kalkulasi Langkah 4–12 & Bobot',
                icon: Calculator,
              },
              {
                id: 'weights',
                label: 'Informasi Bobot Item',
                icon: Scale,
              },
              {
                id: 'approval',
                label: 'Rekomendasi & Pengesahan',
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                  isActive
                    ? 'border-[#0054A6] text-[#0054A6] dark:border-sky-400 dark:text-sky-400'
                    : isDark
                      ? 'border-transparent text-slate-400 hover:text-slate-200'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        </>)}
        </div>
      </div>

      {!hasWorkbook && (
        <div className={`rounded-xl border border-dashed p-8 text-center ${isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'}`}>
          <p className={`text-sm font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
            Belum ada data instrumen HSI untuk Tahun {activeYear}
          </p>
          <p className={`mx-auto mt-1 max-w-xl text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Penilaian HSI tahun ini belum dibuat. Data tahun lain tidak ditampilkan
            sebagai data {activeYear}. Buat buku kerja tahun ini untuk mulai mengisi
            daftar periksa Modul 2, 3, dan 4.
          </p>
          <button
            type="button"
            onClick={handleOpenAddYearModal}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#00448A]"
          >
            <CopyPlus className="h-3.5 w-3.5" />
            Buat Buku Kerja Tahun {activeYear}
          </button>
        </div>
      )}

      {hasWorkbook && (<>
      {/* ===================================================================== */}
      {/* SUB-TAB 1: SUMMARY DASHBOARD & INTEGRATED BAR CHARTS (PAGES 1, 2, 8)  */}
      {/* ===================================================================== */}
      {activeSubTab === 'summary' && (
        <div className="space-y-5">
          {/* Top 2 Integrated Bar Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Chart 1: Safety Index vs Vulnerability Index */}
            <div
              className={`rounded-xl border p-4 sm:p-5 lg:col-span-7 ${
                isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="mb-4">
                <h3
                  className={`text-sm font-bold sm:text-base ${
                    isDark ? 'text-slate-100' : 'text-slate-900'
                  }`}
                >
                  Perbandingan Indeks Keselamatan dan Indeks Kerentanan per Modul &amp; Keseluruhan
                </h3>
                <p
                  className={`mt-0.5 text-xs ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Terintegrasi otomatis dari 151 item daftar periksa. Klik batang modul untuk
                  langsung membuka &amp; mengedit penilaiannya.
                </p>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={moduleIndexChartData}
                    margin={{ top: 22, right: 12, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={chartGridStroke}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: chartAxisStroke, fontSize: 11, fontWeight: 700 }}
                      axisLine={{ stroke: chartGridStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 1]}
                      tickFormatter={(v: number) => v.toFixed(2)}
                      tick={{
                        fill: chartAxisStroke,
                        fontSize: 11,
                        fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark
                          ? 'rgba(148, 163, 184, 0.08)'
                          : 'rgba(15, 23, 42, 0.04)',
                      }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0]
                          .payload as (typeof moduleIndexChartData)[number];
                        return (
                          <div
                            className={`rounded-lg border p-3 text-xs shadow-lg ${
                              isDark
                                ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                                : 'border-slate-200 bg-white/95 text-slate-900'
                            }`}
                          >
                            <div className="font-bold">{d.fullName}</div>
                            <div className="mt-1.5 grid grid-cols-2 gap-3 font-mono tabular-nums">
                              <div>
                                <div className="text-[10px] text-slate-400">
                                  Indeks Keselamatan
                                </div>
                                <div className="font-bold text-[#0054A6] dark:text-sky-400">
                                  {fmt3(d.safetyIndex)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400">
                                  Indeks Kerentanan
                                </div>
                                <div className="font-bold text-red-600 dark:text-red-400">
                                  {fmt3(d.vulnerabilityIndex)}
                                </div>
                              </div>
                            </div>
                            <div className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] dark:border-slate-700">
                              Kategori:{' '}
                              <span className="font-mono font-bold">
                                {d.category}
                              </span>{' '}
                              · Bobot Vertikal:{' '}
                              <span className="font-mono font-bold">{d.weight}%</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="safetyIndex"
                      name="Indeks Keselamatan"
                      fill="#0054A6"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={42}
                      className="cursor-pointer"
                      onClick={(barData) => {
                        const p = (
                          barData as {
                            payload?: { moduleId?: HsiModuleId | 'overall' };
                          }
                        )?.payload;
                        if (p?.moduleId && p.moduleId !== 'overall') {
                          handleJumpToModule(p.moduleId);
                        }
                      }}
                    >
                      <LabelList
                        dataKey="safetyIndex"
                        position="top"
                        formatter={(v: unknown) =>
                          typeof v === 'number' ? v.toFixed(2) : String(v ?? '')
                        }
                        style={{
                          fill: isDark ? '#E2E8F0' : '#0F172A',
                          fontSize: 9.5,
                          fontWeight: 700,
                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        }}
                      />
                    </Bar>
                    <Bar
                      dataKey="vulnerabilityIndex"
                      name="Indeks Kerentanan"
                      fill="#DC2626"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={42}
                    >
                      <LabelList
                        dataKey="vulnerabilityIndex"
                        position="top"
                        formatter={(v: unknown) =>
                          typeof v === 'number' ? v.toFixed(2) : String(v ?? '')
                        }
                        style={{
                          fill: isDark ? '#FCA5A5' : '#991B1B',
                          fontSize: 9.5,
                          fontWeight: 700,
                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Weighted Contribution (Low / Average / High %) per Module */}
            <div
              className={`rounded-xl border p-4 sm:p-5 lg:col-span-5 ${
                isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="mb-4">
                <h3
                  className={`text-sm font-bold sm:text-base ${
                    isDark ? 'text-slate-100' : 'text-slate-900'
                  }`}
                >
                  Kontribusi Berbobot per Modul (%)
                </h3>
                <p
                  className={`mt-0.5 text-xs ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Komposisi berbobot Rendah, Sedang, dan Tinggi (Total 100% tiap modul).
                </p>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={moduleWeightedStackData}
                    margin={{ top: 18, right: 12, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={chartGridStroke}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: chartAxisStroke, fontSize: 11, fontWeight: 700 }}
                      axisLine={{ stroke: chartGridStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v: number) => `${v}%`}
                      tick={{
                        fill: chartAxisStroke,
                        fontSize: 11,
                        fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark
                          ? 'rgba(148, 163, 184, 0.08)'
                          : 'rgba(15, 23, 42, 0.04)',
                      }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0]
                          .payload as (typeof moduleWeightedStackData)[number];
                        return (
                          <div
                            className={`rounded-lg border p-3 text-xs shadow-lg ${
                              isDark
                                ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                                : 'border-slate-200 bg-white/95 text-slate-900'
                            }`}
                          >
                            <div className="font-bold">{d.fullName}</div>
                            <div className="mt-1.5 space-y-1 font-mono tabular-nums">
                              <div className="text-emerald-600 dark:text-emerald-400">
                                Tinggi: {fmt2(d.Tinggi)}%
                              </div>
                              <div className="text-amber-600 dark:text-amber-400">
                                Sedang: {fmt2(d.Sedang)}%
                              </div>
                              <div className="text-red-600 dark:text-red-400">
                                Rendah: {fmt2(d.Rendah)}%
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="Tinggi"
                      stackId="a"
                      fill="#00A651"
                      maxBarSize={56}
                    />
                    <Bar
                      dataKey="Sedang"
                      stackId="a"
                      fill="#F59E0B"
                      maxBarSize={56}
                    />
                    <Bar
                      dataKey="Rendah"
                      stackId="a"
                      fill="#DC2626"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={56}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Table 1: Hasil per Modul (Page 1 Section 2) */}
          <div
            className={`rounded-xl border ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <div
              className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                  Ringkasan Hasil per Modul — Hospital Safety Index ({activeYear})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Persentase Rendah, Sedang, dan Tinggi adalah kontribusi berbobot (bukan
                  jumlah item mentah).
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleExportReport('summary')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                Export Ringkasan
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr
                    className={
                      isDark
                        ? 'border-b border-slate-800 bg-slate-950/60 text-slate-300'
                        : 'border-b border-slate-200 bg-slate-50 text-slate-700'
                    }
                  >
                    <th className="px-4 py-3 text-left font-bold">Modul</th>
                    <th className="px-3 py-3 text-center font-bold">Rendah</th>
                    <th className="px-3 py-3 text-center font-bold">Sedang</th>
                    <th className="px-3 py-3 text-center font-bold">Tinggi</th>
                    <th className="px-3 py-3 text-center font-bold">Indeks Mentah</th>
                    <th className="px-3 py-3 text-center font-bold">Indeks Keselamatan</th>
                    <th className="px-3 py-3 text-center font-bold">Indeks Kerentanan</th>
                    <th className="px-3 py-3 text-center font-bold">Kategori</th>
                    <th className="px-3 py-3 text-center font-bold">Bobot</th>
                    <th className="px-3 py-3 text-center font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y ${
                    isDark ? 'divide-slate-800' : 'divide-slate-200'
                  }`}
                >
                  {HSI_MODULE_ORDER.map((id) => {
                    const meta = HSI_MODULES_META[id];
                    const st = summary.byModule[id];
                    const gStyle = getHsiCategoryStyle(st.category);
                    return (
                      <tr
                        key={id}
                        className={
                          isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          <div>{meta.indonesianTitle}</div>
                          <div className="mt-0.5 font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            {st.totalItems} item · {st.countLow} Rendah /{' '}
                            {st.countAverage} Sedang / {st.countHigh} Tinggi
                            {st.countBlank > 0 ? ` / ${st.countBlank} Kosong` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-red-600 dark:text-red-400">
                          {fmt2(st.weightedLow)}%
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {fmt2(st.weightedAverage)}%
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmt2(st.weightedHigh)}%
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums">
                          {fmt3(st.crudeIndex)}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums text-[#0054A6] dark:text-sky-400">
                          {fmt3(st.safetyIndex)}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {fmt3(st.vulnerabilityIndex)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 font-mono text-xs font-bold ${gStyle.bgClass} ${gStyle.borderClass} ${gStyle.textClass}`}
                          >
                            {st.category}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold tabular-nums">
                          {st.verticalWeight}%
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleJumpToModule(id)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-sky-400 hover:bg-slate-700'
                                : 'border-slate-200 bg-slate-50 text-[#0054A6] hover:bg-slate-100'
                            }`}
                          >
                            Ubah
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr
                    className={
                      isDark
                        ? 'border-t-2 border-slate-700 bg-slate-950 font-bold text-slate-100'
                        : 'border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900'
                    }
                  >
                    <td colSpan={5} className="px-4 py-3 text-right uppercase">
                      Indeks Keselamatan Rumah Sakit Keseluruhan ({activeYear})
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-sm tabular-nums text-[#0054A6] dark:text-sky-400">
                      {fmt3(summary.overallSafetyIndex)}
                    </td>
                    <td className="px-3 py-3 text-center font-mono tabular-nums text-red-600 dark:text-red-400">
                      {fmt3(summary.overallVulnerabilityIndex)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-xs font-bold ${overallGradeStyle.bgClass} ${overallGradeStyle.borderClass} ${overallGradeStyle.textClass}`}
                      >
                        {summary.overallCategory}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center font-mono tabular-nums">
                      {summary.verticalWeightTotal}%
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-[11px] text-slate-500">
                      {fmt2(summary.overallSafetyIndex)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Chart 3: Horizontal Stacked Sub-section Breakdown */}
          <div
            className={`rounded-xl border p-4 sm:p-5 ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Distribusi Kontribusi Berbobot per Sub-Bagian (2.1 – 4.7)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Memudahkan identifikasi sub-bagian dengan kontribusi Sedang/Rendah terbesar
                (klik batang untuk membuka sub-bagian terkait).
              </p>
            </div>

            <div className="h-[520px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subSectionChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={chartGridStroke}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{
                      fill: chartAxisStroke,
                      fontSize: 11,
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                    }}
                    axisLine={{ stroke: chartGridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={isNarrowScreen ? 104 : 190}
                    tick={{ fill: chartAxisStroke, fontSize: isNarrowScreen ? 9.5 : 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark
                        ? 'rgba(148, 163, 184, 0.08)'
                        : 'rgba(15, 23, 42, 0.04)',
                    }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0]
                        .payload as (typeof subSectionChartData)[number];
                      return (
                        <div
                          className={`max-w-xs rounded-lg border p-3 text-xs shadow-lg ${
                            isDark
                              ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                              : 'border-slate-200 bg-white/95 text-slate-900'
                          }`}
                        >
                          <div className="font-bold">{d.fullTitle}</div>
                          <div className="mt-1.5 space-y-0.5 font-mono tabular-nums">
                            <div className="text-emerald-600 dark:text-emerald-400">
                              Tinggi: {fmt2(d.Tinggi)}%
                            </div>
                            <div className="text-amber-600 dark:text-amber-400">
                              Sedang: {fmt2(d.Sedang)}%
                            </div>
                            <div className="text-red-600 dark:text-red-400">
                              Rendah: {fmt2(d.Rendah)}%
                            </div>
                            <div className="border-t border-slate-200 pt-1 text-slate-500 dark:border-slate-700">
                              Total Bobot Sub-bagian: {d.targetWeight}%
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="Tinggi"
                    stackId="sub"
                    fill="#00A651"
                    barSize={16}
                    className="cursor-pointer"
                    onClick={(barData) => {
                      const p = (
                        barData as {
                          payload?: { moduleId?: HsiModuleId; id?: string };
                        }
                      )?.payload;
                      if (p?.moduleId && p?.id) {
                        handleJumpToModule(p.moduleId, p.id);
                      }
                    }}
                  />
                  <Bar
                    dataKey="Sedang"
                    stackId="sub"
                    fill="#F59E0B"
                    barSize={16}
                    className="cursor-pointer"
                    onClick={(barData) => {
                      const p = (
                        barData as {
                          payload?: { moduleId?: HsiModuleId; id?: string };
                        }
                      )?.payload;
                      if (p?.moduleId && p?.id) {
                        handleJumpToModule(p.moduleId, p.id);
                      }
                    }}
                  />
                  <Bar
                    dataKey="Rendah"
                    stackId="sub"
                    fill="#DC2626"
                    radius={[0, 4, 4, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table 2: Step 3 Summary of Safety Ratings per Sub-Section (Page 8) */}
          <div
            className={`rounded-xl border ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <div
              className={`border-b px-4 py-3.5 sm:px-5 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Langkah 3: Rincian per Sub-Bagian (Ringkasan Penilaian Keselamatan)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Baris <span className="font-mono font-bold">3.3</span> dan{' '}
                <span className="font-mono font-bold">3.4</span> adalah subtotal dari
                sub-bagian di bawahnya (tidak dijumlahkan dua kali). Item yang tidak diisi
                (mis. item 102 di 3.4.2) otomatis diredistribusi proporsional ke item lain
                di sub-bagiannya.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr
                    className={
                      isDark
                        ? 'border-b border-slate-800 bg-slate-950/60 text-slate-300'
                        : 'border-b border-slate-200 bg-slate-50 text-slate-700'
                    }
                  >
                    <th className="px-4 py-2.5 text-left font-bold">Sub-Bagian</th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Item Rendah
                    </th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Item Sedang
                    </th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Item Tinggi
                    </th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Kontr. Rendah (%)
                    </th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Kontr. Sedang (%)
                    </th>
                    <th className="px-2.5 py-2.5 text-center font-bold">
                      Kontr. Tinggi (%)
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold">Total (%)</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y ${
                    isDark ? 'divide-slate-800' : 'divide-slate-200'
                  }`}
                >
                  {summary.subSectionRows.map((sub) => {
                    const isChild = Boolean(sub.parentId);
                    const isSubtotal = Boolean(sub.isParentSubtotal);
                    return (
                      <tr
                        key={sub.id}
                        className={
                          isSubtotal
                            ? isDark
                              ? 'bg-slate-800/50 font-semibold'
                              : 'bg-slate-100/80 font-semibold'
                            : isDark
                              ? 'hover:bg-slate-800/30'
                              : 'hover:bg-slate-50/70'
                        }
                      >
                        <td
                          className={`py-2.5 pr-3 ${isChild ? 'pl-8' : 'pl-4'}`}
                        >
                          {isSubtotal ? (
                            <span className="text-slate-900 dark:text-slate-100">
                              <span className="font-mono font-bold">{sub.id}</span>{' '}
                              {sub.title} (Subtotal)
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleJumpToModule(sub.moduleId, sub.id)}
                              className="text-left text-slate-800 transition-colors hover:text-[#0054A6] hover:underline dark:text-slate-200 dark:hover:text-sky-400"
                            >
                              <span className="font-mono font-bold">{sub.id}</span>{' '}
                              {sub.title}
                            </button>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums">
                          {sub.countLow}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums">
                          {sub.countAverage}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums">
                          {sub.countHigh}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-red-600 dark:text-red-400">
                          {fmt2(sub.weightedLow)}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {fmt2(sub.weightedAverage)}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmt2(sub.weightedHigh)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-semibold tabular-nums">
                          {fmt2(sub.weightedTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: INTERACTIVE 151-ITEM CHECKLIST (PAGES 2-5 & 9-24)          */}
      {/* ===================================================================== */}
      {activeSubTab === 'checklist' && (
        <div className="space-y-4">
          {/* 3 Module Switcher Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {HSI_MODULE_ORDER.map((id) => {
              const meta = HSI_MODULES_META[id];
              const st = summary.byModule[id];
              const grad = hsiCategoryGradient(st.category);
              const selected = id === selectedModuleId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSelectedModuleId(id);
                    setSubSectionFilter('ALL');
                    setEditingItemId(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`overflow-hidden rounded-xl border text-left shadow-sm transition-all hover:shadow-md ${grad.card} ${
                    selected ? grad.ring : ''
                  }`}
                >
                  <div className={`h-1.5 w-full ${grad.bar}`} />
                  <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {meta.indonesianTitle}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold shadow-sm ${grad.badge}`}
                    >
                      Kat. {st.category}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2 font-mono text-xs tabular-nums">
                    <span className={`font-bold ${grad.value}`}>
                      Keselamatan: {fmt3(st.safetyIndex)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {st.totalItems} item · Bobot {st.verticalWeight}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/60">
                    <div
                      className={`h-full rounded-full ${grad.bar}`}
                      style={{ width: `${Math.min(100, Math.max(0, st.safetyIndex * 100))}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold tabular-nums">
                    <span className="rounded-full border border-emerald-600/40 bg-gradient-to-br from-emerald-500 to-teal-600 px-2 py-0.5 text-white shadow-sm">
                      Tinggi: {st.countHigh}
                    </span>
                    <span className="rounded-full border border-amber-600/40 bg-gradient-to-br from-amber-500 to-orange-500 px-2 py-0.5 text-white shadow-sm">
                      Sedang: {st.countAverage}
                    </span>
                    <span className="rounded-full border border-red-600/40 bg-gradient-to-br from-red-500 to-rose-600 px-2 py-0.5 text-white shadow-sm">
                      Rendah: {st.countLow}
                    </span>
                  </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Checklist Table Container */}
          <div
            className={`rounded-xl border ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            {/* Filter Toolbar */}
            <div
              className={`border-b p-4 sm:p-5 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                    {HSI_MODULES_META[selectedModuleId].indonesianTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Pilih tingkat keamanan (Rendah / Sedang / Tinggi) untuk setiap item.
                    Skor, diagram batang, dan kategori langsung terhitung otomatis.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenAddItemModal(selectedModuleId)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3 text-xs font-semibold text-white hover:bg-[#00448A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Item
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportReport(selectedModuleId)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export {HSI_MODULES_META[selectedModuleId].code}
                  </button>
                </div>
              </div>

              <div className="mt-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nomor atau nama item..."
                      className={`h-8 w-full rounded-lg border pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                        isDark
                          ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500'
                          : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                      }`}
                    />
                  </div>

                  <select
                    value={subSectionFilter}
                    onChange={(e) => setSubSectionFilter(e.target.value)}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    <option value="ALL">Semua Sub-Bagian</option>
                    {activeModuleSubSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {s.title}
                      </option>
                    ))}
                  </select>

                  <select
                    value={ratingFilter}
                    onChange={(e) => setRatingFilter(e.target.value as RatingFilter)}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    <option value="ALL">Semua Penilaian</option>
                    <option value="low">Rendah</option>
                    <option value="average">Sedang</option>
                    <option value="high">Tinggi</option>
                    <option value="blank">Tidak diisi</option>
                  </select>

                  <YearMonthFilter
                    idPrefix="hsi-checklist"
                    year={ym.year}
                    month={ym.month}
                    onYearChange={ym.setYear}
                    onMonthChange={ym.setMonth}
                    years={ym.years}
                    yearCounts={ym.yearCounts}
                    totalCount={ym.totalCount}
                    shownCount={ym.shownCount}
                    countNoun="item"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={showRubricInChecklist}
                    onChange={(e) => setShowRubricInChecklist(e.target.checked)}
                    className="accent-[#0054A6]"
                  />
                  <span>Tampilkan panduan kriteria Rendah / Sedang / Tinggi</span>
                </label>
              </div>
            </div>

            {/* Interactive Checklist Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-xs">
                <thead>
                  <tr
                    className={
                      isDark
                        ? 'border-b border-slate-800 bg-slate-950 text-slate-300'
                        : 'border-b border-slate-200 bg-slate-100/90 text-slate-700'
                    }
                  >
                    <th className="w-12 px-2.5 py-3 text-center font-bold">NO</th>
                    <th className="w-16 px-2.5 py-3 text-center font-bold">SUB</th>
                    <th className="px-3.5 py-3 text-left font-bold">
                      ITEM PENILAIAN &amp; RUBRIK WHO/PAHO
                    </th>
                    <th className="w-20 px-2.5 py-3 text-center font-bold">BOBOT</th>
                    <th className="w-20 px-2 py-3 text-center font-bold">KONTROL</th>
                    <th className="w-64 px-3 py-3 text-center font-bold">
                      TINGKAT KESELAMATAN (PILIH PENILAIAN)
                    </th>
                    <th className="w-20 px-2 py-3 text-center font-bold">AKSI</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y ${
                    isDark ? 'divide-slate-800' : 'divide-slate-200'
                  }`}
                >
                  {ym.filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        Tidak ada item yang sesuai dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    ym.filtered.map((it) => {
                      const isEditing = editingItemId === it.id;
                      const isDeleting = confirmDeleteId === it.id;
                      const controlStatus =
                        it.rating !== 'blank'
                          ? 'OK'
                          : it.allowBlank
                            ? 'BLANK'
                            : 'ERROR';

                      return (
                        <tr
                          key={it.id}
                          className={`align-top transition-colors ${
                            it.rating === 'low'
                              ? 'bg-red-50/70 dark:bg-red-950/25'
                              : isDark
                                ? 'hover:bg-slate-800/40'
                                : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="px-2.5 py-3 text-center font-mono font-bold tabular-nums text-slate-600 dark:text-slate-400">
                            {it.number}
                          </td>

                          <td className="px-2.5 py-3 text-center font-mono text-[11px] font-semibold text-[#0054A6] dark:text-sky-400">
                            {it.subSectionId}
                          </td>

                          <td className="px-3.5 py-3">
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  className={`h-8 w-full rounded border px-2 text-xs font-medium ${
                                    isDark
                                      ? 'border-slate-600 bg-slate-950 text-slate-100'
                                      : 'border-slate-300 bg-white text-slate-900'
                                  }`}
                                />
                                <div className="flex items-center gap-2">
                                  <label className="text-[11px] text-slate-500">
                                    Bobot (%):
                                  </label>
                                  <input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    value={editingWeight}
                                    onChange={(e) => setEditingWeight(e.target.value)}
                                    className={`h-7 w-24 rounded border px-2 font-mono text-xs tabular-nums ${
                                      isDark
                                        ? 'border-slate-600 bg-slate-950 text-slate-100'
                                        : 'border-slate-300 bg-white text-slate-900'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditItem(it.id)}
                                    className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                  >
                                    <Check className="h-3 w-3" />
                                    Simpan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="h-7 rounded border border-slate-300 px-2 text-[11px] text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {it.title}
                                </div>
                                {showRubricInChecklist && (
                                  <div className="mt-1.5 space-y-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                    <div>
                                      <span className="font-semibold text-red-700 dark:text-red-400">
                                        Rendah:
                                      </span>{' '}
                                      {it.criteriaLow}
                                    </div>
                                    <div>
                                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                                        Sedang:
                                      </span>{' '}
                                      {it.criteriaAverage}
                                    </div>
                                    <div>
                                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                        Tinggi:
                                      </span>{' '}
                                      {it.criteriaHigh}
                                    </div>
                                    {it.blankNote && (
                                      <div className="mt-1 font-mono text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                        Catatan: {it.blankNote}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-2.5 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {it.weight}%
                          </td>

                          <td className="px-2 py-3 text-center font-mono text-[11px] font-bold">
                            {controlStatus === 'OK' ? (
                              <span className="text-emerald-700 dark:text-emerald-400">
                                OK
                              </span>
                            ) : controlStatus === 'BLANK' ? (
                              <span className="text-slate-500 dark:text-slate-400">
                                KOSONG
                              </span>
                            ) : (
                              <span className="text-red-600 dark:text-red-400">
                                GALAT
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3">
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  {
                                    val: 'low',
                                    label: 'Rendah',
                                    activeCls:
                                      'bg-red-600 text-white border-red-600',
                                  },
                                  {
                                    val: 'average',
                                    label: 'Sedang',
                                    activeCls:
                                      'bg-amber-500 text-white border-amber-500',
                                  },
                                  {
                                    val: 'high',
                                    label: 'Tinggi',
                                    activeCls:
                                      'bg-emerald-600 text-white border-emerald-600',
                                  },
                                  {
                                    val: 'blank',
                                    label: 'Kosong',
                                    activeCls:
                                      'bg-slate-600 text-white border-slate-600',
                                  },
                                ] as const
                              ).map((opt) => {
                                const isSelected = it.rating === opt.val;
                                return (
                                  <button
                                    key={opt.val}
                                    type="button"
                                    onClick={() => handleSetItemRating(it.id, opt.val)}
                                    className={`h-7 rounded border text-[11px] font-semibold transition-colors ${
                                      isSelected
                                        ? opt.activeCls
                                        : isDark
                                          ? 'border-slate-700 bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="px-2 py-3 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditItem(it)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 hover:text-[#0054A6] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                                  title="Ubah item & bobot"
                                  aria-label={`Ubah item ${it.number}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(it.id);
                                    setDeleteItemName(`Item ${it.number} — ${it.title}`);
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                                  title="Hapus item"
                                  aria-label={`Hapus item ${it.number}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: WHO/PAHO STEP 4-12 CALCULATOR & WEIGHTS (PAGES 6-7)        */}
      {/* ===================================================================== */}
      {activeSubTab === 'calculation' && (
        <div className="space-y-5">
          {/* Step 4 & Step 5 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Step 5: Horizontal Weights */}
            <div
              className={`rounded-xl border p-4 sm:p-5 lg:col-span-5 ${
                isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Langkah 5 &amp; 7: Bobot Horizontal (WHO/PAHO — DiMAG)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Rasio standar 1 : 2 : 4 (0.25 / 0.50 / 1.00) untuk kalibrasi indeks
                    bebas bias.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveWorkbook((wb) => ({
                      ...wb,
                      horizontalWeights: { ...DEFAULT_HORIZONTAL_WEIGHTS },
                    }))
                  }
                  className="shrink-0 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Atur Ulang 1:2:4
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                {(
                  [
                    {
                      key: 'low',
                      label: 'Kemungkinan berfungsi rendah (Rendah)',
                      example: '0.25',
                    },
                    {
                      key: 'average',
                      label: 'Kemungkinan berfungsi (Sedang)',
                      example: '0.50',
                    },
                    {
                      key: 'high',
                      label: 'Sangat mungkin berfungsi (Tinggi)',
                      example: '1.00',
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Rekomendasi WHO: {item.example}
                      </div>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="10"
                      value={currentWorkbook.horizontalWeights[item.key]}
                      onChange={(e) =>
                        handleUpdateHorizontalWeight(item.key, e.target.value)
                      }
                      className={`h-8 w-24 rounded-lg border px-2.5 text-right font-mono text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                        isDark
                          ? 'border-amber-700/60 bg-amber-950/30 text-amber-200'
                          : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    />
                  </div>
                ))}

                <div
                  className={`mt-3 rounded-lg border p-3 font-mono text-xs tabular-nums ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/60 text-slate-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <div>
                    Langkah 7 · Rentang = Batas Atas ({currentWorkbook.horizontalWeights.high}) −
                    Batas Bawah ({currentWorkbook.horizontalWeights.low}) ={' '}
                    <span className="font-bold text-[#0054A6] dark:text-sky-400">
                      {fmt2(summary.horizontalRange)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Indeks Keselamatan = (Mentah − Batas Bawah) / Rentang · Indeks Kerentanan = (Batas Atas −
                    Mentah) / Rentang
                  </div>
                </div>
              </div>
            </div>

            {/* Step 10–12: Vertical Weights & Overall Calculation */}
            <div
              className={`rounded-xl border p-4 sm:p-5 lg:col-span-7 ${
                isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Langkah 10–12: Bobot Vertikal &amp; Indeks Keselamatan Rumah Sakit Keseluruhan
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Model 1 (50:30:20) untuk wilayah berisiko gempa/angin kencang; Model 2
                    (33.33:33.33:33.34) untuk bobot merata.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyVerticalPreset('model1')}
                    className="rounded-lg border border-[#0054A6]/40 bg-[#0054A6]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0054A6] hover:bg-[#0054A6]/20 dark:border-sky-500/40 dark:text-sky-300"
                  >
                    Model 1 (50:30:20)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyVerticalPreset('model2')}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      isDark
                        ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Model 2 (1:1:1)
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-xs">
                  <thead>
                    <tr
                      className={
                        isDark
                          ? 'border-b border-slate-800 text-slate-400'
                          : 'border-b border-slate-200 text-slate-600'
                      }
                    >
                      <th className="py-2 px-3 text-left font-bold">Modul</th>
                      <th className="py-2 px-3 text-center font-bold">Indeks Keselamatan</th>
                      <th className="py-2 px-3 text-center font-bold">Bobot Vertikal (%)</th>
                      <th className="py-2 px-3 text-right font-bold">Kontribusi Keseluruhan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {HSI_MODULE_ORDER.map((id) => {
                      const st = summary.byModule[id];
                      const contrib =
                        (st.safetyIndex * st.verticalWeight) /
                        (summary.verticalWeightTotal || 100);
                      return (
                        <tr key={id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {HSI_MODULES_META[id].indonesianTitle}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums">
                            {fmt3(st.safetyIndex)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={currentWorkbook.verticalWeights[id]}
                              onChange={(e) =>
                                handleUpdateVerticalWeight(id, e.target.value)
                              }
                              className={`h-7 w-20 rounded border px-2 text-right font-mono text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                                isDark
                                  ? 'border-amber-700/60 bg-amber-950/30 text-amber-200'
                                  : 'border-amber-300 bg-amber-50 text-amber-900'
                              }`}
                            />
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#0054A6] dark:text-sky-400">
                            {contrib.toFixed(4)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 font-bold dark:border-slate-700">
                      <td className="py-3 text-slate-900 dark:text-slate-100">
                        Langkah 11–12 · Indeks Keselamatan Keseluruhan &amp; Status
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${overallGradeStyle.bgClass} ${overallGradeStyle.borderClass} ${overallGradeStyle.textClass}`}
                        >
                          Kategori {summary.overallCategory}
                        </span>
                      </td>
                      <td
                        className={`py-3 text-center font-mono tabular-nums ${
                          Math.abs(summary.verticalWeightTotal - 100) > 0.1
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {fmt2(summary.verticalWeightTotal)}%
                      </td>
                      <td className="py-3 text-right font-mono text-sm font-bold tabular-nums text-[#0054A6] dark:text-sky-400">
                        {summary.overallSafetyIndex.toFixed(6)} (
                        {fmt2(summary.overallSafetyIndex)})
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* Step 6, 8, 9 Full Breakdown Table */}
          <div
            className={`rounded-xl border p-4 sm:p-5 ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Langkah 9: Tabel Klasifikasi Kategori &amp; Rekomendasi Dasar WHO/PAHO
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {(['A', 'B', 'C'] as const).map((grade) => {
                const rec = HSI_CATEGORY_RECOMMENDATIONS[grade];
                const gStyle = getHsiCategoryStyle(grade);
                const isCurrent = summary.overallCategory === grade;
                return (
                  <div
                    key={grade}
                    className={`rounded-lg border p-3.5 ${
                      isCurrent
                        ? `${gStyle.borderClass} ${gStyle.bgClass}`
                        : isDark
                          ? 'border-slate-800 bg-slate-950/40'
                          : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-sm font-bold ${gStyle.textClass}`}
                      >
                        Kategori {grade} ({rec.rangeLabel})
                      </span>
                      {isCurrent && (
                        <span className="font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                          Status MHKN Saat Ini
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                      {rec.summaryId}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: ITEM WEIGHTING INFORMATION (PAGES 25-36)                   */}
      {/* ===================================================================== */}
      {activeSubTab === 'weights' && (
        <div
          className={`rounded-xl border ${
            isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
          }`}
        >
          <div
            className={`flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Hospital Safety Index (HSI): Informasi Bobot Item (Item 1–
                {summary.totalItems})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Referensi lengkap kode bahaya (A, E, B, BC) dan kontribusi bobot resmi
                setiap item terhadap modulnya.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={weightSearch}
                  onChange={(e) => setWeightSearch(e.target.value)}
                  placeholder="Cari item atau bahaya..."
                  className={`h-8 w-full rounded-lg border pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                    isDark
                      ? 'border-slate-700 bg-slate-950 text-slate-100'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
              </div>
              <select
                value={weightModuleFilter}
                onChange={(e) =>
                  setWeightModuleFilter(e.target.value as 'ALL' | HsiModuleId)
                }
                className={`h-8 rounded-lg border px-2.5 text-xs font-semibold ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                <option value="ALL">Semua Modul ({summary.totalItems})</option>
                {HSI_MODULE_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {HSI_MODULES_META[id].indonesianTitle}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleExportReport('all_items')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                Export 151 Item
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr
                  className={
                    isDark
                      ? 'border-b border-slate-800 bg-slate-950/60 text-slate-300'
                      : 'border-b border-slate-200 bg-slate-50 text-slate-700'
                  }
                >
                  <th className="w-14 px-3 py-2.5 text-center font-bold">No. Item</th>
                  <th className="w-20 px-3 py-2.5 text-center font-bold">Sub</th>
                  <th className="px-4 py-2.5 text-left font-bold">
                    Item Penilaian Daftar Periksa HSI
                  </th>
                  <th className="w-24 px-3 py-2.5 text-center font-bold">Bahaya</th>
                  <th className="w-28 px-3 py-2.5 text-center font-bold">
                    Bobot Modul (%)
                  </th>
                  <th className="w-24 px-3 py-2.5 text-center font-bold">Penilaian</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  isDark ? 'divide-slate-800' : 'divide-slate-200'
                }`}
              >
                {filteredWeightItems.map((it) => (
                  <tr
                    key={it.id}
                    className={
                      isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="px-3 py-2 text-center font-mono font-bold tabular-nums text-slate-500">
                      {it.number}
                    </td>
                    <td className="px-3 py-2 text-center font-mono text-[11px] font-semibold text-[#0054A6] dark:text-sky-400">
                      {it.subSectionId}
                    </td>
                    <td className="px-4 py-2 text-slate-900 dark:text-slate-100">
                      {it.title}
                    </td>
                    <td className="px-3 py-2 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {it.hazard}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-bold tabular-nums">
                      {it.weight}%
                    </td>
                    <td className="px-3 py-2 text-center text-[11px] font-semibold">
                      <span
                        className={
                          it.rating === 'high'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : it.rating === 'average'
                              ? 'text-amber-700 dark:text-amber-400'
                              : it.rating === 'low'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-400'
                        }
                      >
                        {ratingLabelId(it.rating)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 5: RECOMMENDATIONS, ACTION PRIORITIES & APPROVAL SHEET        */}
      {/* ===================================================================== */}
      {activeSubTab === 'approval' && (
        <div className="space-y-5">
          {/* Executive Recommendation Box */}
          <div
            className={`rounded-xl border p-4 sm:p-5 ${overallGradeStyle.borderClass} ${overallGradeStyle.bgClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={`text-base font-bold ${overallGradeStyle.textClass}`}>
                {overallRec.titleId}
              </h3>
              <span
                className={`font-mono text-sm font-bold tabular-nums ${overallGradeStyle.textClass}`}
              >
                HSI Keseluruhan: {fmt2(summary.overallSafetyIndex)} (
                {summary.overallSafetyIndex.toFixed(6)})
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-sm">
              {overallRec.summaryId}
            </p>
          </div>

          {/* Live Priority Action Plan */}
          <div
            className={`rounded-xl border p-4 sm:p-5 ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Prioritas Tindak Lanjut Peningkatan HSI ({activeYear})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Item berperingkat <span className="font-semibold text-red-600">Rendah</span>{' '}
              dan item <span className="font-semibold text-amber-700">Sedang</span>{' '}
              berbobot terbesar yang paling berdampak menaikkan skor HSI keseluruhan jika
              ditingkatkan.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Low Rated Items */}
              <div
                className={`rounded-lg border p-3.5 ${
                  isDark
                    ? 'border-red-900/60 bg-red-950/20'
                    : 'border-red-200 bg-red-50/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-red-700 dark:text-red-300">
                  <span>1. Item Berperingkat RENDAH (Prioritas Kritis)</span>
                  <span className="font-mono tabular-nums">
                    {priorityActionItems.lowItems.length} item
                  </span>
                </div>
                {priorityActionItems.lowItems.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    Tidak ada item berperingkat Rendah saat ini.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2 text-xs">
                    {priorityActionItems.lowItems.map((it) => (
                      <li
                        key={it.id}
                        className="flex items-start justify-between gap-2 rounded border border-red-200/80 bg-white p-2.5 dark:border-red-900/50 dark:bg-slate-900"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-red-600 dark:text-red-400">
                              #{it.number} ({it.subSectionId})
                            </span>{' '}
                            {it.title}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {HSI_MODULES_META[it.moduleId].code} · Bobot {it.weight}%
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleJumpToModule(it.moduleId, it.subSectionId)}
                          className="shrink-0 text-[11px] font-semibold text-[#0054A6] hover:underline dark:text-sky-400"
                        >
                          Perbaiki →
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Highest-Weight Average Items */}
              <div
                className={`rounded-lg border p-3.5 ${
                  isDark
                    ? 'border-amber-900/60 bg-amber-950/15'
                    : 'border-amber-200 bg-amber-50/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                  <span>2. Item SEDANG Berbobot Tertinggi</span>
                  <span className="font-mono tabular-nums">12 dampak terbesar</span>
                </div>
                <ul className="mt-2.5 max-h-72 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {priorityActionItems.avgItems.map((it) => (
                    <li
                      key={it.id}
                      className="flex items-start justify-between gap-2 rounded border border-amber-200/70 bg-white p-2 dark:border-amber-900/40 dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                            #{it.number} ({it.subSectionId})
                          </span>{' '}
                          {it.title}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {HSI_MODULES_META[it.moduleId].code} · Bobot {it.weight}%
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJumpToModule(it.moduleId, it.subSectionId)}
                        className="shrink-0 text-[11px] font-semibold text-[#0054A6] hover:underline dark:text-sky-400"
                      >
                        Buka →
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Editable 4-Signatory Approval Sheet (Page 7) */}
          <div
            className={`rounded-xl border p-4 sm:p-5 ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                  Lembar Pengesahan Hospital Safety Index {activeYear}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Otomatis tercantum pada pratinjau cetak dan export PDF dokumen HSI.
                </p>
              </div>
              {!editingSignatories ? (
                <button
                  type="button"
                  onClick={handleStartEditSignatories}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Ubah Pejabat Pengesahan
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveSignatories}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0054A6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00448A]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSignatories(false)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      isDark
                        ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(editingSignatories
                ? signatoriesDraft
                : currentWorkbook.signatories
              ).map((sig, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-4 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/50'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  {editingSignatories ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={sig.roleLabel}
                        onChange={(e) =>
                          setSignatoriesDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, roleLabel: e.target.value } : item
                            )
                          )
                        }
                        className={`h-8 w-full rounded border px-2 text-xs font-semibold ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-200'
                            : 'border-slate-300 bg-white text-slate-800'
                        }`}
                      />
                      <input
                        type="text"
                        value={sig.name}
                        onChange={(e) =>
                          setSignatoriesDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className={`h-8 w-full rounded border px-2 text-xs ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-100'
                            : 'border-slate-300 bg-white text-slate-900'
                        }`}
                      />
                      <input
                        type="text"
                        value={sig.title}
                        onChange={(e) =>
                          setSignatoriesDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        className={`h-8 w-full rounded border px-2 text-xs ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-300'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      />
                    </div>
                  ) : (
                    <div className="flex h-full flex-col justify-between text-center">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {sig.roleLabel}
                      </div>
                      <div className="my-7 border-b border-dashed border-slate-300 dark:border-slate-700" />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {sig.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {sig.title}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      </>)}
      {/* MODAL: TAMBAH ITEM PENILAIAN HSI BARU                                 */}
      {/* ===================================================================== */}
      {addItemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div
            className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border p-5 shadow-2xl ${
              isDark
                ? 'border-slate-800 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">
                  Tambah Item Penilaian HSI ({activeYear})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Item baru akan otomatis terintegrasi ke perhitungan modul dan diagram.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddItemModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNewItem} className="mt-4 space-y-3.5">
              {itemFormError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {itemFormError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Modul HSI</label>
                  <select
                    value={itemDraft.moduleId}
                    onChange={(e) => {
                      const nextMod = e.target.value as HsiModuleId;
                      const firstSub =
                        HSI_SUBSECTIONS.find((s) => s.moduleId === nextMod)?.id ?? '2.1';
                      setItemDraft((prev) => ({
                        ...prev,
                        moduleId: nextMod,
                        subSectionId: firstSub,
                      }));
                    }}
                    className={`h-9 w-full rounded-lg border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    {HSI_MODULE_ORDER.map((id) => (
                      <option key={id} value={id}>
                        {HSI_MODULES_META[id].indonesianTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">Sub-Bagian</label>
                  <select
                    value={itemDraft.subSectionId}
                    onChange={(e) =>
                      setItemDraft((prev) => ({
                        ...prev,
                        subSectionId: e.target.value,
                      }))
                    }
                    className={`h-9 w-full rounded-lg border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    {HSI_SUBSECTIONS.filter(
                      (s) => s.moduleId === itemDraft.moduleId
                    ).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Nama Item Penilaian *
                </label>
                <input
                  type="text"
                  value={itemDraft.title}
                  onChange={(e) =>
                    setItemDraft((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Contoh: Kesiapan sistem cadangan listrik ruang bedah"
                  className={`h-9 w-full rounded-lg border px-3 text-xs ${
                    isDark
                      ? 'border-slate-700 bg-slate-950 text-slate-100'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Bobot Modul (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.01"
                    max="100"
                    value={itemDraft.weight}
                    onChange={(e) =>
                      setItemDraft((prev) => ({ ...prev, weight: e.target.value }))
                    }
                    className={`h-9 w-full rounded-lg border px-2.5 font-mono text-xs tabular-nums ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Kode Bahaya</label>
                  <input
                    type="text"
                    value={itemDraft.hazard}
                    onChange={(e) =>
                      setItemDraft((prev) => ({ ...prev, hazard: e.target.value }))
                    }
                    className={`h-9 w-full rounded-lg border px-2.5 font-mono text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Penilaian Awal</label>
                  <select
                    value={itemDraft.rating}
                    onChange={(e) =>
                      setItemDraft((prev) => ({
                        ...prev,
                        rating: e.target.value as HsiRating,
                      }))
                    }
                    className={`h-9 w-full rounded-lg border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    <option value="low">Rendah</option>
                    <option value="average">Sedang</option>
                    <option value="high">Tinggi</option>
                    <option value="blank">Tidak diisi</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-red-700 dark:text-red-400">
                    Kriteria Rendah
                  </label>
                  <input
                    type="text"
                    value={itemDraft.criteriaLow}
                    onChange={(e) =>
                      setItemDraft((prev) => ({ ...prev, criteriaLow: e.target.value }))
                    }
                    className={`h-8 w-full rounded border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Kriteria Sedang
                  </label>
                  <input
                    type="text"
                    value={itemDraft.criteriaAverage}
                    onChange={(e) =>
                      setItemDraft((prev) => ({
                        ...prev,
                        criteriaAverage: e.target.value,
                      }))
                    }
                    className={`h-8 w-full rounded border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Kriteria Tinggi
                  </label>
                  <input
                    type="text"
                    value={itemDraft.criteriaHigh}
                    onChange={(e) =>
                      setItemDraft((prev) => ({ ...prev, criteriaHigh: e.target.value }))
                    }
                    className={`h-8 w-full rounded border px-2.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddItemModalOpen(false)}
                  className={`h-9 rounded-lg border px-4 text-xs font-semibold ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#0054A6] px-4 text-xs font-semibold text-white hover:bg-[#00448A]"
                >
                  Simpan Item HSI
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: TAMBAH WORKBOOK HSI TAHUN BARU                                 */}
      {/* ===================================================================== */}
      {addYearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-xl border p-5 shadow-2xl ${
              isDark
                ? 'border-slate-800 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold">Buat Buku Kerja HSI Tahun Baru</h3>
              <button
                type="button"
                onClick={() => setAddYearModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateYearWorkbook} className="mt-4 space-y-4">
              {newYearError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {newYearError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Tahun Penilaian HSI
                </label>
                <input
                  type="number"
                  min={2020}
                  max={2050}
                  value={newYearInput}
                  onChange={(e) => setNewYearInput(e.target.value)}
                  className={`h-9 w-full rounded-lg border px-3 font-mono text-xs tabular-nums ${
                    isDark
                      ? 'border-slate-700 bg-slate-950 text-slate-100'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-semibold">Sumber Data Awal:</div>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="radio"
                    checked={newYearMode === 'clone'}
                    onChange={() => setNewYearMode('clone')}
                    className="mt-0.5 accent-[#0054A6]"
                  />
                  <span>
                    Salin dari data aktif tahun{' '}
                    <span className="font-mono font-bold">{activeYear}</span> (evaluasi
                    tahunan lanjutan)
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="radio"
                    checked={newYearMode === 'official'}
                    onChange={() => setNewYearMode('official')}
                    className="mt-0.5 accent-[#0054A6]"
                  />
                  <span>Gunakan templat resmi WHO/PAHO MHKN 2026 (151 item)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddYearModalOpen(false)}
                  className={`h-9 rounded-lg border px-4 text-xs font-semibold ${
                    isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#0054A6] px-4 text-xs font-semibold text-white hover:bg-[#00448A]"
                >
                  Buat Buku Kerja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={deleteWorkbookOpen}
        itemName={`Buku kerja HSI Tahun ${activeYear}`}
        itemDetail="Seluruh item dan penilaian tahun ini ikut terhapus"
        onCancel={() => setDeleteWorkbookOpen(false)}
        onConfirm={handleDeleteWorkbook}
      />

      <ConfirmDeleteModal
        open={confirmDeleteId !== null}
        itemName={deleteItemName || 'Item penilaian HSI'}
        itemDetail="Item akan hilang dari daftar periksa HSI buku kerja ini"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) handleDeleteItem(confirmDeleteId);
        }}
      />
    </div>
  );
});
