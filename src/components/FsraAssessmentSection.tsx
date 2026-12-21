import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowRightCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileBarChart2,
  Flame,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FSRA_CATEGORIES,
  FSRA_CATEGORY_MAP,
  FSRA_GUIDANCE_NOTES,
  FSRA_OFFICIAL_SCOPE,
  computeFsraSummary,
  createBlankFsraYearWorkbook,
  createOfficialFsra2026Workbook,
  getFsraRatingLabel,
  loadFsraWorkbooks,
  saveFsraWorkbooks,
  type FsraCategoryCode,
  type FsraChecklistItem,
  type FsraFindingItem,
  type FsraFindingStatus,
  type FsraPicOwner,
  type FsraRating,
  type FsraYearWorkbook,
} from '../data/fsraOfficial2026Data';
import type { SessionUser } from '../types/hse';
import {
  buildOfficialFsraWorkbookReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  buildRecapSheet,
  downloadExportWorkbook,
  type ExportFormat,
  type ExportSheetData,
} from '../utils/exportAllData';
import { subflowFlow } from '../utils/exportFlows';
import { buildYearOptions } from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface FsraAssessmentHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
  /** Sheet Excel seluruh data FSRA tahun aktif (untuk Export Semua Data). */
  getExportSheets: () => ExportSheetData[];
  getActiveYear: () => number;
}

interface FsraAssessmentSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onCountChange?: (totalItems: number) => void;
}

type FsraSubTab = 'dashboard' | 'bagian1' | 'bagian2' | 'panduan';

interface ItemDraft {
  id?: string;
  category: FsraCategoryCode;
  pic: FsraPicOwner;
  question: string;
  rating: FsraRating;
  supportingNote: string;
}

interface FindingDraft {
  id?: string;
  rincianTemuan: string;
  kontrolSudahAda: string;
  kontrolTambahan: string;
  dilakukanOleh: string;
  direviewOleh: string;
  deadline: string;
  status: FsraFindingStatus;
  linkedItemNo?: number;
}

function formatIsoDateId(iso: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function ratingBadgeClass(rating: FsraRating): string {
  switch (rating) {
    case 'baik':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'kurang_baik':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
    case 'na':
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    case 'kosong':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  }
}

export const FsraAssessmentSection = forwardRef<FsraAssessmentHandle, FsraAssessmentSectionProps>(
  function FsraAssessmentSection({ user, theme, onOpenPrintReport, onCountChange }, ref) {
    const isDark = theme === 'dark';
    const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
    const chartTickColor = isDark ? '#94A3B8' : '#475569';

    const [workbooks, setWorkbooks] = useState<Record<number, FsraYearWorkbook>>(() =>
      loadFsraWorkbooks()
    );
    const [activeYear, setActiveYear] = useState<number>(2026);
    const [activeTab, setActiveTab] = useState<FsraSubTab>('dashboard');

    // Filters for Bagian 1
    const [categoryFilter, setCategoryFilter] = useState<'ALL' | FsraCategoryCode>('ALL');
    const [picFilter, setPicFilter] = useState<'ALL' | FsraPicOwner>('ALL');
    const [ratingFilter, setRatingFilter] = useState<'ALL' | FsraRating>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Modals & confirmations
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [itemDraft, setItemDraft] = useState<ItemDraft>({
      category: 'A',
      pic: 'FMSGA',
      question: '',
      rating: 'baik',
      supportingNote: '',
    });
    const [findingModalOpen, setFindingModalOpen] = useState(false);
    const [findingDraft, setFindingDraft] = useState<FindingDraft>({
      rincianTemuan: '',
      kontrolSudahAda: '',
      kontrolTambahan: '',
      dilakukanOleh: 'HSE, FMS & GA',
      direviewOleh: 'Hospital Director & QR',
      deadline: '',
      status: 'Dalam Proses',
    });
    const [newYearModalOpen, setNewYearModalOpen] = useState(false);
    const [newYearInput, setNewYearInput] = useState<string>(String(new Date().getFullYear() + 1));
    const [newYearMode, setNewYearMode] = useState<'blank' | 'copy'>('blank');
    const [confirmResetOpen, setConfirmResetOpen] = useState(false);
    const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
    const [confirmDeleteFindingId, setConfirmDeleteFindingId] = useState<string | null>(null);
    const [deleteItemName, setDeleteItemName] = useState('');
    const [deleteFindingName, setDeleteFindingName] = useState('');
    const [deleteWorkbookOpen, setDeleteWorkbookOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const showToast = (msg: string) => {
      setToastMessage(msg);
      window.setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3600);
    };

    useEffect(() => {
      saveFsraWorkbooks(workbooks);
    }, [workbooks]);

    const workbookYears = useMemo(
      () => Object.keys(workbooks).map(Number).sort((a, b) => b - a),
      [workbooks]
    );
    // Dropdown tahun memakai rentang bersama (s.d. tahun berjalan + 10);
    // tahun tanpa workbook tampil sebagai keadaan kosong, bukan data karangan.
    const availableYears = useMemo(
      () => buildYearOptions(workbookYears),
      [workbookYears]
    );
    const hasWorkbook = Boolean(workbooks[activeYear]);

    const activeWorkbook = useMemo(
      () => workbooks[activeYear] ?? workbooks[2026] ?? createOfficialFsra2026Workbook(),
      [workbooks, activeYear]
    );

    const summary = useMemo(() => computeFsraSummary(activeWorkbook), [activeWorkbook]);

    useEffect(() => {
      onCountChange?.(hasWorkbook ? summary.total : 0);
    }, [summary.total, hasWorkbook, onCountChange]);

    const buildFsraExportSheets = (): ExportSheetData[] => {
      const itemHeaders = ['No', 'Kategori', 'Nama Kategori', 'PIC', 'Item Penilaian', 'Penilaian', 'Catatan Pendukung'];
      const ratingId = (r: string) =>
        r === 'baik' ? 'Baik' : r === 'kurang_baik' ? 'Kurang Baik' : r === 'na' ? 'N/A' : 'Belum Diisi';
      const itemRow = (it: FsraChecklistItem) => [
        it.no, it.category, FSRA_CATEGORY_MAP[it.category]?.name ?? '', it.pic,
        it.question, ratingId(it.rating), it.supportingNote,
      ];
      if (!hasWorkbook) {
        return [
          { name: 'Data FSRA', headers: itemHeaders, rows: [], note: `Belum ada data instrumen FSRA untuk Tahun ${activeYear}. Buat workbook tahun ini melalui tombol Tahun Baru untuk mulai mengisi.` },
          buildRecapSheet('Rekapitulasi FSRA', [['Total item', 0]], []),
        ];
      }
      const items = [...activeWorkbook.items].sort((a, b) => a.no - b.no);
      return [
        { name: 'Data FSRA', headers: itemHeaders, rows: items.map(itemRow), note: `Instrumen FSRA Tahun ${activeWorkbook.year}. Penilai: ${activeWorkbook.metadata.assessorTeam}; tanggal penilaian ${activeWorkbook.metadata.assessmentDate}.` },
        ...FSRA_CATEGORIES.map((cat) => ({
          name: `Kategori ${cat.code}`,
          headers: itemHeaders,
          rows: items.filter((it) => it.category === cat.code).map(itemRow),
        })),
        {
          name: 'Temuan FSRA',
          headers: ['No', 'Rincian Temuan', 'Kontrol Sudah Ada', 'Kontrol Tambahan', 'Dilakukan Oleh', 'Direview Oleh', 'Deadline', 'Status', 'Item Terkait'],
          rows: activeWorkbook.findings.map((f, i) => [
            i + 1, f.rincianTemuan, f.kontrolSudahAda, f.kontrolTambahan,
            f.dilakukanOleh, f.direviewOleh, f.deadline, f.status, f.linkedItemNo ?? '',
          ]),
        },
        {
          name: 'Rekap per Kategori FSRA',
          headers: ['Kode', 'Kategori', 'PIC', 'Total', 'Baik', 'Kurang Baik', 'N/A', 'Belum Diisi', 'Baik (%)', 'Baik Efektif (%)'],
          rows: summary.categories.map((c) => [
            c.code, c.name, c.picLabel, c.total, c.baik, c.kurangBaik, c.na, c.kosong,
            Math.round(c.baikPct * 10) / 10, Math.round(c.effectiveBaikPct * 10) / 10,
          ]),
        },
        buildRecapSheet(
          'Rekapitulasi FSRA',
          [
            ['Total item', summary.total],
            ['Baik', `${summary.baik} (${Math.round(summary.baikPct * 10) / 10}%)`],
            ['Kurang Baik', `${summary.kurangBaik} (${Math.round(summary.kurangBaikPct * 10) / 10}%)`],
            ['N/A', summary.na],
            ['Belum diisi', summary.kosong],
            ['Total temuan', summary.findingsTotal],
            ['Temuan dalam proses', summary.findingsOpen],
            ['Temuan selesai', summary.findingsDone],
          ],
          [
            { label: 'Item Kurang Baik', entries: summary.kurangBaikItems.map((it) => [`No ${it.no} - ${it.question}`, 1] as [string, number]) },
          ]
        ),
      ];
    };

    const handleExportAllData = async (format: ExportFormat) => {
      await downloadExportWorkbook({
      flows: subflowFlow('k3_proteksi_kebakaran', 'fire_fsra'),
        title: `Export Semua Data - Fire Safety Risk Assessment (FSRA) ${activeYear}`,
        slug: 'fsra',
        yearLabel: String(activeYear),
        preparedBy: user.name,
        sheets: buildFsraExportSheets(),
      }, format);
    };

    const updateActiveWorkbook = (updater: (prev: FsraYearWorkbook) => FsraYearWorkbook) => {
      setWorkbooks((prev) => {
        const current = prev[activeYear] ?? createOfficialFsra2026Workbook();
        const next = updater(current);
        return {
          ...prev,
          [activeYear]: {
            ...next,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    };

    const handleOpenCreateItem = (defaultCat?: FsraCategoryCode) => {
      const cat = defaultCat ?? (categoryFilter === 'ALL' ? 'A' : categoryFilter);
      setItemDraft({
        category: cat,
        pic: FSRA_CATEGORY_MAP[cat].defaultPic,
        question: '',
        rating: 'baik',
        supportingNote: '',
      });
      setItemModalOpen(true);
    };

    const handleOpenEditItem = (item: FsraChecklistItem) => {
      setItemDraft({
        id: item.id,
        category: item.category,
        pic: item.pic,
        question: item.question,
        rating: item.rating,
        supportingNote: item.supportingNote,
      });
      setItemModalOpen(true);
    };

    const handleSaveItem = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedQ = itemDraft.question.trim();
      if (!trimmedQ) return;

      updateActiveWorkbook((wb) => {
        if (itemDraft.id) {
          return {
            ...wb,
            items: wb.items.map((it) =>
              it.id === itemDraft.id
                ? {
                    ...it,
                    category: itemDraft.category,
                    pic: itemDraft.pic,
                    question: trimmedQ,
                    rating: itemDraft.rating,
                    supportingNote: itemDraft.supportingNote.trim(),
                  }
                : it
            ),
          };
        }
        const nextNo = wb.items.reduce((m, it) => Math.max(m, it.no), 0) + 1;
        const created: FsraChecklistItem = {
          id: `fsra-${wb.year}-item-${Date.now()}`,
          no: nextNo,
          category: itemDraft.category,
          pic: itemDraft.pic,
          question: trimmedQ,
          rating: itemDraft.rating,
          supportingNote: itemDraft.supportingNote.trim(),
        };
        return {
          ...wb,
          items: [...wb.items, created],
        };
      });

      setItemModalOpen(false);
      showToast(itemDraft.id ? 'Item FSRA berhasil diperbarui.' : 'Item penilaian FSRA baru ditambahkan.');
    };

    const handleQuickRating = (itemId: string, rating: FsraRating) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        items: wb.items.map((it) => (it.id === itemId ? { ...it, rating } : it)),
      }));
    };

    const handleInlineNoteChange = (itemId: string, supportingNote: string) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        items: wb.items.map((it) => (it.id === itemId ? { ...it, supportingNote } : it)),
      }));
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
      showToast(`Buku kerja FSRA Tahun ${activeYear} dihapus.`);
    };

    const handleDeleteItem = (itemId: string) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        items: wb.items
          .filter((it) => it.id !== itemId)
          .map((it, idx) => ({ ...it, no: idx + 1 })),
      }));
      setConfirmDeleteItemId(null);
      showToast('Item penilaian dihapus & nomor item diurutkan ulang.');
    };

    const handleOpenCreateFinding = (prefillFromItem?: FsraChecklistItem) => {
      setFindingDraft({
        rincianTemuan: prefillFromItem
          ? `[Item #${prefillFromItem.no} · Kategori ${prefillFromItem.category}] ${prefillFromItem.supportingNote || prefillFromItem.question}`
          : '',
        kontrolSudahAda: '',
        kontrolTambahan: '',
        dilakukanOleh: prefillFromItem?.pic === 'FMSGA' ? 'FMS & GA' : 'HSE, FMS & GA',
        direviewOleh: 'Hospital Director & QR',
        deadline: `Desember ${activeWorkbook.year}`,
        status: 'Dalam Proses',
        linkedItemNo: prefillFromItem?.no,
      });
      setFindingModalOpen(true);
    };

    const handleOpenEditFinding = (finding: FsraFindingItem) => {
      setFindingDraft({ ...finding });
      setFindingModalOpen(true);
    };

    const handleSaveFinding = (e: React.FormEvent) => {
      e.preventDefault();
      if (!findingDraft.rincianTemuan.trim()) return;

      updateActiveWorkbook((wb) => {
        if (findingDraft.id) {
          return {
            ...wb,
            findings: wb.findings.map((f) =>
              f.id === findingDraft.id
                ? {
                    ...f,
                    rincianTemuan: findingDraft.rincianTemuan.trim(),
                    kontrolSudahAda: findingDraft.kontrolSudahAda.trim(),
                    kontrolTambahan: findingDraft.kontrolTambahan.trim(),
                    dilakukanOleh: findingDraft.dilakukanOleh.trim() || 'HSE & FMSGA',
                    direviewOleh: findingDraft.direviewOleh.trim() || 'Hospital Director & QR',
                    deadline: findingDraft.deadline.trim() || '-',
                    status: findingDraft.status,
                    linkedItemNo: findingDraft.linkedItemNo,
                  }
                : f
            ),
          };
        }
        const created: FsraFindingItem = {
          id: `fsra-finding-${wb.year}-${Date.now()}`,
          rincianTemuan: findingDraft.rincianTemuan.trim(),
          kontrolSudahAda: findingDraft.kontrolSudahAda.trim(),
          kontrolTambahan: findingDraft.kontrolTambahan.trim(),
          dilakukanOleh: findingDraft.dilakukanOleh.trim() || 'HSE & FMSGA',
          direviewOleh: findingDraft.direviewOleh.trim() || 'Hospital Director & QR',
          deadline: findingDraft.deadline.trim() || '-',
          status: findingDraft.status,
          linkedItemNo: findingDraft.linkedItemNo,
        };
        return {
          ...wb,
          findings: [...wb.findings, created],
        };
      });

      setFindingModalOpen(false);
      setActiveTab('bagian2');
      showToast(findingDraft.id ? 'Temuan Bagian 2 diperbarui.' : 'Temuan penting baru ditambahkan ke Bagian 2.');
    };

    const handleToggleFindingStatus = (findingId: string) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        findings: wb.findings.map((f) =>
          f.id === findingId
            ? { ...f, status: f.status === 'Selesai' ? 'Dalam Proses' : 'Selesai' }
            : f
        ),
      }));
    };

    const handleDeleteFinding = (findingId: string) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        findings: wb.findings.filter((f) => f.id !== findingId),
      }));
      setConfirmDeleteFindingId(null);
      showToast('Temuan Bagian 2 dihapus.');
    };

    const handleCreateNewYear = (e: React.FormEvent) => {
      e.preventDefault();
      const targetYear = Number(newYearInput);
      if (!Number.isFinite(targetYear) || targetYear < 2020 || targetYear > 2100) return;

      if (workbooks[targetYear]) {
        setActiveYear(targetYear);
        setNewYearModalOpen(false);
        showToast(`Tahun ${targetYear} sudah tersedia — dialihkan ke lembar FSRA ${targetYear}.`);
        return;
      }

      const nextWb: FsraYearWorkbook =
        newYearMode === 'copy'
          ? {
              ...activeWorkbook,
              year: targetYear,
              metadata: {
                ...activeWorkbook.metadata,
                assessmentDate: `${targetYear}-07-08`,
                nextReviewDate: `${targetYear + 1}-07-08`,
                approvalPlaceDate: `Jakarta, 09 Juli ${targetYear}`,
              },
              items: activeWorkbook.items.map((it, idx) => ({
                ...it,
                id: `fsra-${targetYear}-item-${idx + 1}`,
              })),
              findings: activeWorkbook.findings.map((f, idx) => ({
                ...f,
                id: `fsra-finding-${targetYear}-${idx + 1}`,
              })),
              updatedAt: new Date().toISOString(),
            }
          : createBlankFsraYearWorkbook(targetYear, activeWorkbook);

      setWorkbooks((prev) => ({ ...prev, [targetYear]: nextWb }));
      setActiveYear(targetYear);
      setNewYearModalOpen(false);
      showToast(`Lembar kerja FSRA ${targetYear} berhasil dibuat.`);
    };

    const handleReset2026 = () => {
      setWorkbooks((prev) => ({ ...prev, 2026: createOfficialFsra2026Workbook() }));
      setActiveYear(2026);
      setConfirmResetOpen(false);
      showToast('Data resmi FSRA MHKN 2026 (58 item & 2 temuan) dipulihkan.');
    };

    const handleExportCurrent = (mode?: 'summary' | 'bagian1' | 'bagian2') => {
      const resolvedMode =
        mode ??
        (activeTab === 'bagian1' ? 'bagian1' : activeTab === 'bagian2' ? 'bagian2' : 'summary');
      onOpenPrintReport(
        buildOfficialFsraWorkbookReport(activeWorkbook, {
          mode: resolvedMode,
          categoryFilter: resolvedMode === 'bagian1' ? categoryFilter : 'ALL',
          preparedBy: user.name,
        })
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: () => {
        if (activeTab === 'bagian2') {
          handleOpenCreateFinding();
        } else {
          setActiveTab('bagian1');
          handleOpenCreateItem();
        }
      },
      openExportReport: () => handleExportCurrent(),
      getExportSheets: () => buildFsraExportSheets(),
      getActiveYear: () => activeYear,
    }));

    const filteredItems = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return activeWorkbook.items.filter((it) => {
        if (categoryFilter !== 'ALL' && it.category !== categoryFilter) return false;
        if (picFilter !== 'ALL' && it.pic !== picFilter) return false;
        if (ratingFilter !== 'ALL' && it.rating !== ratingFilter) return false;
        if (q) {
          const hay = `${it.no} ${it.category} ${FSRA_CATEGORY_MAP[it.category].name} ${it.question} ${it.supportingNote} ${it.pic}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [activeWorkbook.items, categoryFilter, picFilter, ratingFilter, searchQuery]);

    // Saringan Tahun+Bulan daftar item FSRA Bagian 1: dirangkai sesudah
    // kategori/PIC/penilaian/pencarian dan hanya menyaring tampilan daftar
    // (ringkasan, diagram, temuan Bagian 2, dan ekspor tetap memakai buku
    // kerja tahun aktif utuh). Tanggal memakai tanggal penilaian buku kerja
    // (metadata.assessmentDate); bila kosong, memakai awal tahun penilaian.
    const ym = useYearMonthFilter(
      filteredItems,
      () =>
        activeWorkbook.metadata.assessmentDate || `${activeWorkbook.year}-01-01`
    );

    // Ganti tahun buku kerja di kepala halaman mengembalikan saringan
    // periode daftar ke Semua Tahun/Semua Bulan agar daftar tidak kosong
    // tanpa sebab yang terlihat.
    useEffect(() => {
      ym.setYear('SEMUA');
      ym.setMonth('SEMUA');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeYear]);

    const groupedFilteredCategories = useMemo(() => {
      return FSRA_CATEGORIES.map((cat) => ({
        meta: cat,
        items: ym.filtered.filter((it) => it.category === cat.code),
      })).filter((group) => group.items.length > 0);
    }, [ym.filtered]);

    // Chart datasets
    const categoryBarData = useMemo(
      () =>
        summary.categories.map((c) => ({
          code: c.code,
          name: `${c.code}. ${c.name}`,
          Baik: c.baik,
          'Kurang Baik': c.kurangBaik,
          'N/A': c.na,
          'Tidak diisi': c.kosong,
          baikPct: c.baikPct,
          total: c.total,
        })),
      [summary.categories]
    );

    const overallDistributionData = useMemo(
      () => [
        { label: 'Baik', count: summary.baik, pct: summary.baikPct, fill: '#00A651' },
        { label: 'Kurang Baik', count: summary.kurangBaik, pct: summary.kurangBaikPct, fill: '#DC2626' },
        { label: 'N/A', count: summary.na, pct: summary.naPct, fill: '#94A3B8' },
        { label: 'Tidak diisi', count: summary.kosong, pct: summary.kosongPct, fill: '#F59E0B' },
      ],
      [summary]
    );

    const jumpToCategory = (catCode: FsraCategoryCode) => {
      setCategoryFilter(catCode);
      setRatingFilter('ALL');
      setPicFilter('ALL');
      setSearchQuery('');
      setActiveTab('bagian1');
    };

    return (
      <div className="space-y-5">
        {toastMessage && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Header & Multi-Year Control Strip */}
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="space-y-4">
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                  Tools Penilaian Risiko Keselamatan Kebakaran · FSRA
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {activeWorkbook.metadata.hospitalName}
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold leading-tight text-balance text-slate-900 dark:text-white">
                Fire Safety Risk Assessment (FSRA) MHKN {hasWorkbook ? activeWorkbook.year : activeYear}
              </h3>
              <dl className="grid grid-cols-1 gap-2 pt-0.5 min-[480px]:grid-cols-3 sm:max-w-2xl">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Penilai
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {activeWorkbook.metadata.assessorTeam}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Tanggal Penilaian
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {formatIsoDateId(activeWorkbook.metadata.assessmentDate)}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Reviu Selanjutnya
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {formatIsoDateId(activeWorkbook.metadata.nextReviewDate)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="fsra-year-select" className="sr-only">
                Pilih Tahun FSRA
              </label>
              <select
                id="fsra-year-select"
                value={activeYear}
                onChange={(e) => setActiveYear(Number(e.target.value))}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                    {workbooks[yr] ? '' : ' (belum ada data)'}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  const maxYr = Math.max(...workbookYears, new Date().getFullYear());
                  setNewYearInput(String(maxYr + 1));
                  setNewYearMode('blank');
                  setNewYearModalOpen(true);
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                <span>Tahun Baru</span>
              </button>

              {hasWorkbook && (
                <button
                  type="button"
                  onClick={() => setDeleteWorkbookOpen(true)}
                  className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-700/70 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-xs font-semibold text-red-700 dark:text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Buku Kerja {activeYear}</span>
                </button>
              )}

              {activeYear === 2026 && (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                  title="Pulihkan data resmi MHKN 2026"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset 2026</span>
                </button>
              )}

              <ExportAllButton onExport={handleExportAllData} />
              <button
                type="button"
                onClick={() => handleExportCurrent()}
                className="h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Export Laporan FSRA</span>
              </button>
            </div>
          </div>

          {hasWorkbook && (<>
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Status Baik (Kepatuhan)
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                  {summary.baikPct.toFixed(1).replace('.', ',')}%
                </span>
                <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {summary.baik}/{summary.total} item
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Efektif (tanpa N/A): <strong className="font-mono">{summary.effectiveBaikPct.toFixed(1).replace('.', ',')}%</strong>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Status Kurang Baik
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    summary.kurangBaik > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {summary.kurangBaik}
                </span>
                <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  ({summary.kurangBaikPct.toFixed(1).replace('.', ',')}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {summary.kurangBaik > 0
                  ? 'Perlu pengendalian & tindak lanjut'
                  : 'Seluruh item memenuhi standar'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                N/A &amp; Belum Diisi
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-2xl font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {summary.na}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">N/A</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {summary.kosong}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Kosong</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                N/A: {summary.naPct.toFixed(1).replace('.', ',')}% · Belum diisi:{' '}
                {summary.kosongPct.toFixed(1).replace('.', ',')}%
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Temuan Penting (Bagian 2)
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                  {summary.findingsTotal}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-300">temuan tercatat</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {summary.findingsOpen} Dalam Proses · {summary.findingsDone} Selesai
              </p>
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {[
              {
                id: 'dashboard' as FsraSubTab,
                label: 'Ringkasan & Diagram Batang',
                icon: FileBarChart2,
              },
              {
                id: 'bagian1' as FsraSubTab,
                label: `Checklist Bagian 1 (${summary.total} Item)`,
                icon: ClipboardCheck,
              },
              {
                id: 'bagian2' as FsraSubTab,
                label: `Temuan & Tindak Lanjut Bagian 2 (${summary.findingsTotal})`,
                icon: ShieldAlert,
              },
              {
                id: 'panduan' as FsraSubTab,
                label: 'Panduan, Metadata & Pengesahan',
                icon: BookOpen,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0054A6] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          </>)}
        </div>

        {!hasWorkbook && (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Belum ada data instrumen FSRA untuk Tahun {activeYear}
            </p>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Penilaian FSRA tahun ini belum dibuat. Data tahun lain tidak ditampilkan
              sebagai data {activeYear}. Buat workbook tahun ini untuk mulai mengisi
              checklist kategori A-L.
            </p>
            <button
              type="button"
              onClick={() => {
                setNewYearInput(String(activeYear));
                setNewYearMode('blank');
                setNewYearModalOpen(true);
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#00448A] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Workbook Tahun {activeYear}
            </button>
          </div>
        )}

        {hasWorkbook && (<>
        {/* TAB 1: DASHBOARD RINGKASAN & DIAGRAM BATANG */}
        {activeTab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Stacked Bar Chart: Hasil Penilaian per Kategori A-L */}
              <div className="xl:col-span-8 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Diagram Batang Hasil Penilaian per Kategori (A–L)
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Klik batang kategori mana saja untuk langsung membuka &amp; mengedit item penilaian kategori tersebut
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    Total {summary.total} Item
                  </span>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryBarData}
                      margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                      <XAxis
                        dataKey="code"
                        tick={{ fontSize: 12, fill: chartTickColor, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: chartTickColor }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(0,84,166,0.05)' }}
                        contentStyle={{
                          backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                        labelFormatter={(label) => {
                          const cat = FSRA_CATEGORY_MAP[label as FsraCategoryCode];
                          return cat ? `${cat.code}. ${cat.name} (${cat.picLabel})` : String(label);
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="Baik"
                        stackId="fsra"
                        fill="#00A651"
                        maxBarSize={36}
                        isAnimationActive={false}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const payload = (barData as { payload?: { code?: FsraCategoryCode } })?.payload;
                          if (payload?.code) jumpToCategory(payload.code);
                        }}
                      />
                      <Bar
                        dataKey="Kurang Baik"
                        stackId="fsra"
                        fill="#DC2626"
                        maxBarSize={36}
                        isAnimationActive={false}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const payload = (barData as { payload?: { code?: FsraCategoryCode } })?.payload;
                          if (payload?.code) jumpToCategory(payload.code);
                        }}
                      />
                      <Bar
                        dataKey="N/A"
                        stackId="fsra"
                        fill="#94A3B8"
                        maxBarSize={36}
                        isAnimationActive={false}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const payload = (barData as { payload?: { code?: FsraCategoryCode } })?.payload;
                          if (payload?.code) jumpToCategory(payload.code);
                        }}
                      />
                      <Bar
                        dataKey="Tidak diisi"
                        stackId="fsra"
                        fill="#F59E0B"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                        isAnimationActive={false}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const payload = (barData as { payload?: { code?: FsraCategoryCode } })?.payload;
                          if (payload?.code) jumpToCategory(payload.code);
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Overall Distribution Bar Chart + Summary Table */}
              <div className="xl:col-span-4 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Hasil Keseluruhan Penilaian
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Terintegrasi otomatis dari seluruh item Checklist Bagian 1
                  </p>
                  <div className="h-[155px] w-full mt-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={overallDistributionData}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: chartTickColor }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={92}
                          tick={{ fontSize: 11, fill: chartTickColor }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            borderRadius: 10,
                            fontSize: 12,
                          }}
                          formatter={(val: unknown) => [`${val} item`, 'Jumlah']}
                        />
                        <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
                          {overallDistributionData.map((entry) => (
                            <Cell key={entry.label} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[300px] text-xs border-collapse">
                    <colgroup>
                      <col />
                      <col className="w-[76px]" />
                      <col className="w-[92px]" />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                        <th className="py-1.5 pr-2 text-left font-semibold">Penilaian</th>
                        <th className="py-1.5 px-2 text-right font-semibold whitespace-nowrap">Jumlah</th>
                        <th className="py-1.5 pl-2 text-right font-semibold whitespace-nowrap">Persentase</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {overallDistributionData.map((row) => (
                        <tr key={row.label}>
                          <td className="py-1.5 pr-2 align-middle font-medium text-slate-800 dark:text-slate-200">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                                style={{ backgroundColor: row.fill }}
                              />
                              <span>{row.label}</span>
                            </span>
                          </td>
                          <td className="py-1.5 px-2 align-middle text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {row.count}
                          </td>
                          <td className="py-1.5 pl-2 align-middle text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {row.pct.toFixed(1).replace('.', ',')}%
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold border-t border-slate-200 dark:border-slate-700">
                        <td className="py-2 pr-2 align-middle text-slate-900 dark:text-white">Total</td>
                        <td className="py-2 px-2 align-middle text-right font-mono text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          {summary.total}
                        </td>
                        <td className="py-2 pl-2 align-middle text-right font-mono text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          100%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Item Berstatus Kurang Baik Auto-Panel */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Item Berstatus Kurang Baik ({summary.kurangBaikItems.length})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('ALL');
                    setRatingFilter('kurang_baik');
                    setActiveTab('bagian1');
                  }}
                  className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Lihat di Checklist Bagian 1
                </button>
              </div>

              {summary.kurangBaikItems.length === 0 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3.5 py-2.5">
                  Tidak ada item berstatus Kurang Baik pada FSRA tahun {activeWorkbook.year}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3 w-12">No</th>
                        <th className="py-2 px-3 w-16">Kat.</th>
                        <th className="py-2 px-3">Pertanyaan</th>
                        <th className="py-2 px-3">Kegiatan / Dokumen Pendukung</th>
                        <th className="py-2 pl-3 text-right w-40">Tindak Lanjut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {summary.kurangBaikItems.map((it) => (
                        <tr key={it.id} className="hover:bg-red-50/40 dark:hover:bg-red-950/20">
                          <td className="py-2.5 pr-3 font-mono font-bold text-red-700 dark:text-red-300 tabular-nums align-top">
                            #{it.no}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-200 align-top">
                            {it.category}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 align-top">
                            {it.question}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 align-top">
                            {it.supportingNote || '-'}
                          </td>
                          <td className="py-2.5 pl-3 text-right align-top whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenCreateFinding(it)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                            >
                              <ArrowRightCircle className="w-3.5 h-3.5" />
                              <span>Catat Bagian 2</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Hasil per Kategori (A-L) Summary Table */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Ringkasan Hasil per Kategori (A–L)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Klik baris kategori untuk langsung mengedit penilaian item di kategori tersebut
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportCurrent('summary')}
                  className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Ringkasan Dashboard</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[740px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-3">Kode</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3">PIC Pengisi</th>
                      <th className="py-2.5 px-3 text-center">Nomor Item</th>
                      <th className="py-2.5 px-3 text-right">Baik</th>
                      <th className="py-2.5 px-3 text-right">Kurang Baik</th>
                      <th className="py-2.5 px-3 text-right">N/A</th>
                      <th className="py-2.5 px-3 text-right">Kosong</th>
                      <th className="py-2.5 pl-3 text-right">% Baik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summary.categories.map((cat) => (
                      <tr
                        key={cat.code}
                        onClick={() => jumpToCategory(cat.code)}
                        className="hover:bg-sky-50/60 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#0054A6] dark:text-sky-400">
                          {cat.code}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                          {cat.name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {cat.picLabel}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {cat.itemRange}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {cat.baik}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                            cat.kurangBaik > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {cat.kurangBaik}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {cat.na}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                          {cat.kosong}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {cat.baikPct.toFixed(1).replace('.', ',')}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CHECKLIST BAGIAN 1 (ITEM 1-58 INTERAKTIF) */}
        {activeTab === 'bagian1' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              {/* Category Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    categoryFilter === 'ALL'
                      ? 'bg-[#0054A6] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Semua ({summary.total})
                </button>
                {summary.categories.map((cat) => (
                  <button
                    key={cat.code}
                    type="button"
                    onClick={() => setCategoryFilter(cat.code)}
                    title={`${cat.code}. ${cat.name} (${cat.picLabel})`}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1 ${
                      categoryFilter === cat.code
                        ? 'bg-[#0054A6] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>
                      {cat.code} ({cat.total})
                    </span>
                    {cat.kurangBaik > 0 && (
                      <span className="w-2 h-2 rounded-full bg-red-500 inline-block" aria-label="Ada temuan kurang baik" />
                    )}
                  </button>
                ))}
              </div>

              {/* Search & Filters + Add Item */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor item, pertanyaan, atau catatan kegiatan pendukung..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <select
                  value={picFilter}
                  onChange={(e) => setPicFilter(e.target.value as 'ALL' | FsraPicOwner)}
                  aria-label="Filter PIC"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <option value="ALL">Semua PIC (FMSGA &amp; K3L)</option>
                  <option value="FMSGA">PIC: FMSGA</option>
                  <option value="K3L">PIC: K3L</option>
                </select>

                <select
                  value={ratingFilter}
                  onChange={(e) => setRatingFilter(e.target.value as 'ALL' | FsraRating)}
                  aria-label="Filter Penilaian"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <option value="ALL">Semua Penilaian</option>
                  <option value="baik">Baik</option>
                  <option value="kurang_baik">Kurang Baik</option>
                  <option value="na">N/A</option>
                  <option value="kosong">Tidak diisi</option>
                </select>

                <YearMonthFilter
                  idPrefix="fsra-items"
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

                <button
                  type="button"
                  onClick={() => handleOpenCreateItem()}
                  className="h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Item</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportCurrent('bagian1')}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                  <span>Cetak Bagian 1</span>
                </button>
              </div>
            </div>

            {groupedFilteredCategories.length === 0 ? (
              <div className="bg-white dark:bg-[#111C2E] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Tidak ada item FSRA yang sesuai dengan filter saat ini.
                </p>
              </div>
            ) : (
              groupedFilteredCategories.map(({ meta, items }) => {
                const catStat = summary.categories.find((c) => c.code === meta.code);
                return (
                  <div
                    key={meta.code}
                    className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-emerald-50/80 dark:bg-emerald-950/35 border-b border-emerald-200/80 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                          {meta.code}. {meta.sectionLabel}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          PIC: <strong>{meta.picLabel}</strong> · Item {catStat?.itemRange ?? meta.itemRangeHint}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-semibold">
                          Baik: {catStat?.baik ?? 0}
                        </span>
                        {(catStat?.kurangBaik ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold">
                            Kurang Baik: {catStat?.kurangBaik}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenCreateItem(meta.code)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-sans font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Item</span>
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs min-w-[920px]">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                            <th className="py-2.5 pl-4 pr-2 w-12">No</th>
                            <th className="py-2.5 px-3 w-[38%]">Pertanyaan Penilaian</th>
                            <th className="py-2.5 px-3 w-[230px]">Penilaian (Klik Cepat)</th>
                            <th className="py-2.5 px-3">Kegiatan / Dokumen Pemenuhan / Pendukung</th>
                            <th className="py-2.5 pr-4 pl-2 text-right w-24">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {items.map((item) => (
                            <tr
                              key={item.id}
                              className={
                                item.rating === 'kurang_baik'
                                  ? 'bg-red-50/35 dark:bg-red-950/15'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                              }
                            >
                              <td className="py-3 pl-4 pr-2 align-top font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                {item.no}
                                <span className="block text-[10px] font-sans font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                                  {item.pic}
                                </span>
                              </td>
                              <td className="py-3 px-3 align-top text-slate-800 dark:text-slate-100 leading-relaxed">
                                {item.question}
                              </td>
                              <td className="py-3 px-3 align-top">
                                <div className="grid grid-cols-2 gap-1">
                                  {(['baik', 'kurang_baik', 'na', 'kosong'] as FsraRating[]).map(
                                    (opt) => {
                                      const selected = item.rating === opt;
                                      return (
                                        <button
                                          key={opt}
                                          type="button"
                                          onClick={() => handleQuickRating(item.id, opt)}
                                          className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                                            selected
                                              ? ratingBadgeClass(opt)
                                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                          }`}
                                        >
                                          {getFsraRatingLabel(opt)}
                                        </button>
                                      );
                                    }
                                  )}
                                </div>
                                {item.rating === 'kurang_baik' && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenCreateFinding(item)}
                                    className="mt-1.5 w-full px-2 py-1 rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
                                  >
                                    <ArrowRightCircle className="w-3 h-3" />
                                    <span>Masukkan ke Bagian 2</span>
                                  </button>
                                )}
                              </td>
                              <td className="py-3 px-3 align-top">
                                <textarea
                                  rows={2}
                                  value={item.supportingNote}
                                  onChange={(e) => handleInlineNoteChange(item.id, e.target.value)}
                                  placeholder="Tulis kegiatan pemenuhan / bukti dokumen pendukung..."
                                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                                />
                              </td>
                              <td className="py-3 pr-4 pl-2 align-top text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditItem(item)}
                                      title="Edit pertanyaan item"
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0054A6] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmDeleteItemId(item.id);
                                        setDeleteItemName(item.question || item.id);
                                      }}
                                      title="Hapus item"
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: BAGIAN 2 — TEMUAN PENTING & RENCANA TINDAK LANJUT */}
        {activeTab === 'bagian2' && (
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Bagian 2 — Lembar Catatan Temuan Penting &amp; Rencana Tindak Lanjut
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Rincian temuan signifikan dari FSRA, kontrol yang sudah ada, kontrol tambahan yang diperlukan, PIC, reviewer, dan tenggat waktu.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportCurrent('bagian2')}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                  <span>Cetak Bagian 2</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCreateFinding()}
                  className="h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Temuan Penting</span>
                </button>
              </div>
            </div>

            {activeWorkbook.findings.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Belum ada catatan temuan penting pada tahun {activeWorkbook.year}.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenCreateFinding()}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#0054A6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Temuan Pertama</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[960px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-700 dark:text-slate-200">
                      <th className="py-2.5 px-3 w-12">No</th>
                      <th className="py-2.5 px-3 w-[20%]">Rincian atas Temuan Penting</th>
                      <th className="py-2.5 px-3 w-[20%]">Tindakan Kontrol yang Sudah Ada</th>
                      <th className="py-2.5 px-3 w-[20%]">Tindakan Kontrol Tambahan yang Diperlukan</th>
                      <th className="py-2.5 px-3">Dilakukan Oleh</th>
                      <th className="py-2.5 px-3">Direview Oleh</th>
                      <th className="py-2.5 px-3">Deadline</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeWorkbook.findings.map((finding, idx) => (
                      <tr key={finding.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top font-mono font-bold text-slate-800 dark:text-slate-100">
                          {idx + 1}.
                        </td>
                        <td className="py-3 px-3 align-top font-medium text-slate-900 dark:text-slate-100 whitespace-pre-line">
                          {finding.rincianTemuan}
                        </td>
                        <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {finding.kontrolSudahAda || '-'}
                        </td>
                        <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {finding.kontrolTambahan || '-'}
                        </td>
                        <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-200">
                          {finding.dilakukanOleh}
                        </td>
                        <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-200">
                          {finding.direviewOleh}
                        </td>
                        <td className="py-3 px-3 align-top font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {finding.deadline}
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleFindingStatus(finding.id)}
                            className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${
                              finding.status === 'Selesai'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            }`}
                            title="Klik untuk ubah status"
                          >
                            {finding.status}
                          </button>
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditFinding(finding)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0054A6] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="Edit temuan"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteFindingId(finding.id);
                                  setDeleteFindingName(finding.rincianTemuan || finding.id);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                title="Hapus temuan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PANDUAN, METADATA & PENGESAHAN */}
        {activeTab === 'panduan' && (
          <div className="space-y-5">
            {/* Editable Metadata & 4 Official Signatories */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Informasi Penilaian &amp; Pengesahan Resmi ({activeWorkbook.year})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Unit Rumah Sakit</span>
                  <input
                    type="text"
                    value={activeWorkbook.metadata.hospitalName}
                    onChange={(e) =>
                      updateActiveWorkbook((wb) => ({
                        ...wb,
                        metadata: { ...wb.metadata, hospitalName: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Penilaian Dilakukan Oleh</span>
                  <input
                    type="text"
                    value={activeWorkbook.metadata.assessorTeam}
                    onChange={(e) =>
                      updateActiveWorkbook((wb) => ({
                        ...wb,
                        metadata: { ...wb.metadata, assessorTeam: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Tempat &amp; Tanggal Pengesahan</span>
                  <input
                    type="text"
                    value={activeWorkbook.metadata.approvalPlaceDate}
                    onChange={(e) =>
                      updateActiveWorkbook((wb) => ({
                        ...wb,
                        metadata: { ...wb.metadata, approvalPlaceDate: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Tanggal Penilaian</span>
                  <input
                    type="date"
                    value={activeWorkbook.metadata.assessmentDate}
                    onChange={(e) =>
                      updateActiveWorkbook((wb) => ({
                        ...wb,
                        metadata: { ...wb.metadata, assessmentDate: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Tanggal Reviu Selanjutnya</span>
                  <input
                    type="date"
                    value={activeWorkbook.metadata.nextReviewDate}
                    onChange={(e) =>
                      updateActiveWorkbook((wb) => ({
                        ...wb,
                        metadata: { ...wb.metadata, nextReviewDate: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
                  Blok Tanda Tangan Pengesahan (4 Pejabat)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {activeWorkbook.metadata.signatories.map((sig, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2 text-xs"
                    >
                      <p className="font-semibold text-[#0054A6] dark:text-sky-400">{sig.roleLabel}</p>
                      <input
                        type="text"
                        value={sig.name}
                        onChange={(e) =>
                          updateActiveWorkbook((wb) => {
                            const nextSigs = [...wb.metadata.signatories] as typeof wb.metadata.signatories;
                            nextSigs[idx] = { ...nextSigs[idx], name: e.target.value };
                            return { ...wb, metadata: { ...wb.metadata, signatories: nextSigs } };
                          })
                        }
                        placeholder="Nama lengkap & gelar"
                        className="w-full h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold"
                      />
                      <input
                        type="text"
                        value={sig.title}
                        onChange={(e) =>
                          updateActiveWorkbook((wb) => {
                            const nextSigs = [...wb.metadata.signatories] as typeof wb.metadata.signatories;
                            nextSigs[idx] = { ...nextSigs[idx], title: e.target.value };
                            return { ...wb, metadata: { ...wb.metadata, signatories: nextSigs } };
                          })
                        }
                        placeholder="Jabatan"
                        className="w-full h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Scope & FMSGA vs K3L Responsibility */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Ruang Lingkup Penilaian FSRA (Minimal 1x Setahun)
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {FSRA_OFFICIAL_SCOPE.map((sc) => (
                    <li key={sc.code} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#0054A6] dark:text-sky-400">
                        {sc.code})
                      </span>
                      <span>{sc.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Pembagian Pengisian &amp; Penilaian (FMSGA vs K3L)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1">
                    <p className="font-bold text-[#0054A6] dark:text-sky-300">Diisi oleh FMSGA</p>
                    <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                      <li>A. Manajemen Keselamatan Kebakaran</li>
                      <li>B. Risiko Penggunaan Listrik</li>
                      <li>C. Risiko Lainnya</li>
                      <li>E. Dokumentasi (Item 14 - 17)</li>
                      <li>G. Jalur Evakuasi</li>
                      <li>H. Lainnya</li>
                      <li>J. Pencahayaan</li>
                      <li>K. Alarm Kebakaran</li>
                    </ul>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
                    <p className="font-bold text-[#00A651] dark:text-emerald-300">Diisi oleh K3L</p>
                    <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                      <li>D. Prosedur Kebakaran/Evakuasi</li>
                      <li>E. Dokumentasi (Item 18)</li>
                      <li>F. Pintu Darurat</li>
                      <li>I. Tanda dan Pemberitahuan</li>
                      <li>L. Peralatan Pemadam Kebakaran</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Catatan Panduan Bagian 1 */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Catatan Panduan Bagian 1 (Referensi Resmi)
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {FSRA_GUIDANCE_NOTES.map((note) => (
                  <div key={note.ref} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
                    <div className="md:col-span-2 font-mono font-bold text-[#0054A6] dark:text-sky-400">
                      {note.ref}
                    </div>
                    <div className="md:col-span-10 space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{note.title}</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                        {note.points.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        </>)}
        {/* MODAL: ADD / EDIT CHECKLIST ITEM */}
        {itemModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <form
              onSubmit={handleSaveItem}
              className="w-full max-w-xl my-auto max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {itemDraft.id ? 'Edit Item Penilaian FSRA' : 'Tambah Item Penilaian FSRA Baru'}
                </h4>
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Kategori (A–L)</span>
                    <select
                      value={itemDraft.category}
                      onChange={(e) => {
                        const cat = e.target.value as FsraCategoryCode;
                        setItemDraft((prev) => ({
                          ...prev,
                          category: cat,
                          pic: FSRA_CATEGORY_MAP[cat].defaultPic,
                        }));
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      {FSRA_CATEGORIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}. {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">PIC Pengisi</span>
                    <select
                      value={itemDraft.pic}
                      onChange={(e) =>
                        setItemDraft((prev) => ({ ...prev, pic: e.target.value as FsraPicOwner }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="FMSGA">FMSGA</option>
                      <option value="K3L">K3L</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Pertanyaan Penilaian</span>
                  <textarea
                    rows={3}
                    required
                    value={itemDraft.question}
                    onChange={(e) => setItemDraft((prev) => ({ ...prev, question: e.target.value }))}
                    placeholder="Masukkan uraian pertanyaan penilaian keselamatan kebakaran..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block">Status Penilaian</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['baik', 'kurang_baik', 'na', 'kosong'] as FsraRating[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setItemDraft((prev) => ({ ...prev, rating: r }))}
                        className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          itemDraft.rating === r
                            ? ratingBadgeClass(r)
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                        }`}
                      >
                        {getFsraRatingLabel(r)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Kegiatan / Dokumen Pemenuhan / Pendukung
                  </span>
                  <textarea
                    rows={2}
                    value={itemDraft.supportingNote}
                    onChange={(e) =>
                      setItemDraft((prev) => ({ ...prev, supportingNote: e.target.value }))
                    }
                    placeholder="Contoh: Sudah tercatat melalui Appsheet oleh Tim FMS..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                >
                  Simpan Item
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: ADD / EDIT BAGIAN 2 FINDING */}
        {findingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <form
              onSubmit={handleSaveFinding}
              className="w-full max-w-xl my-auto max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {findingDraft.id ? 'Edit Temuan Penting (Bagian 2)' : 'Tambah Temuan Penting (Bagian 2)'}
                </h4>
                <button
                  type="button"
                  onClick={() => setFindingModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Rincian atas Temuan Penting *
                  </span>
                  <textarea
                    rows={2}
                    required
                    value={findingDraft.rincianTemuan}
                    onChange={(e) =>
                      setFindingDraft((prev) => ({ ...prev, rincianTemuan: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Tindakan Kontrol yang Sudah Ada
                  </span>
                  <textarea
                    rows={2}
                    value={findingDraft.kontrolSudahAda}
                    onChange={(e) =>
                      setFindingDraft((prev) => ({ ...prev, kontrolSudahAda: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Tindakan Kontrol Tambahan yang Diperlukan
                  </span>
                  <textarea
                    rows={2}
                    value={findingDraft.kontrolTambahan}
                    onChange={(e) =>
                      setFindingDraft((prev) => ({ ...prev, kontrolTambahan: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Dilakukan Oleh</span>
                    <input
                      type="text"
                      value={findingDraft.dilakukanOleh}
                      onChange={(e) =>
                        setFindingDraft((prev) => ({ ...prev, dilakukanOleh: e.target.value }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Direview Oleh</span>
                    <input
                      type="text"
                      value={findingDraft.direviewOleh}
                      onChange={(e) =>
                        setFindingDraft((prev) => ({ ...prev, direviewOleh: e.target.value }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Deadline / Tenggat</span>
                    <input
                      type="text"
                      value={findingDraft.deadline}
                      onChange={(e) =>
                        setFindingDraft((prev) => ({ ...prev, deadline: e.target.value }))
                      }
                      placeholder="Contoh: Desember 2026"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Status Tindak Lanjut</span>
                    <select
                      value={findingDraft.status}
                      onChange={(e) =>
                        setFindingDraft((prev) => ({
                          ...prev,
                          status: e.target.value as FsraFindingStatus,
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Dalam Proses">Dalam Proses</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  </label>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFindingModalOpen(false)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                >
                  Simpan Temuan
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: NEW YEAR WORKBOOK */}
        {newYearModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <form
              onSubmit={handleCreateNewYear}
              className="w-full max-w-md my-auto max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Buat Lembar Kerja FSRA Tahun Baru
                </h4>
                <button
                  type="button"
                  onClick={() => setNewYearModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Tahun Penilaian</span>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    required
                    value={newYearInput}
                    onChange={(e) => setNewYearInput(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                  />
                </label>
                <div className="space-y-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block">Mode Inisialisasi</span>
                  <label className="flex items-start gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      checked={newYearMode === 'blank'}
                      onChange={() => setNewYearMode('blank')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Template Kosong (58 Item)</strong> — Struktur pertanyaan A–L tetap ada, seluruh status penilaian mulai dari Tidak diisi.
                    </span>
                  </label>
                  <label className="flex items-start gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      checked={newYearMode === 'copy'}
                      onChange={() => setNewYearMode('copy')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Salin dari Tahun {activeWorkbook.year}</strong> — Menyalin seluruh penilaian &amp; temuan untuk direviu ulang.
                    </span>
                  </label>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewYearModalOpen(false)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                >
                  Buat Tahun Baru
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: RESET 2026 CONFIRM */}
        {confirmResetOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-md bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 space-y-4">
              <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Pulihkan Data Resmi FSRA MHKN 2026?
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Seluruh perubahan pada tahun 2026 akan dikembalikan ke dokumen resmi FSRA MHKN 2026 (58 item penilaian A–L &amp; 2 temuan Bagian 2). Tahun lain tidak terpengaruh.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleReset2026}
                  className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Ya, Pulihkan 2026
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={deleteWorkbookOpen}
          itemName={`Buku kerja FSRA Tahun ${activeYear}`}
          itemDetail="Seluruh item penilaian dan temuan tahun ini ikut terhapus"
          onCancel={() => setDeleteWorkbookOpen(false)}
          onConfirm={handleDeleteWorkbook}
        />

        <ConfirmDeleteModal
          open={confirmDeleteItemId !== null}
          itemName={deleteItemName || 'Item penilaian FSRA'}
          itemDetail="Item akan hilang dari daftar penilaian FSRA"
          onCancel={() => setConfirmDeleteItemId(null)}
          onConfirm={() => {
            if (confirmDeleteItemId) handleDeleteItem(confirmDeleteItemId);
          }}
        />

        <ConfirmDeleteModal
          open={confirmDeleteFindingId !== null}
          itemName={deleteFindingName || 'Temuan FSRA'}
          itemDetail="Temuan akan hilang dari Bagian 2 FSRA"
          onCancel={() => setConfirmDeleteFindingId(null)}
          onConfirm={() => {
            if (confirmDeleteFindingId) handleDeleteFinding(confirmDeleteFindingId);
          }}
        />
      </div>
    );
  }
);
