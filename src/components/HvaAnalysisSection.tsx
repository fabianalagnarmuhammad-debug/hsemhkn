import {
  Component,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Edit3,
  FileDown,
  Gauge,
  GitBranch,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HvaScope } from '../data/emergencyDisasterConfig';
import {
  DEFAULT_JCI_MAPPING,
  HVA_FMS_META,
  HVA_FMS_ORDER,
  HVA_MITIGATION_SCALE_LABELS,
  HVA_PROBABILITY_RUBRIC,
  HVA_SEVERITY_RUBRIC,
  cloneJciMapping,
  computeHvaEventRiskPct,
  computeHvaOverallSummary,
  createHvaCustomFmsMeta,
  createOfficialHva2026Workbook,
  getHvaRiskTier,
  loadHvaCustomFms,
  loadHvaWorkbooks,
  sanitizeJciMapping,
  nextHvaFmsNumber,
  renameHvaCustomFmsMeta,
  saveHvaCustomFms,
  saveHvaWorkbooks,
  type HvaEventRow,
  type HvaFmsCategoryMeta,
  type HvaFmsId,
  type HvaScoreValue,
  type HvaYearWorkbook,
  type JciMappingData,
  type JciMappingItem,
} from '../data/hvaOfficial2026Data';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import {
  buildOfficialHvaWorkbookReport,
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
import { extractMonth } from '../utils/yearMonthFilter';
import { ExportAllButton } from './ExportAllButton';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner } from './DraftResumeBanner';
import {
  clearFormDraft,
  formatDraftTimeId,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';

// Gaya warna per tingkat skor untuk penyajian Instruksi & Rubrik Skor.
// Kemungkinan/Keparahan: skor makin besar makin buruk. Mitigasi: skor makin kecil makin baik.
const RUBRIC_SCORE_STYLES: Record<
  HvaScoreValue,
  { badge: string; card: string; label: string; bar: string }
> = {
  0: {
    badge: 'bg-slate-400 dark:bg-slate-500',
    card: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50',
    label: 'text-slate-600 dark:text-slate-300',
    bar: 'bg-slate-400 dark:bg-slate-500',
  },
  1: {
    badge: 'bg-sky-500',
    card: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40',
    label: 'text-sky-700 dark:text-sky-300',
    bar: 'bg-sky-500',
  },
  2: {
    badge: 'bg-amber-500',
    card: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
    label: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  3: {
    badge: 'bg-rose-500',
    card: 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
    label: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
};

const MITIGATION_SCORE_STYLES: Record<
  HvaScoreValue,
  { badge: string; card: string; label: string; bar: string }
> = {
  0: {
    badge: 'bg-emerald-500',
    card: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
    label: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  1: {
    badge: 'bg-teal-500',
    card: 'border-teal-200 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/40',
    label: 'text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-500',
  },
  2: {
    badge: 'bg-amber-500',
    card: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
    label: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  3: {
    badge: 'bg-rose-500',
    card: 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
    label: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
};

export interface HvaAnalysisHandle {
  openCreateModal: (defaultScope?: HvaScope) => void;
  openExportReport: () => void;
  /** Sheet Excel seluruh data HVA tahun aktif (untuk Export Semua Data). */
  getExportSheets: () => ExportSheetData[];
  getActiveYear: () => number;
}

interface HvaAnalysisSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    verificationNote: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onEventCountChange?: (count: number) => void;
}

type HvaSubTab = 'summary' | 'tables' | 'top3' | 'instructions' | 'jci';
type RiskTierFilter = 'ALL' | 'KRITIS' | 'TINGGI' | 'SEDANG' | 'RENDAH';

const SCORE_VALUES: HvaScoreValue[] = [0, 1, 2, 3];

function formatDecimal2(v: number): string {
  return v.toFixed(2);
}

function getScoreSelectTone(val: HvaScoreValue, isDark: boolean): string {
  if (val === 3) {
    return isDark
      ? 'border-red-700/70 bg-red-950/50 text-red-200 font-bold'
      : 'border-red-300 bg-red-50 text-red-700 font-bold';
  }
  if (val === 2) {
    return isDark
      ? 'border-amber-700/60 bg-amber-950/40 text-amber-200 font-semibold'
      : 'border-amber-300 bg-amber-50/80 text-amber-800 font-semibold';
  }
  if (val === 1) {
    return isDark
      ? 'border-sky-800/60 bg-sky-950/30 text-sky-200 font-medium'
      : 'border-sky-200 bg-sky-50/70 text-[#0054A6] font-medium';
  }
  return isDark
    ? 'border-slate-700 bg-slate-900 text-slate-400'
    : 'border-slate-200 bg-white text-slate-500';
}

interface DraftNewEvent {
  fmsId: HvaFmsId;
  event: string;
  probability: HvaScoreValue;
  humanImpact: HvaScoreValue;
  propertyImpact: HvaScoreValue;
  businessImpact: HvaScoreValue;
  preparedness: HvaScoreValue;
  internalResponse: HvaScoreValue;
  externalResponse: HvaScoreValue;
  notes: string;
}

function createEmptyEventDraft(fmsId: HvaFmsId): DraftNewEvent {
  return {
    fmsId,
    event: '',
    probability: 1,
    humanImpact: 2,
    propertyImpact: 1,
    businessImpact: 1,
    preparedness: 0,
    internalResponse: 0,
    externalResponse: 0,
    notes: '',
  };
}

export const HvaAnalysisSection = forwardRef<HvaAnalysisHandle, HvaAnalysisSectionProps>(
  function HvaAnalysisSection(
    { user, theme, onOpenPrintReport, onEventCountChange },
    ref
  ) {
    const isDark = theme === 'dark';

    const [workbooks, setWorkbooks] = useState<Record<number, HvaYearWorkbook>>(() =>
      loadHvaWorkbooks()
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
    const [activeSubTab, setActiveSubTab] = useState<HvaSubTab>('summary');
    const [selectedFmsId, setSelectedFmsId] = useState<HvaFmsId>('fms5');

    // FMS tambahan buatan pengguna (di luar FMS 5–12 bawaan)
    const [customFmsList, setCustomFmsList] = useState<HvaFmsCategoryMeta[]>(() =>
      loadHvaCustomFms()
    );
    const [fmsFormOpen, setFmsFormOpen] = useState(false);
    const [fmsFormEditId, setFmsFormEditId] = useState<string | null>(null);
    const [fmsFormNumber, setFmsFormNumber] = useState<string>('');
    const [fmsFormName, setFmsFormName] = useState<string>('');
    const [fmsFormError, setFmsFormError] = useState<string | null>(null);
    const [deleteFmsTarget, setDeleteFmsTarget] =
      useState<HvaFmsCategoryMeta | null>(null);

    const fmsOrder = useMemo<HvaFmsId[]>(
      () => [...HVA_FMS_ORDER, ...customFmsList.map((m) => m.id)],
      [customFmsList]
    );
    const fmsMeta = useMemo<Record<string, HvaFmsCategoryMeta>>(() => {
      const merged: Record<string, HvaFmsCategoryMeta> = { ...HVA_FMS_META };
      for (const m of customFmsList) merged[m.id] = m;
      return merged;
    }, [customFmsList]);
    const customFmsIds = useMemo(
      () => new Set(customFmsList.map((m) => m.id)),
      [customFmsList]
    );

    // Table search & filters
    const [searchQuery, setSearchQuery] = useState('');
    const [riskFilter, setRiskFilter] = useState<RiskTierFilter>('ALL');

    // Chart scale option (official 0.00-1.00 vs zoomed)
    const [useOfficialAxisScale, setUseOfficialAxisScale] = useState(true);

    // Inline editing of event title
    const [editingRowId, setEditingRowId] = useState<string | null>(null);
    const [editingRowName, setEditingRowName] = useState('');
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deleteRowName, setDeleteRowName] = useState('');
    const [deleteWorkbookOpen, setDeleteWorkbookOpen] = useState(false);

    // Reset 2026 inline confirm
    const [confirmReset2026, setConfirmReset2026] = useState(false);

    // Add New Year Modal
    const [addYearModalOpen, setAddYearModalOpen] = useState(false);
    const [newYearInput, setNewYearInput] = useState<string>('');
    const [newYearMode, setNewYearMode] = useState<'clone' | 'official'>('clone');
    const [newYearError, setNewYearError] = useState<string | null>(null);

    // Add Event Modal
    const [addEventModalOpen, setAddEventModalOpen] = useState(false);
    const [eventDraft, setEventDraft] = useState<DraftNewEvent>(() =>
      createEmptyEventDraft('fms5')
    );
    const [eventFormError, setEventFormError] = useState<string | null>(null);

    // Instructions rubric FMS filter
    const [rubricFilterFms, setRubricFilterFms] = useState<'ALL' | HvaFmsId>('ALL');
    const [openRubricFms, setOpenRubricFms] = useState<HvaFmsId | null>(null);

    // JCI mapping edit mode (Pemetaan Standar JCI 6th -> 7th)
    const [editingJci, setEditingJci] = useState(false);
    const [jciDraft, setJciDraft] = useState<JciMappingData | null>(null);
    const [jciInitialFingerprint, setJciInitialFingerprint] = useState('');
    const [pendingJciDraft, setPendingJciDraft] =
      useState<FormDraftEnvelope<JciMappingData> | null>(null);
    const [confirmDiscardJciDraft, setConfirmDiscardJciDraft] = useState(false);
    const [confirmResetJci, setConfirmResetJci] = useState(false);
    const jciDraftKey = `mhkn_hva_jci_mapping_draft_${activeYear}`;

    // Toast feedback banner
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // Persist workbooks automatically
    useEffect(() => {
      saveHvaWorkbooks(workbooks);
    }, [workbooks]);

    // Auto-clear toast
    useEffect(() => {
      if (!toastMessage) return;
      const timer = window.setTimeout(() => setToastMessage(null), 3200);
      return () => window.clearTimeout(timer);
    }, [toastMessage]);

    const currentWorkbook: HvaYearWorkbook = useMemo(() => {
      return workbooks[activeYear] ?? createOfficialHva2026Workbook(activeYear);
    }, [workbooks, activeYear]);

    const jciMapping: JciMappingData = sanitizeJciMapping(
      currentWorkbook.jciMapping
    );

    // Draf edit pemetaan JCI yang belum disimpan (per perangkat).
    useEffect(() => {
      setPendingJciDraft(
        editingJci ? null : readFormDraft<JciMappingData>(jciDraftKey)
      );
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [jciDraftKey, editingJci, activeSubTab]);

    const jciFingerprint = jciDraft ? JSON.stringify(jciDraft) : '';
    const jciAutosave = useFormDraftAutosave<JciMappingData>({
      key: jciDraftKey,
      enabled: editingJci && Boolean(jciDraft),
      buildDraft: () => jciDraft as JciMappingData,
      fingerprint: jciFingerprint,
      initialFingerprint: jciInitialFingerprint,
    });

    const summary = useMemo(
      () => computeHvaOverallSummary(currentWorkbook, fmsOrder),
      [currentWorkbook, fmsOrder]
    );
    const hasWorkbook = Boolean(workbooks[activeYear]);

    useEffect(() => {
      onEventCountChange?.(hasWorkbook ? summary.totalEvents : 0);
    }, [summary.totalEvents, hasWorkbook, onEventCountChange]);

    const buildHvaExportSheets = (): ExportSheetData[] => {
      const headers = [
        'Kode FMS', 'Kategori FMS', 'Peristiwa (Hazard)', 'Probabilitas',
        'Dampak Manusia', 'Dampak Properti', 'Dampak Bisnis', 'Kesiapsiagaan',
        'Respons Internal', 'Respons Eksternal', 'Risiko Relatif (%)', 'Tingkat Risiko', 'Catatan',
      ];
      const rowOf = (fmsId: HvaFmsId, r: HvaEventRow) => {
        const pct = computeHvaEventRiskPct(r);
        return [
          fmsMeta[fmsId].code, fmsMeta[fmsId].indonesianTitle, r.event,
          r.probability, r.humanImpact, r.propertyImpact, r.businessImpact,
          r.preparedness, r.internalResponse, r.externalResponse,
          Math.round(pct * 100) / 100, getHvaRiskTier(pct).label, r.notes ?? '',
        ];
      };
      if (!hasWorkbook) {
        return [
          { name: 'Data HVA', headers, rows: [], note: `Belum ada data instrumen HVA untuk Tahun ${activeYear}. Buat workbook tahun ini melalui tombol Tahun Baru untuk mulai mengisi.` },
          buildRecapSheet('Rekapitulasi HVA', [['Total peristiwa', 0]], []),
        ];
      }
      const allRows = fmsOrder.flatMap((fmsId) =>
        (currentWorkbook.categories[fmsId] ?? []).map((r) => ({ fmsId, r }))
      );
      const priority = [...allRows].sort(
        (a, b) => computeHvaEventRiskPct(b.r) - computeHvaEventRiskPct(a.r)
      );
      const mappingForExport = sanitizeJciMapping(currentWorkbook.jciMapping);
      const leftById = new Map(mappingForExport.leftItems.map((i) => [i.id, i]));
      const rightById = new Map(mappingForExport.rightItems.map((i) => [i.id, i]));
      const mappedLeftIds = new Set(mappingForExport.arrows.map((a) => a.fromId));
      const jciRows: Array<Array<string | number>> = mappingForExport.arrows
        .filter((a) => leftById.has(a.fromId) && rightById.has(a.toId))
        .map((a) => {
          const left = leftById.get(a.fromId) as JciMappingItem;
          const right = rightById.get(a.toId) as JciMappingItem;
          return [
            left.code,
            left.label,
            right.code,
            right.label,
            right.fmsId
              ? `Program HVA (${HVA_FMS_META[right.fmsId]?.code ?? right.code})`
              : right.isNew
                ? 'Program baru JCI 7th'
                : '',
          ];
        });
      for (const item of mappingForExport.leftItems) {
        if (!mappedLeftIds.has(item.id)) {
          jciRows.push([item.code, item.label, '', '', 'Belum terpetakan']);
        }
      }
      return [
        { name: 'Data HVA', headers, rows: allRows.map(({ fmsId, r }) => rowOf(fmsId, r)), note: `Instrumen HVA Tahun ${activeYear} (JCI FMS 5-12${customFmsList.length > 0 ? ' + FMS tambahan' : ''}).` },
        {
          name: 'Pemetaan JCI',
          headers: [
            `${mappingForExport.leftTitle} (Kode)`,
            `${mappingForExport.leftTitle} (Program)`,
            `${mappingForExport.rightTitle} (Kode)`,
            `${mappingForExport.rightTitle} (Program)`,
            'Keterangan',
          ],
          rows: jciRows,
          note: `Pemetaan standar JCI 6th Edition / SNARS 1.1 ke JCI 7th Edition (FMS 1-13) Tahun ${activeYear}.`,
        },
        ...fmsOrder.map((fmsId) => ({
          name: `${fmsMeta[fmsId].code} ${fmsMeta[fmsId].shortName}`,
          headers,
          rows: (currentWorkbook.categories[fmsId] ?? []).map((r) => rowOf(fmsId, r)),
        })),
        { name: 'Prioritas Risiko HVA', headers: ['Peringkat', ...headers], rows: priority.map(({ fmsId, r }, i) => [i + 1, ...rowOf(fmsId, r)]) },
        buildRecapSheet(
          'Rekapitulasi HVA',
          [
            ['Total peristiwa', summary.totalEvents],
            ['Total risiko relatif', `${summary.totalRelativeRiskPct}%`],
            ['Kategori risiko tertinggi', fmsMeta[summary.highestCategory.fmsId]?.code ?? '-'],
            ['Peristiwa risiko tertinggi', summary.highestEvent ? `${summary.highestEvent.event} (${summary.highestEvent.riskPct}%)` : '-'],
          ],
          [
            { label: 'Risiko Relatif per FMS (%)', entries: fmsOrder.map((id) => [`${fmsMeta[id].code} - ${fmsMeta[id].indonesianTitle}`, summary.byCategory[id].relativeRiskPct] as [string, number]) },
            { label: 'Jumlah Peristiwa per FMS', entries: fmsOrder.map((id) => [`${fmsMeta[id].code} - ${fmsMeta[id].indonesianTitle}`, summary.byCategory[id].eventCount] as [string, number]) },
          ]
        ),
      ];
    };

    const handleExportAllData = async (format: ExportFormat) => {
      await downloadExportWorkbook({
      flows: subflowFlow('k3_kedaruratan_bencana', 'emg_hva'),
        title: `Export Semua Data - Hazard Vulnerability Assessment (HVA) ${activeYear}`,
        slug: 'hva',
        yearLabel: String(activeYear),
        preparedBy: user.name,
        sheets: buildHvaExportSheets(),
      }, format);
    };

    const activeFmsMeta = fmsMeta[selectedFmsId];
    const activeFmsRows = currentWorkbook.categories[selectedFmsId] ?? [];
    const activeFmsStats = summary.byCategory[selectedFmsId];

    const filteredFmsRows = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return activeFmsRows.filter((r) => {
        if (q && !r.event.toLowerCase().includes(q)) return false;
        if (riskFilter !== 'ALL') {
          const pct = computeHvaEventRiskPct(r);
          if (riskFilter === 'KRITIS' && pct < 60) return false;
          if (riskFilter === 'TINGGI' && (pct < 30 || pct >= 60)) return false;
          if (riskFilter === 'SEDANG' && (pct < 15 || pct >= 30)) return false;
          if (riskFilter === 'RENDAH' && pct >= 15) return false;
        }
        return true;
      });
    }, [activeFmsRows, searchQuery, riskFilter]);

    // Saringan Tahun+Bulan daftar peristiwa HVA: dirangkai sesudah pencarian/
    // tingkat risiko dan hanya menyaring tampilan daftar (ringkasan, diagram,
    // dan ekspor tetap memakai buku kerja tahun aktif utuh). HVA dianalisis
    // per tahun dan buku kerjanya tidak punya field tanggal analisis, jadi
    // tahun memakai tahun analisis buku kerja dan bulan memakai bulan
    // updatedAt buku kerja (terakhir diperbarui).
    const ym = useYearMonthFilter(
      filteredFmsRows,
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

    // Chart 1 data (8 FMS Relative Risk)
    const fmsChartData = useMemo(
      () =>
        fmsOrder.map((id) => {
          const meta = fmsMeta[id];
          const st = summary.byCategory[id];
          return {
            fmsId: id,
            code: meta.code,
            label: `${meta.code}`,
            shortName: meta.shortName,
            indonesianTitle: meta.indonesianTitle,
            relativeRisk: Number(st.relativeRisk.toFixed(2)),
            relativeRiskPct: st.relativeRiskPct,
            probability: Number(st.avgProbability.toFixed(2)),
            severity: Number(st.avgSeverity.toFixed(2)),
            eventCount: st.eventCount,
            topEvent: st.top3[0]?.event ?? '-',
            topEventPct: st.top3[0]?.riskPct ?? 0,
            color: meta.chartColor,
          };
        }),
      [summary]
    );

    // Chart 2 data (Overall Probability vs Severity)
    const probSevChartData = useMemo(
      () => [
        {
          key: 'probability',
          name: 'Probability',
          value: Number(summary.totalProbability.toFixed(2)),
          pct: Math.round(summary.totalProbability * 100),
          color: '#EAB308',
          description: `Rata-rata kemungkinan kejadian dari ${fmsOrder.length} program FMS`,
        },
        {
          key: 'severity',
          name: 'Severity',
          value: Number(summary.totalSeverity.toFixed(2)),
          pct: Math.round(summary.totalSeverity * 100),
          color: '#991B1B',
          description: `Rata-rata keparahan dampak & kerentanan mitigasi ${fmsOrder.length} program FMS`,
        },
      ],
      [summary]
    );

    // Top 3 tab: peak event per FMS chart data
    const peakRiskPerFmsData = useMemo(
      () =>
        fmsOrder.map((id) => {
          const meta = fmsMeta[id];
          const top1 = summary.byCategory[id].top3[0];
          return {
            fmsId: id,
            code: meta.code,
            event: top1?.event ?? '-',
            shortEvent:
              top1 && top1.event.length > 34
                ? `${top1.event.slice(0, 32)}…`
                : top1?.event ?? '-',
            riskPct: top1?.riskPct ?? 0,
            riskDecimal: top1 ? Number(top1.riskDecimal.toFixed(2)) : 0,
            color: meta.chartColor,
          };
        }),
      [summary]
    );

    // Mutation helpers
    const updateActiveWorkbook = (
      updater: (prev: HvaYearWorkbook) => HvaYearWorkbook
    ) => {
      setWorkbooks((prev) => {
        const base = prev[activeYear] ?? createOfficialHva2026Workbook(activeYear);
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

    // Mode edit pemetaan JCI: mulai, simpan, batal, kembalikan ke bawaan.
    const handleStartEditJci = (resumeData?: JciMappingData) => {
      const initial = sanitizeJciMapping(resumeData ?? jciMapping);
      setJciDraft(cloneJciMapping(initial));
      setJciInitialFingerprint(JSON.stringify(jciMapping));
      setPendingJciDraft(null);
      setEditingJci(true);
    };

    const handleSaveJci = () => {
      if (!jciDraft) return;
      const cleaned = sanitizeJciMapping(jciDraft);
      updateActiveWorkbook((wb) => ({ ...wb, jciMapping: cleaned }));
      clearFormDraft(jciDraftKey);
      setEditingJci(false);
      setJciDraft(null);
      setToastMessage('Pemetaan JCI berhasil disimpan.');
    };

    const handleCancelEditJci = () => {
      setEditingJci(false);
      setJciDraft(null);
    };

    const handleResetJciToDefault = () => {
      setJciDraft(cloneJciMapping(DEFAULT_JCI_MAPPING));
      setConfirmResetJci(false);
    };

    const handleScoreChange = (
      fmsId: HvaFmsId,
      rowId: string,
      field:
        | 'probability'
        | 'humanImpact'
        | 'propertyImpact'
        | 'businessImpact'
        | 'preparedness'
        | 'internalResponse'
        | 'externalResponse',
      value: HvaScoreValue
    ) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        categories: {
          ...wb.categories,
          [fmsId]: (wb.categories[fmsId] ?? []).map((r) =>
            r.id === rowId ? { ...r, [field]: value } : r
          ),
        },
      }));
    };

    const handleStartEditName = (r: HvaEventRow) => {
      setEditingRowId(r.id);
      setEditingRowName(r.event);
      setConfirmDeleteId(null);
    };

    const handleSaveEditName = (fmsId: HvaFmsId, rowId: string) => {
      const trimmed = editingRowName.trim();
      if (!trimmed) return;
      updateActiveWorkbook((wb) => ({
        ...wb,
        categories: {
          ...wb.categories,
          [fmsId]: (wb.categories[fmsId] ?? []).map((r) =>
            r.id === rowId ? { ...r, event: trimmed } : r
          ),
        },
      }));
      setEditingRowId(null);
      setEditingRowName('');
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
      setToastMessage(`Buku kerja HVA Tahun ${activeYear} dihapus.`);
    };

    const openAddFmsForm = () => {
      setFmsFormEditId(null);
      setFmsFormNumber(String(nextHvaFmsNumber(fmsOrder, fmsMeta)));
      setFmsFormName('');
      setFmsFormError(null);
      setFmsFormOpen(true);
    };

    const openEditFmsForm = (meta: HvaFmsCategoryMeta) => {
      const num = meta.code.match(/\d+/)?.[0] ?? '';
      setFmsFormEditId(meta.id);
      setFmsFormNumber(num);
      setFmsFormName(meta.shortName);
      setFmsFormError(null);
      setFmsFormOpen(true);
    };

    const handleSaveFmsForm = (e: FormEvent) => {
      e.preventDefault();
      const num = Number(fmsFormNumber);
      const name = fmsFormName.trim();
      if (!Number.isInteger(num) || num < 1) {
        setFmsFormError('Nomor FMS harus berupa angka bulat positif.');
        return;
      }
      if (!name) {
        setFmsFormError('Nama FMS wajib diisi.');
        return;
      }
      const duplicate = fmsOrder.some(
        (id) => id !== fmsFormEditId && fmsMeta[id]?.code === `FMS ${num}`
      );
      if (duplicate) {
        setFmsFormError(`FMS ${num} sudah ada. Gunakan nomor lain.`);
        return;
      }
      if (fmsFormEditId) {
        const next = customFmsList.map((m) =>
          m.id === fmsFormEditId ? renameHvaCustomFmsMeta(m, num, name) : m
        );
        setCustomFmsList(next);
        saveHvaCustomFms(next);
        setFmsFormOpen(false);
        return;
      }
      const meta = createHvaCustomFmsMeta(num, name, customFmsList.length);
      const next = [...customFmsList, meta];
      setCustomFmsList(next);
      saveHvaCustomFms(next);
      setWorkbooks((prev) => {
        const wb = prev[activeYear];
        if (!wb || wb.categories[meta.id]) return prev;
        return {
          ...prev,
          [activeYear]: {
            ...wb,
            categories: { ...wb.categories, [meta.id]: [] },
            updatedAt: new Date().toISOString(),
          },
        };
      });
      setSelectedFmsId(meta.id);
      setEditingRowId(null);
      setConfirmDeleteId(null);
      setFmsFormOpen(false);
    };

    const handleDeleteCustomFms = () => {
      if (!deleteFmsTarget) return;
      const targetId = deleteFmsTarget.id;
      const next = customFmsList.filter((m) => m.id !== targetId);
      setCustomFmsList(next);
      saveHvaCustomFms(next);
      setWorkbooks((prev) => {
        const updated: Record<number, HvaYearWorkbook> = {};
        for (const [yr, wb] of Object.entries(prev)) {
          if (wb.categories[targetId]) {
            const categories = { ...wb.categories };
            delete categories[targetId];
            updated[Number(yr)] = {
              ...wb,
              categories,
              updatedAt: new Date().toISOString(),
            };
          } else {
            updated[Number(yr)] = wb;
          }
        }
        return updated;
      });
      if (selectedFmsId === targetId) {
        setSelectedFmsId('fms5');
        setEditingRowId(null);
        setConfirmDeleteId(null);
      }
      setDeleteFmsTarget(null);
    };

    const handleDeleteRow = (fmsId: HvaFmsId, rowId: string) => {
      updateActiveWorkbook((wb) => ({
        ...wb,
        categories: {
          ...wb.categories,
          [fmsId]: (wb.categories[fmsId] ?? []).filter((r) => r.id !== rowId),
        },
      }));
      setConfirmDeleteId(null);
      setToastMessage('Peristiwa berhasil dihapus dari tabel HVA.');
    };

    const openAddEventModalFor = (targetFms: HvaFmsId) => {
      setEventDraft(createEmptyEventDraft(targetFms));
      setEventFormError(null);
      setAddEventModalOpen(true);
    };

    const handleSaveNewEvent = (e: FormEvent) => {
      e.preventDefault();
      const trimmed = eventDraft.event.trim();
      if (!trimmed) {
        setEventFormError('Nama peristiwa bahaya wajib diisi.');
        return;
      }
      const newRow: HvaEventRow = {
        id: `${eventDraft.fmsId}-${Date.now()}`,
        event: trimmed,
        probability: eventDraft.probability,
        humanImpact: eventDraft.humanImpact,
        propertyImpact: eventDraft.propertyImpact,
        businessImpact: eventDraft.businessImpact,
        preparedness: eventDraft.preparedness,
        internalResponse: eventDraft.internalResponse,
        externalResponse: eventDraft.externalResponse,
        notes: eventDraft.notes.trim() || undefined,
      };
      updateActiveWorkbook((wb) => ({
        ...wb,
        categories: {
          ...wb.categories,
          [eventDraft.fmsId]: [...(wb.categories[eventDraft.fmsId] ?? []), newRow],
        },
      }));
      setSelectedFmsId(eventDraft.fmsId);
      setActiveSubTab('tables');
      setAddEventModalOpen(false);
      setToastMessage(
        `Peristiwa ditambahkan ke ${fmsMeta[eventDraft.fmsId].indonesianTitle}.`
      );
    };

    const handleOpenAddYearModal = () => {
      const nextYear = (workbookYears[0] ?? 2026) + 1;
      setNewYearInput(String(nextYear));
      setNewYearMode('clone');
      setNewYearError(null);
      setAddYearModalOpen(true);
    };

    const handleCreateYearWorkbook = (e: FormEvent) => {
      e.preventDefault();
      const yr = Number(newYearInput);
      if (!Number.isInteger(yr) || yr < 2020 || yr > 2050) {
        setNewYearError('Masukkan tahun valid antara 2020 hingga 2050.');
        return;
      }
      if (workbooks[yr]) {
        setNewYearError(`Dokumen HVA tahun ${yr} sudah tersedia.`);
        return;
      }
      const sourceWb =
        newYearMode === 'clone'
          ? currentWorkbook
          : createOfficialHva2026Workbook(yr);
      const clonedCategories = {} as Record<HvaFmsId, HvaEventRow[]>;
      for (const id of fmsOrder) {
        clonedCategories[id] = (sourceWb.categories[id] ?? []).map((item) => ({
          ...item,
        }));
      }
      const created: HvaYearWorkbook = {
        year: yr,
        updatedAt: new Date().toISOString().slice(0, 10),
        categories: clonedCategories,
        signatories: sourceWb.signatories.map((s) => ({ ...s })),
        jciMapping: cloneJciMapping(
          sourceWb.jciMapping ?? DEFAULT_JCI_MAPPING
        ),
      };
      setWorkbooks((prev) => ({ ...prev, [yr]: created }));
      setActiveYear(yr);
      setAddYearModalOpen(false);
      setToastMessage(`Workbook HVA Tahun ${yr} berhasil dibuat.`);
    };

    const handleResetOfficial2026 = () => {
      setWorkbooks((prev) => ({
        ...prev,
        2026: createOfficialHva2026Workbook(2026),
      }));
      setConfirmReset2026(false);
      setToastMessage('Data HVA 2026 dipulihkan ke dokumen resmi MHKN.');
    };

    const handleJumpToFms = (fmsId: HvaFmsId) => {
      setSelectedFmsId(fmsId);
      setSearchQuery('');
      setRiskFilter('ALL');
      setActiveSubTab('tables');
    };

    const handleExportReport = (scopeOverride?: 'all' | HvaFmsId) => {
      const targetScope =
        scopeOverride ?? (activeSubTab === 'tables' ? selectedFmsId : 'all');
      const report = buildOfficialHvaWorkbookReport(
        currentWorkbook,
        targetScope,
        user.name,
        customFmsList
      );
      onOpenPrintReport(report);
    };

    // Imperative handle for EmergencyDisasterWorkspace top action buttons
    useImperativeHandle(
      ref,
      () => ({
        openCreateModal: (defaultScope?: HvaScope) => {
          const defaultFms: HvaFmsId =
            defaultScope === 'Eksternal' ? 'fms11' : selectedFmsId;
          openAddEventModalFor(defaultFms);
        },
        openExportReport: () => handleExportReport(),
        getExportSheets: () => buildHvaExportSheets(),
        getActiveYear: () => activeYear,
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [currentWorkbook, activeSubTab, selectedFmsId, user.name, fmsOrder, fmsMeta, customFmsList]
    );

    // Live risk preview inside Add Event modal
    const draftPreviewPct = useMemo(() => {
      const fakeRow: HvaEventRow = {
        id: 'draft',
        event: eventDraft.event,
        probability: eventDraft.probability,
        humanImpact: eventDraft.humanImpact,
        propertyImpact: eventDraft.propertyImpact,
        businessImpact: eventDraft.businessImpact,
        preparedness: eventDraft.preparedness,
        internalResponse: eventDraft.internalResponse,
        externalResponse: eventDraft.externalResponse,
      };
      return computeHvaEventRiskPct(fakeRow);
    }, [eventDraft]);

    const draftPreviewTier = getHvaRiskTier(draftPreviewPct);

    const chartAxisStroke = isDark ? '#94A3B8' : '#475569';
    const chartGridStroke = isDark ? '#1E293B' : '#E2E8F0';

    return (
      <div className="space-y-5">
        {/* Top HVA Workbook Control Header */}
        <div
          className={`rounded-xl border p-4 sm:p-5 ${
            isDark
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="page-header">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  className={`text-lg font-bold tracking-tight sm:text-xl page-header-title ${
                    isDark ? 'text-slate-100' : 'text-slate-900'
                  }`}
                >
                  Hazard Vulnerability Assessment (HVA) {activeYear}
                </h2>
                <span
                  className={`text-xs font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  · JCI 7th Edition (FMS 5 – FMS 12)
                </span>
              </div>
              <p
                className={`mt-1 text-xs sm:text-sm ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                Tabel penilaian interaktif, diagram batang otomatis, peringkat 3 risiko
                tertinggi per FMS, panduan skoring, dan pemetaan standar JCI Mayapada
                Hospital Kuningan.
              </p>
            </div>

            {/* Right Controls */}
            <div className="page-header-actions">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="hva-year-select"
                  className={`text-xs font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  Tahun:
                </label>
                <select
                  id="hva-year-select"
                  value={activeYear}
                  onChange={(e) => {
                    setActiveYear(Number(e.target.value));
                    setConfirmReset2026(false);
                  }}
                  className={`h-9 rounded-lg border px-2.5 text-xs font-semibold font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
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
                    title="Kembalikan nilai HVA 2026 sesuai dokumen resmi"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset 2026
                  </button>
                ) : (
                  <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-2.5 text-xs dark:border-amber-700 dark:bg-amber-950/50">
                    <span className="font-medium text-amber-900 dark:text-amber-200">
                      Reset ke resmi?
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
                onClick={() => openAddEventModalFor(selectedFmsId)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#00448A]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Peristiwa
              </button>

              <ExportAllButton onExport={handleExportAllData} />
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

          {hasWorkbook && (<>
          {/* 4 Executive KPI Metrics — gaya kartu berwarna alur Laporan Komite K3 */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0 rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]" />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
                    Hazard Specific Relative Risk
                  </p>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm flex items-center justify-center shrink-0">
                    <Gauge className="w-4.5 h-4.5" />
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#0054A6] dark:text-sky-300">
                    {summary.totalRelativeRiskPct}%
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    ({formatDecimal2(summary.totalRelativeRisk)})
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-sky-100 dark:bg-sky-900/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]"
                    style={{ width: `${Math.min(100, Math.max(0, summary.totalRelativeRiskPct))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                  Total {fmsOrder.length} program FMS · {summary.totalEvents} peristiwa aktif
                </p>
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-amber-200/90 dark:border-amber-800/65 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]">
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400" />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Rata-Rata Probability
                  </p>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4.5 h-4.5" />
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {formatDecimal2(summary.totalProbability)}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    ({Math.round(summary.totalProbability * 100)}%)
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-amber-100 dark:bg-amber-900/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400"
                    style={{ width: `${Math.min(100, Math.max(0, Math.round(summary.totalProbability * 100)))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                  Skala probabilitas 0.00 – 1.00 (FMS 5 – 12)
                </p>
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-red-200/90 dark:border-red-800/65 bg-gradient-to-b from-red-50/95 via-white to-orange-50/35 dark:from-red-950/45 dark:via-[#241418] dark:to-[#111C2E]">
              <div className="h-1.5 w-full bg-gradient-to-r from-red-600 via-orange-500 to-red-400" />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                    Rata-Rata Severity
                  </p>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 text-white shadow-sm flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4.5 h-4.5" />
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-red-700 dark:text-red-400">
                    {formatDecimal2(summary.totalSeverity)}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    ({Math.round(summary.totalSeverity * 100)}%)
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-red-100 dark:bg-red-900/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-red-600 via-orange-500 to-red-400"
                    style={{ width: `${Math.min(100, Math.max(0, Math.round(summary.totalSeverity * 100)))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                  Gabungan dampak & kerentanan kesiapsiagaan
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleJumpToFms(summary.highestCategory.fmsId)}
              className="min-w-0 rounded-2xl border overflow-hidden flex flex-col text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 border-red-300/90 dark:border-red-700/70 bg-gradient-to-b from-red-100/80 via-white to-rose-50/40 dark:from-red-900/50 dark:via-[#2A1218] dark:to-[#111C2E]"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-red-700 via-red-500 to-rose-400" />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                    Prioritas Tertinggi
                  </p>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-700 to-rose-500 text-white shadow-sm flex items-center justify-center shrink-0">
                    <Trophy className="w-4.5 h-4.5" />
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
                    {fmsMeta[summary.highestCategory.fmsId].code}
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {summary.highestCategory.relativeRiskPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-red-100 dark:bg-red-900/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-red-700 via-red-500 to-rose-400"
                    style={{ width: `${Math.min(100, Math.max(0, summary.highestCategory.relativeRiskPct))}%` }}
                  />
                </div>
                <p
                  className="mt-2 truncate text-xs text-slate-700 dark:text-slate-300"
                  title={summary.highestEvent?.event}
                >
                  Top 1: {summary.highestEvent?.event ?? '-'} (
                  <span className="font-mono tabular-nums font-semibold">
                    {summary.highestEvent?.riskPct ?? 0}%
                  </span>
                  )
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
            aria-label="Navigasi Modul HVA"
          >
            {(
              [
                {
                  id: 'summary',
                  label: 'Ringkasan & Diagram Batang',
                  icon: BarChart3,
                },
                {
                  id: 'tables',
                  label: 'Tabel Penilaian FMS 5–12',
                  icon: Table2,
                },
                {
                  id: 'top3',
                  label: '3 Risiko Tertinggi per FMS',
                  icon: Trophy,
                },
                {
                  id: 'instructions',
                  label: 'Instruksi & Rubrik Skor',
                  icon: BookOpen,
                },
                {
                  id: 'jci',
                  label: 'Pemetaan JCI',
                  icon: GitBranch,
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

        {!hasWorkbook && (
          <div className={`rounded-xl border border-dashed p-8 text-center ${isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'}`}>
            <p className={`text-sm font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              Belum ada data instrumen HVA untuk Tahun {activeYear}
            </p>
            <p className={`mx-auto mt-1 max-w-xl text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Penilaian HVA tahun ini belum dibuat. Data tahun lain tidak ditampilkan
              sebagai data {activeYear}. Buat workbook tahun ini untuk mulai mengisi
              penilaian FMS 5-12.
            </p>
            <button
              type="button"
              onClick={handleOpenAddYearModal}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#00448A]"
            >
              <CopyPlus className="h-3.5 w-3.5" />
              Buat Workbook Tahun {activeYear}
            </button>
          </div>
        )}

        {hasWorkbook && (<>
        {/* ===================================================================== */}
        {/* SUB-TAB 1: SUMMARY MATRIX & INTEGRATED BAR CHARTS (PAGE 11)           */}
        {/* ===================================================================== */}
        {activeSubTab === 'summary' && (
          <div className="space-y-5">
            {/* Two Integrated Bar Charts side by side */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Chart 1: Hazard Specific Relative Risk across 8 FMS */}
              <div
                className={`rounded-xl border p-4 sm:p-5 lg:col-span-8 ${
                  isDark
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3
                      className={`text-sm font-bold sm:text-base ${
                        isDark ? 'text-slate-100' : 'text-slate-900'
                      }`}
                    >
                      Hazard Specific Relative Risk to Mayapada Hospital Kuningan
                    </h3>
                    <p
                      className={`mt-0.5 text-xs ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Terintegrasi langsung dengan tabel FMS 5–12. Klik batang untuk
                      membuka & mengedit tabel kategori terkait.
                    </p>
                  </div>
                  <div
                    className={`inline-flex shrink-0 rounded-lg border p-0.5 text-[11px] font-semibold ${
                      isDark
                        ? 'border-slate-700 bg-slate-800'
                        : 'border-slate-200 bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setUseOfficialAxisScale(true)}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        useOfficialAxisScale
                          ? 'bg-[#0054A6] text-white'
                          : isDark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Skala 0–1.00
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseOfficialAxisScale(false)}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        !useOfficialAxisScale
                          ? 'bg-[#0054A6] text-white'
                          : isDark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Auto-Zoom
                    </button>
                  </div>
                </div>

                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={fmsChartData}
                      margin={{ top: 24, right: 12, left: 0, bottom: 16 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={chartGridStroke}
                      />
                      <XAxis
                        dataKey="code"
                        tick={{ fill: chartAxisStroke, fontSize: 11, fontWeight: 600 }}
                        axisLine={{ stroke: chartGridStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={useOfficialAxisScale ? [0, 1] : [0, 'auto']}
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
                          const d = payload[0].payload as (typeof fmsChartData)[number];
                          return (
                            <div
                              className={`rounded-lg border p-3 text-xs shadow-lg ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                                  : 'border-slate-200 bg-white/95 text-slate-900'
                              }`}
                            >
                              <div className="font-bold">{d.indonesianTitle}</div>
                              <div
                                className={`text-[11px] ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {d.shortName} · {d.eventCount} peristiwa
                              </div>
                              <div className="mt-2 grid grid-cols-3 gap-2 font-mono tabular-nums">
                                <div>
                                  <div className="text-[10px] text-slate-400">Prob</div>
                                  <div className="font-bold">
                                    {formatDecimal2(d.probability)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] text-slate-400">Sev</div>
                                  <div className="font-bold">
                                    {formatDecimal2(d.severity)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] text-slate-400">Risiko</div>
                                  <div className="font-bold text-[#0054A6] dark:text-sky-400">
                                    {d.relativeRiskPct}% ({formatDecimal2(d.relativeRisk)})
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] dark:border-slate-700">
                                <span className="font-semibold">Top 1:</span> {d.topEvent}{' '}
                                <span className="font-mono font-bold">
                                  ({d.topEventPct}%)
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="relativeRisk"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={48}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const payload = (
                            barData as { payload?: { fmsId?: HvaFmsId } }
                          )?.payload;
                          if (payload?.fmsId) {
                            handleJumpToFms(payload.fmsId);
                          }
                        }}
                      >
                        {fmsChartData.map((entry) => (
                          <Cell key={entry.fmsId} fill={entry.color} />
                        ))}
                        <LabelList
                          dataKey="relativeRisk"
                          position="top"
                          formatter={(val: unknown) =>
                            typeof val === 'number' ? val.toFixed(2) : String(val ?? '')
                          }
                          style={{
                            fill: isDark ? '#E2E8F0' : '#0F172A',
                            fontSize: 11,
                            fontWeight: 700,
                            fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Compact Legend */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  {fmsChartData.map((item) => (
                    <button
                      key={item.fmsId}
                      type="button"
                      onClick={() => handleJumpToFms(item.fmsId)}
                      className={`inline-flex items-center gap-1.5 transition-colors hover:underline ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-semibold">{item.code}</span>
                      <span
                        className={isDark ? 'text-slate-400' : 'text-slate-500'}
                      >
                        {item.shortName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Chart 2: Probability & Severity of Hazards to Medical Center */}
              <div
                className={`rounded-xl border p-4 sm:p-5 lg:col-span-4 ${
                  isDark
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="mb-4">
                  <h3
                    className={`text-sm font-bold sm:text-base ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    Probability and Severity of Hazards to Medical Center
                  </h3>
                  <p
                    className={`mt-0.5 text-xs ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    Perbandingan rata-rata probabilitas dan keparahan seluruh FMS.
                  </p>
                </div>

                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={probSevChartData}
                      margin={{ top: 24, right: 16, left: 0, bottom: 16 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={chartGridStroke}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: chartAxisStroke, fontSize: 12, fontWeight: 600 }}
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
                            .payload as (typeof probSevChartData)[number];
                          return (
                            <div
                              className={`rounded-lg border p-3 text-xs shadow-lg ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                                  : 'border-slate-200 bg-white/95 text-slate-900'
                              }`}
                            >
                              <div className="font-bold">{d.name}</div>
                              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                                {formatDecimal2(d.value)} ({d.pct}%)
                              </div>
                              <div
                                className={`mt-1 text-[11px] ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {d.description}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={68}>
                        {probSevChartData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                        <LabelList
                          dataKey="value"
                          position="top"
                          formatter={(val: unknown) =>
                            typeof val === 'number' ? val.toFixed(2) : String(val ?? '')
                          }
                          style={{
                            fill: isDark ? '#E2E8F0' : '#0F172A',
                            fontSize: 12,
                            fontWeight: 700,
                            fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div
                  className={`mt-3 flex items-center justify-between border-t pt-3 text-xs ${
                    isDark
                      ? 'border-slate-800 text-slate-400'
                      : 'border-slate-100 text-slate-600'
                  }`}
                >
                  <span>Rumus Risiko Relatif</span>
                  <span className="font-mono font-bold tabular-nums text-[#0054A6] dark:text-sky-400">
                    {formatDecimal2(summary.totalProbability)} ×{' '}
                    {formatDecimal2(summary.totalSeverity)} ={' '}
                    {formatDecimal2(summary.totalRelativeRisk)} (
                    {summary.totalRelativeRiskPct}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Summary Matrix Table (Page 11 Bottom Table) */}
            <div
              className={`rounded-xl border ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div
                className={`flex flex-col gap-2 border-b px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  isDark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div>
                  <h3
                    className={`text-sm font-bold sm:text-base ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    Summary of Mayapada Hospital Kuningan Hazards Analysis ({activeYear})
                  </h3>
                  <p
                    className={`text-xs ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    Klik kode FMS pada header tabel untuk membuka dan mengedit skor
                    peristiwa di kategori tersebut.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportReport('all')}
                  className={`inline-flex items-center gap-1.5 self-start rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:self-auto ${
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
                      <th className="px-4 py-3 text-left font-bold">
                        Indikator Analisis
                      </th>
                      {fmsOrder.map((id) => {
                        const meta = fmsMeta[id];
                        return (
                          <th key={id} className="px-2.5 py-3 text-center font-bold">
                            <button
                              type="button"
                              onClick={() => handleJumpToFms(id)}
                              className="group inline-flex flex-col items-center gap-0.5 transition-colors hover:text-[#0054A6] dark:hover:text-sky-400"
                              title={`Buka tabel ${meta.indonesianTitle}`}
                            >
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="h-2 w-2 rounded-sm"
                                  style={{ backgroundColor: meta.chartColor }}
                                />
                                <span>{meta.code}</span>
                              </span>
                              <span
                                className={`text-[10px] font-normal ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {meta.shortName.split(' ')[0]}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                      <th className="bg-[#0054A6]/10 px-3.5 py-3 text-center font-bold text-[#0054A6] dark:bg-sky-950/40 dark:text-sky-300">
                        Total for FMS
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y ${
                      isDark ? 'divide-slate-800' : 'divide-slate-200'
                    }`}
                  >
                    <tr>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                        Probability
                      </td>
                      {fmsOrder.map((id) => (
                        <td
                          key={id}
                          className="px-2.5 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300"
                        >
                          {formatDecimal2(summary.byCategory[id].avgProbability)}
                        </td>
                      ))}
                      <td className="bg-[#0054A6]/5 px-3.5 py-3 text-center font-mono font-bold tabular-nums text-slate-900 dark:bg-sky-950/20 dark:text-slate-100">
                        {formatDecimal2(summary.totalProbability)}
                      </td>
                    </tr>

                    <tr>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                        Severity
                      </td>
                      {fmsOrder.map((id) => (
                        <td
                          key={id}
                          className="px-2.5 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300"
                        >
                          {formatDecimal2(summary.byCategory[id].avgSeverity)}
                        </td>
                      ))}
                      <td className="bg-[#0054A6]/5 px-3.5 py-3 text-center font-mono font-bold tabular-nums text-slate-900 dark:bg-sky-950/20 dark:text-slate-100">
                        {formatDecimal2(summary.totalSeverity)}
                      </td>
                    </tr>

                    <tr
                      className={
                        isDark ? 'bg-slate-800/40' : 'bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                        Hazard Specific Relative Risk
                      </td>
                      {fmsOrder.map((id) => {
                        const st = summary.byCategory[id];
                        const isMax = id === summary.highestCategory.fmsId;
                        return (
                          <td
                            key={id}
                            className={`px-2.5 py-3 text-center font-mono tabular-nums ${
                              isMax
                                ? 'font-bold text-red-600 dark:text-red-400'
                                : 'font-semibold text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            <div>{formatDecimal2(st.relativeRisk)}</div>
                            <div
                              className={`text-[10px] ${
                                isMax
                                  ? 'text-red-600 dark:text-red-400'
                                  : isDark
                                    ? 'text-slate-400'
                                    : 'text-slate-500'
                              }`}
                            >
                              {st.relativeRiskPct}%
                            </div>
                          </td>
                        );
                      })}
                      <td className="bg-[#0054A6]/10 px-3.5 py-3 text-center font-mono font-bold tabular-nums text-[#0054A6] dark:bg-sky-950/40 dark:text-sky-300">
                        <div>{formatDecimal2(summary.totalRelativeRisk)}</div>
                        <div className="text-[10px]">
                          {summary.totalRelativeRiskPct}%
                        </div>
                      </td>
                    </tr>

                    <tr>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                        Jumlah Peristiwa Dinilai
                      </td>
                      {fmsOrder.map((id) => (
                        <td
                          key={id}
                          className="px-2.5 py-2.5 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400"
                        >
                          {summary.byCategory[id].eventCount}
                        </td>
                      ))}
                      <td className="bg-[#0054A6]/5 px-3.5 py-2.5 text-center font-mono font-semibold tabular-nums text-slate-700 dark:bg-sky-950/20 dark:text-slate-300">
                        {summary.totalEvents}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* SUB-TAB 2: EDITABLE FMS 5 - FMS 12 ASSESSMENT TABLES (PAGES 3-10)     */}
        {/* ===================================================================== */}
        {activeSubTab === 'tables' && (
          <div className="space-y-4">
            {/* 8 FMS Category Selector Grid */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
              {fmsOrder.map((id) => {
                const meta = fmsMeta[id];
                const st = summary.byCategory[id];
                const selected = id === selectedFmsId;
                const isCustom = customFmsIds.has(id);
                return (
                  <div key={id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFmsId(id);
                      setEditingRowId(null);
                      setConfirmDeleteId(null);
                    }}
                    className={`flex h-full w-full flex-col justify-between rounded-lg border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-[#0054A6] bg-[#0054A6]/8 dark:border-sky-400 dark:bg-sky-950/40'
                        : isDark
                          ? 'border-slate-800 bg-slate-900 hover:border-slate-700'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: meta.chartColor }}
                        />
                        {meta.code}
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          st.relativeRiskPct >= 30
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0054A6] dark:text-sky-400'
                        }`}
                      >
                        {st.relativeRiskPct}%
                      </span>
                    </div>
                    <div
                      className={`mt-1 truncate text-[11px] ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}
                      title={meta.indonesianTitle}
                    >
                      {meta.shortName}
                    </div>
                    <div
                      className={`mt-1 font-mono text-[10px] tabular-nums ${
                        isDark ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {st.eventCount} peristiwa
                    </div>
                  </button>
                  {isCustom && (
                    <div className="absolute right-1.5 top-7 flex gap-1">
                      <button
                        type="button"
                        title={`Edit ${meta.code}`}
                        aria-label={`Edit ${meta.code}`}
                        onClick={() => openEditFmsForm(meta)}
                        className={`rounded-md border p-1 ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title={`Hapus ${meta.code}`}
                        aria-label={`Hapus ${meta.code}`}
                        onClick={() => setDeleteFmsTarget(meta)}
                        className={`rounded-md border p-1 ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-red-300 hover:border-red-500'
                            : 'border-slate-200 bg-white text-red-600 hover:border-red-400'
                        }`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={openAddFmsForm}
                className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2.5 text-center transition-colors ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:border-sky-400 hover:text-sky-300'
                    : 'border-slate-300 text-slate-600 hover:border-[#0054A6] hover:text-[#0054A6]'
                }`}
              >
                <Plus className="h-4 w-4" />
                <span className="text-xs font-bold">Tambah FMS</span>
                <span className="text-[10px]">FMS baru di luar FMS 5–12</span>
              </button>
            </div>

            {/* Active FMS Editable Sheet Card */}
            <div
              className={`rounded-xl border ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {/* Sheet Title & Filter Toolbar */}
              <div
                className={`border-b p-4 sm:p-5 ${
                  isDark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-sm"
                        style={{ backgroundColor: activeFmsMeta.chartColor }}
                      />
                      <h3
                        className={`text-sm font-bold sm:text-base ${
                          isDark ? 'text-slate-100' : 'text-slate-900'
                        }`}
                      >
                        {activeFmsMeta.sheetSubtitle}
                      </h3>
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      <span className="font-semibold">Sumber Data Kemungkinan:</span>{' '}
                      {activeFmsMeta.probabilitySource}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAddEventModalFor(selectedFmsId)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0054A6] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#00448A]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah ke {activeFmsMeta.code}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportReport(selectedFmsId)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        isDark
                          ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Export {activeFmsMeta.code}
                    </button>
                  </div>
                </div>

                {/* Search & Risk Tier Filter */}
                <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Cari peristiwa di ${activeFmsMeta.code}...`}
                      className={`h-8 w-full rounded-lg border pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                        isDark
                          ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500'
                          : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                      }`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                      Filter Risiko:
                    </span>
                    <select
                      value={riskFilter}
                      onChange={(e) => setRiskFilter(e.target.value as RiskTierFilter)}
                      className={`h-8 rounded-lg border px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                        isDark
                          ? 'border-slate-700 bg-slate-950 text-slate-200'
                          : 'border-slate-300 bg-white text-slate-800'
                      }`}
                    >
                      <option value="ALL">Semua Tingkat ({activeFmsRows.length})</option>
                      <option value="KRITIS">Kritis (≥ 60%)</option>
                      <option value="TINGGI">Tinggi (30% – 59%)</option>
                      <option value="SEDANG">Sedang (15% – 29%)</option>
                      <option value="RENDAH">Rendah (&lt; 15%)</option>
                    </select>
                  </div>
                </div>

                <div className="mt-2.5">
                  <YearMonthFilter
                    idPrefix="hva-peristiwa"
                    year={ym.year}
                    month={ym.month}
                    onYearChange={ym.setYear}
                    onMonthChange={ym.setMonth}
                    years={ym.years}
                    yearCounts={ym.yearCounts}
                    totalCount={ym.totalCount}
                    shownCount={ym.shownCount}
                    countNoun="peristiwa"
                  />
                </div>
              </div>

              {/* Editable Kaiser Permanente Matrix Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-xs">
                  <thead>
                    {/* Top Grouped Header Row */}
                    <tr
                      className={
                        isDark
                          ? 'border-b border-slate-800 bg-slate-950 text-slate-200'
                          : 'border-b border-slate-200 bg-slate-100/90 text-slate-800'
                      }
                    >
                      <th
                        rowSpan={2}
                        className="w-10 border-r border-slate-200 px-2 py-2.5 text-center font-bold dark:border-slate-800"
                      >
                        NO
                      </th>
                      <th
                        rowSpan={2}
                        className="min-w-[260px] border-r border-slate-200 px-3 py-2.5 text-left font-bold dark:border-slate-800"
                      >
                        PERISTIWA / HAZARD
                      </th>
                      <th className="border-r border-slate-200 px-2 py-2 text-center font-bold dark:border-slate-800">
                        KEMUNGKINAN
                      </th>
                      <th
                        colSpan={3}
                        className="border-r border-slate-200 bg-amber-50/70 px-2 py-2 text-center font-bold text-amber-900 dark:border-slate-800 dark:bg-amber-950/30 dark:text-amber-300"
                      >
                        TINGKAT KEPARAHAN (DAMPAK)
                      </th>
                      <th
                        colSpan={3}
                        className="border-r border-slate-200 bg-sky-50/70 px-2 py-2 text-center font-bold text-[#0054A6] dark:border-slate-800 dark:bg-sky-950/30 dark:text-sky-300"
                      >
                        KESIAPSIAGAAN & MITIGASI
                      </th>
                      <th
                        rowSpan={2}
                        className="w-28 border-r border-slate-200 px-2.5 py-2.5 text-center font-bold dark:border-slate-800"
                      >
                        RISIKO
                      </th>
                      <th rowSpan={2} className="w-20 px-2 py-2.5 text-center font-bold">
                        AKSI
                      </th>
                    </tr>
                    {/* Second Header Row */}
                    <tr
                      className={
                        isDark
                          ? 'border-b border-slate-700 bg-slate-900/90 text-[11px] text-slate-400'
                          : 'border-b border-slate-300 bg-slate-50 text-[11px] text-slate-600'
                      }
                    >
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="0 = Tidak Terdata, 1 = Rendah, 2 = Sedang, 3 = Tinggi"
                      >
                        Prob (0–3)
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="Dampak terhadap Manusia (0–3)"
                      >
                        Manusia
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="Dampak terhadap Peralatan / Properti (0–3)"
                      >
                        Peralatan
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="Dampak terhadap Bisnis / Layanan RS (0–3)"
                      >
                        Bisnis
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="0 = Tinggi (Optimal), 1 = Sedang, 2 = Rendah, 3 = Tidak Pernah"
                      >
                        Kesiapan
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="Tanggap Internal: 0 = Optimal, 3 = Tidak Pernah"
                      >
                        Internal
                      </th>
                      <th
                        className="border-r border-slate-200 px-2 py-2 text-center font-semibold dark:border-slate-800"
                        title="Tanggap Eksternal: 0 = Optimal, 3 = Tidak Pernah"
                      >
                        Eksternal
                      </th>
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
                          colSpan={11}
                          className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                        >
                          Tidak ada peristiwa yang cocok dengan filter pencarian.
                        </td>
                      </tr>
                    ) : (
                      ym.filtered.map((item, idx) => {
                        const riskPct = computeHvaEventRiskPct(item);
                        const tier = getHvaRiskTier(riskPct);
                        const isEditingName = editingRowId === item.id;
                        const isDeleting = confirmDeleteId === item.id;

                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${tier.rowBg} ${
                              isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/90'
                            }`}
                          >
                            <td className="border-r border-slate-200 px-2 py-2 text-center font-mono tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                              {idx + 1}
                            </td>

                            {/* Editable Event Name */}
                            <td className="border-r border-slate-200 px-3 py-2 dark:border-slate-800">
                              {isEditingName ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editingRowName}
                                    onChange={(e) => setEditingRowName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        handleSaveEditName(selectedFmsId, item.id);
                                      } else if (e.key === 'Escape') {
                                        setEditingRowId(null);
                                      }
                                    }}
                                    autoFocus
                                    className={`h-7 flex-1 rounded border px-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                                      isDark
                                        ? 'border-slate-600 bg-slate-950 text-slate-100'
                                        : 'border-slate-300 bg-white text-slate-900'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveEditName(selectedFmsId, item.id)
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded bg-emerald-600 text-white hover:bg-emerald-700"
                                    aria-label="Simpan nama peristiwa"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRowId(null)}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                    aria-label="Batal ubah"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-slate-900 dark:text-slate-100">
                                    {item.event}
                                  </span>
                                </div>
                              )}
                            </td>

                            {/* 7 Editable Score Cells */}
                            {(
                              [
                                'probability',
                                'humanImpact',
                                'propertyImpact',
                                'businessImpact',
                                'preparedness',
                                'internalResponse',
                                'externalResponse',
                              ] as const
                            ).map((field) => (
                              <td
                                key={field}
                                className="border-r border-slate-200 px-1.5 py-1.5 text-center dark:border-slate-800"
                              >
                                <select
                                  aria-label={`${field} untuk ${item.event}`}
                                  value={item[field]}
                                  onChange={(e) =>
                                    handleScoreChange(
                                      selectedFmsId,
                                      item.id,
                                      field,
                                      Number(e.target.value) as HvaScoreValue
                                    )
                                  }
                                  className={`h-7 w-12 cursor-pointer rounded border text-center font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${getScoreSelectTone(
                                    item[field],
                                    isDark
                                  )}`}
                                >
                                  {SCORE_VALUES.map((val) => (
                                    <option key={val} value={val}>
                                      {val}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            ))}

                            {/* Live Risk % + Text Risk Label */}
                            <td className="border-r border-slate-200 px-2.5 py-2 text-center dark:border-slate-800">
                              <div
                                className={`font-mono text-xs tabular-nums ${tier.textClass}`}
                              >
                                {riskPct}%
                              </div>
                              <div
                                className={`text-[10px] ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {tier.label}
                              </div>
                            </td>

                            {/* Row Actions */}
                            <td className="px-2 py-2 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditName(item)}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-[#0054A6] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                                    title="Ubah nama peristiwa"
                                    aria-label={`Ubah ${item.event}`}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteId(item.id);
                                      setDeleteRowName(item.event);
                                    }}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 transition-colors hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                                    title="Hapus baris"
                                    aria-label={`Hapus ${item.event}`}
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

                  {/* AVERAGE SCORE FOOTER ROW */}
                  <tfoot>
                    <tr
                      className={
                        isDark
                          ? 'border-t-2 border-slate-700 bg-slate-950 font-bold text-slate-100'
                          : 'border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900'
                      }
                    >
                      <td
                        colSpan={2}
                        className="border-r border-slate-200 px-3 py-2.5 text-right text-xs uppercase tracking-wide dark:border-slate-800"
                      >
                        AVERAGE SCORE ({activeFmsStats.eventCount} Peristiwa)
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgProbability)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgHumanImpact)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgPropertyImpact)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgBusinessImpact)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgPreparedness)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgInternalResponse)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums dark:border-slate-800">
                        {formatDecimal2(activeFmsStats.avgExternalResponse)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2.5 text-center font-mono tabular-nums text-[#0054A6] dark:border-slate-800 dark:text-sky-400">
                        {activeFmsStats.relativeRiskPct}%
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-slate-500">
                        {formatDecimal2(activeFmsStats.relativeRisk)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Formula & Top 3 of Active FMS */}
              <div
                className={`border-t p-4 sm:p-5 ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs">
                  <span className="font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                    RISK = PROBABILITY × SEVERITY ({activeFmsMeta.code})
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#0054A6] dark:text-sky-400">
                    {formatDecimal2(activeFmsStats.avgProbability)} ×{' '}
                    {formatDecimal2(activeFmsStats.avgSeverity)} ={' '}
                    {formatDecimal2(activeFmsStats.relativeRisk)} (
                    {activeFmsStats.relativeRiskPct}%)
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {[0, 1, 2].map((rankIdx) => {
                    const topItem = activeFmsStats.top3[rankIdx];
                    const tier = getHvaRiskTier(topItem?.riskPct ?? 0);
                    return (
                      <div
                        key={rankIdx}
                        className={`rounded-lg border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-900'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Risiko Tertinggi #{rankIdx + 1}
                          </span>
                          <span
                            className={`font-mono font-bold tabular-nums ${tier.textClass}`}
                          >
                            {topItem
                              ? `${topItem.riskPct}% (${formatDecimal2(
                                  topItem.riskDecimal
                                )})`
                              : '-'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {topItem?.event ?? 'Belum ada data'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* SUB-TAB 3: TOP 3 HIGHEST RISKS PER FMS (PAGE 12)                      */}
        {/* ===================================================================== */}
        {activeSubTab === 'top3' && (
          <div className="space-y-5">
            {/* Horizontal Peak Risks Comparison Chart */}
            <div
              className={`rounded-xl border p-4 sm:p-5 ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="mb-4">
                <h3
                  className={`text-sm font-bold sm:text-base ${
                    isDark ? 'text-slate-100' : 'text-slate-900'
                  }`}
                >
                  Perbandingan Risiko Puncak (#1) di Setiap Kategori FMS ({activeYear})
                </h3>
                <p
                  className={`mt-0.5 text-xs ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Menampilkan peristiwa dengan skor persentase risiko tertinggi pada
                  masing-masing program FMS 5–12.
                </p>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={peakRiskPerFmsData}
                    layout="vertical"
                    margin={{ top: 4, right: 44, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke={chartGridStroke}
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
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
                      dataKey="code"
                      tick={{ fill: chartAxisStroke, fontSize: 11, fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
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
                          .payload as (typeof peakRiskPerFmsData)[number];
                        return (
                          <div
                            className={`max-w-xs rounded-lg border p-3 text-xs shadow-lg ${
                              isDark
                                ? 'border-slate-700 bg-slate-900/95 text-slate-100'
                                : 'border-slate-200 bg-white/95 text-slate-900'
                            }`}
                          >
                            <div className="font-bold">
                              {fmsMeta[d.fmsId].indonesianTitle}
                            </div>
                            <div className="mt-1 font-medium">{d.event}</div>
                            <div className="mt-1.5 font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                              Risiko: {d.riskPct}% ({formatDecimal2(d.riskDecimal)})
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="riskPct"
                      radius={[0, 6, 6, 0]}
                      barSize={22}
                      className="cursor-pointer"
                      onClick={(barData) => {
                        const payload = (
                          barData as { payload?: { fmsId?: HvaFmsId } }
                        )?.payload;
                        if (payload?.fmsId) {
                          handleJumpToFms(payload.fmsId);
                        }
                      }}
                    >
                      {peakRiskPerFmsData.map((entry) => (
                        <Cell key={entry.fmsId} fill={entry.color} />
                      ))}
                      <LabelList
                        dataKey="riskPct"
                        position="right"
                        formatter={(val: unknown) => `${val ?? 0}%`}
                        style={{
                          fill: isDark ? '#E2E8F0' : '#0F172A',
                          fontSize: 11,
                          fontWeight: 700,
                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Official Top 3 Table (Page 12) */}
            <div
              className={`rounded-xl border ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5 ${
                  isDark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div>
                  <h3
                    className={`text-sm font-bold sm:text-base ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    3 Risiko Tertinggi di Masing-Masing Kategori FMS ({activeYear})
                  </h3>
                  <p
                    className={`text-xs ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    Otomatis diperbarui setiap kali skor pada tabel FMS 5–12 diubah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportReport('all')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Export Top 3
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
                      <th className="w-48 px-4 py-3 text-left font-bold">
                        Kategori FMS
                      </th>
                      <th className="px-4 py-3 text-left font-bold">
                        3 Risiko Tertinggi (Top 1 – Top 3)
                      </th>
                      <th className="w-24 px-3 py-3 text-center font-bold">Desimal</th>
                      <th className="w-24 px-3 py-3 text-center font-bold">Persen</th>
                      <th className="w-24 px-3 py-3 text-center font-bold">Tabel</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y ${
                      isDark ? 'divide-slate-800' : 'divide-slate-200'
                    }`}
                  >
                    {fmsOrder.map((id) => {
                      const meta = fmsMeta[id];
                      const st = summary.byCategory[id];
                      return (
                        <tr
                          key={id}
                          className={
                            isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-4 py-3 align-top">
                            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                style={{ backgroundColor: meta.chartColor }}
                              />
                              <span>{meta.indonesianTitle}</span>
                            </div>
                            <div
                              className={`mt-1 font-mono text-[11px] tabular-nums ${
                                isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              Relative Risk: {st.relativeRiskPct}% (
                              {formatDecimal2(st.relativeRisk)})
                            </div>
                          </td>

                          <td className="px-4 py-3 align-top">
                            <ol className="space-y-1.5">
                              {st.top3.map((item, rIdx) => (
                                <li
                                  key={item.id}
                                  className="flex items-start gap-2 text-slate-800 dark:text-slate-200"
                                >
                                  <span className="font-mono text-[11px] font-bold text-slate-400">
                                    {rIdx + 1}.
                                  </span>
                                  <span className={rIdx === 0 ? 'font-semibold' : ''}>
                                    {item.event}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          </td>

                          <td className="px-3 py-3 align-top text-center font-mono tabular-nums">
                            <div className="space-y-1.5">
                              {st.top3.map((item) => (
                                <div
                                  key={item.id}
                                  className="text-slate-700 dark:text-slate-300"
                                >
                                  {formatDecimal2(item.riskDecimal)}
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top text-center font-mono tabular-nums">
                            <div className="space-y-1.5">
                              {st.top3.map((item) => {
                                const tier = getHvaRiskTier(item.riskPct);
                                return (
                                  <div key={item.id} className={tier.textClass}>
                                    {item.riskPct}%
                                  </div>
                                );
                              })}
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top text-center">
                            <button
                              type="button"
                              onClick={() => handleJumpToFms(id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                isDark
                                  ? 'border-slate-700 bg-slate-800 text-sky-400 hover:bg-slate-700'
                                  : 'border-slate-200 bg-slate-50 text-[#0054A6] hover:bg-slate-100'
                              }`}
                            >
                              Buka
                              <ChevronRight className="h-3 w-3" />
                            </button>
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
        {/* SUB-TAB 4: INSTRUCTIONS & SCORING RUBRIC (PAGES 1-2)                  */}
        {/* ===================================================================== */}
        {activeSubTab === 'instructions' && (
          <div className="space-y-5">
            {/* Intro: langkah membaca rubrik */}
            <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651] p-4 text-white shadow-sm sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold sm:text-base">
                    Cara Membaca Rubrik Skor HVA
                  </h3>
                  <p className="text-[11px] text-white/85 sm:text-xs">
                    Tiga langkah singkat sebelum mengisi tabel penilaian FMS 5 – FMS 12.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {[
                  {
                    step: '1',
                    title: 'Tentukan Kemungkinan',
                    desc: 'Seberapa sering peristiwa pernah terjadi di rumah sakit.',
                  },
                  {
                    step: '2',
                    title: 'Nilai Keparahan',
                    desc: 'Dampaknya terhadap manusia, peralatan/properti, dan bisnis/layanan.',
                  },
                  {
                    step: '3',
                    title: 'Nilai Kesiapan',
                    desc: 'Kesiapsiagaan, Tanggap Internal, dan Tanggap Eksternal — skor 0 berarti paling siap.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="flex gap-2.5 rounded-xl bg-white/15 p-3 backdrop-blur-sm"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#0054A6]">
                      {s.step}
                    </span>
                    <div>
                      <div className="text-xs font-bold">{s.title}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-white/85">
                        {s.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-white/15 px-3 py-2.5 backdrop-blur-sm">
                <Calculator className="h-4 w-4 shrink-0" />
                <span className="text-[11px] font-bold sm:text-xs">
                  Rumus Kaiser Permanente HVA:
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#0054A6] sm:text-xs">
                  Risiko = (Prob / 3) × ((Manusia + Alat + Bisnis + Siap + Int + Eks) / 18)
                </span>
              </div>
            </div>

            {/* General Scoring Scales */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Probability Rubric */}
              <div
                className={`overflow-hidden rounded-2xl border ${
                  isDark
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="bg-gradient-to-r from-[#0054A6] to-[#0078C8] p-4 text-white">
                  <div className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 shrink-0" />
                    <h3 className="text-sm font-bold">
                      1. Kemungkinan (Probability)
                    </h3>
                  </div>
                  <p className="mt-1 text-[11px] text-white/85">
                    Frekuensi historis & potensi keterjadian di rumah sakit.
                  </p>
                </div>
                <div className="space-y-2 p-3">
                  {HVA_PROBABILITY_RUBRIC.map((r) => (
                    <div
                      key={r.score}
                      className={`flex gap-2.5 rounded-xl border p-2.5 ${RUBRIC_SCORE_STYLES[r.score].card}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${RUBRIC_SCORE_STYLES[r.score].badge}`}
                      >
                        {r.score}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-bold ${RUBRIC_SCORE_STYLES[r.score].label}`}
                        >
                          {r.label}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                          {r.description}
                        </div>
                        <div className="mt-1.5 flex gap-1" aria-hidden="true">
                          {[0, 1, 2, 3].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1.5 flex-1 rounded-full ${
                                seg <= r.score
                                  ? RUBRIC_SCORE_STYLES[r.score].bar
                                  : isDark
                                    ? 'bg-slate-800'
                                    : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Severity Rubric */}
              <div
                className={`overflow-hidden rounded-2xl border ${
                  isDark
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="bg-gradient-to-r from-amber-600 to-orange-500 p-4 text-white">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <h3 className="text-sm font-bold">
                      2. Tingkat Keparahan (Severity)
                    </h3>
                  </div>
                  <p className="mt-1 text-[11px] text-white/85">
                    Dampak terhadap manusia, peralatan/properti, dan bisnis/layanan.
                  </p>
                </div>
                <div className="space-y-2 p-3">
                  {HVA_SEVERITY_RUBRIC.map((r) => (
                    <div
                      key={r.score}
                      className={`flex gap-2.5 rounded-xl border p-2.5 ${RUBRIC_SCORE_STYLES[r.score].card}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${RUBRIC_SCORE_STYLES[r.score].badge}`}
                      >
                        {r.score}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-bold ${RUBRIC_SCORE_STYLES[r.score].label}`}
                        >
                          {r.label}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                          {r.description}
                        </div>
                        <div className="mt-1.5 flex gap-1" aria-hidden="true">
                          {[0, 1, 2, 3].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1.5 flex-1 rounded-full ${
                                seg <= r.score
                                  ? RUBRIC_SCORE_STYLES[r.score].bar
                                  : isDark
                                    ? 'bg-slate-800'
                                    : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mitigation Scale */}
              <div
                className={`overflow-hidden rounded-2xl border ${
                  isDark
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="bg-gradient-to-r from-[#00A651] to-teal-500 p-4 text-white">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <h3 className="text-sm font-bold">
                      3. Kesiapsiagaan & Mitigasi
                    </h3>
                  </div>
                  <p className="mt-1 text-[11px] text-white/85">
                    Berlaku untuk Kesiapsiagaan, Tanggap Internal, dan Tanggap Eksternal.
                    Semakin kecil skor (0), semakin baik kesiapan RS.
                  </p>
                </div>
                <div className="space-y-2 p-3">
                  {HVA_MITIGATION_SCALE_LABELS.map((r) => (
                    <div
                      key={r.score}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${MITIGATION_SCORE_STYLES[r.score].card}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${MITIGATION_SCORE_STYLES[r.score].badge}`}
                      >
                        {r.score}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-bold ${MITIGATION_SCORE_STYLES[r.score].label}`}
                        >
                          {r.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {r.score === 0
                            ? 'Pengendalian lengkap'
                            : r.score === 1
                              ? 'Sebagian besar siap'
                              : r.score === 2
                                ? 'Perlu penguatan'
                                : 'Belum ada upaya'}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1" aria-hidden="true">
                        {[0, 1, 2, 3].map((seg) => (
                          <span
                            key={seg}
                            className={`h-1.5 w-3 rounded-full ${
                              seg <= 3 - r.score
                                ? MITIGATION_SCORE_STYLES[r.score].bar
                                : isDark
                                  ? 'bg-slate-800'
                                  : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  <p className="px-1 pt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    Batang penuh berarti kesiapan paling baik (skor 0); batang menyusut
                    seiring skor membesar.
                  </p>
                </div>
              </div>
            </div>

            {/* FMS-Specific Detailed Rubric */}
            <div
              className={`overflow-hidden rounded-2xl border ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div
                className={`flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  isDark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ListChecks className="h-4 w-4 shrink-0 text-[#0054A6] dark:text-sky-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                      Panduan Kriteria Penilaian Spesifik per Program (FMS 5 – FMS 12)
                    </h3>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Sesuai Instruksi Pengisian Dokumen Resmi HVA Mayapada Hospital
                    Kuningan. Ketuk nama program untuk membuka rinciannya.
                  </p>
                </div>
                <select
                  value={rubricFilterFms}
                  onChange={(e) =>
                    setRubricFilterFms(e.target.value as 'ALL' | HvaFmsId)
                  }
                  className={`h-8 rounded-lg border px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-100'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                >
                  <option value="ALL">Tampilkan Semua ({fmsOrder.length} FMS)</option>
                  {fmsOrder.map((id) => (
                    <option key={id} value={id}>
                      {fmsMeta[id].indonesianTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {(rubricFilterFms === 'ALL'
                  ? HVA_FMS_ORDER
                  : [rubricFilterFms]
                ).map((id) => {
                  const meta = fmsMeta[id];
                  const isOpen =
                    rubricFilterFms !== 'ALL' || openRubricFms === id;
                  return (
                    <div key={id}>
                      <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenRubricFms(isOpen && rubricFilterFms === 'ALL' ? null : id)
                          }
                          aria-expanded={isOpen}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-white"
                            style={{ backgroundColor: meta.chartColor }}
                          >
                            {meta.code.replace('FMS ', '')}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                              {meta.indonesianTitle} — {meta.shortName}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Sumber data kemungkinan: {meta.probabilitySource}
                            </span>
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJumpToFms(id)}
                          className="shrink-0 rounded-lg bg-[#0054A6]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#0054A6] hover:bg-[#0054A6]/20 dark:bg-sky-400/10 dark:text-sky-400 dark:hover:bg-sky-400/20"
                        >
                          Buka Tabel {meta.code} →
                        </button>
                      </div>

                      {isOpen && (
                        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                            {[
                              {
                                title: 'Kesiapsiagaan / Pencegahan Bahaya',
                                zero: meta.preparedness0,
                                one: meta.preparedness1,
                                two: meta.preparedness2,
                                three: meta.preparedness3,
                              },
                              {
                                title: 'Tanggap Internal',
                                zero: meta.internal0,
                                one: meta.internal1,
                                two: meta.internal2,
                                three: meta.internal3,
                              },
                              {
                                title: 'Tanggap Eksternal',
                                zero: meta.external0,
                                one: meta.external1,
                                two: meta.external2,
                                three: meta.external3,
                              },
                            ].map((aspect) => (
                              <div
                                key={aspect.title}
                                className={`rounded-xl border p-3 text-xs ${
                                  isDark
                                    ? 'border-slate-800 bg-slate-950/50'
                                    : 'border-slate-200 bg-slate-50/70'
                                }`}
                              >
                                <div className="font-bold text-slate-900 dark:text-slate-100">
                                  {aspect.title}
                                </div>
                                <div
                                  className={`mt-2.5 rounded-lg border p-2.5 ${MITIGATION_SCORE_STYLES[0].card}`}
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold text-white ${MITIGATION_SCORE_STYLES[0].badge}`}
                                    >
                                      0
                                    </span>
                                    <span
                                      className={`text-[11px] font-bold ${MITIGATION_SCORE_STYLES[0].label}`}
                                    >
                                      Tinggi (Optimal)
                                    </span>
                                  </div>
                                  <ul className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                                    {aspect.zero.map((line, i) => (
                                      <li key={i} className="flex gap-1.5">
                                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        <span>{line}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="mt-2 space-y-1.5">
                                  {[
                                    { score: 1 as const, name: 'Sedang', text: aspect.one },
                                    { score: 2 as const, name: 'Rendah', text: aspect.two },
                                    { score: 3 as const, name: 'Tidak Pernah', text: aspect.three },
                                  ].map((row) => (
                                    <div
                                      key={row.score}
                                      className={`flex gap-2 rounded-lg border p-2 ${MITIGATION_SCORE_STYLES[row.score].card}`}
                                    >
                                      <span
                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white ${MITIGATION_SCORE_STYLES[row.score].badge}`}
                                      >
                                        {row.score}
                                      </span>
                                      <span className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                                        <span
                                          className={`font-bold ${MITIGATION_SCORE_STYLES[row.score].label}`}
                                        >
                                          {row.name}:{' '}
                                        </span>
                                        {row.text}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* SUB-TAB 5: JCI 6TH -> 7TH MAPPING DIAGRAM & APPROVAL SHEET (PAGE 13)  */}
        {/* ===================================================================== */}
        {activeSubTab === 'jci' && (
          <JciSectionErrorBoundary>
          <div className="space-y-5">
            {/* JCI Standards Crosswalk Diagram (dapat diedit) */}
            <div
              className={`overflow-hidden rounded-xl border ${
                isDark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-4 py-3.5 text-white sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold sm:text-base">
                      Pemetaan Standar JCI 6th Edition / SNARS 1.1 → JCI 7th Edition (FMS
                      1–13)
                    </h3>
                    <p className="mt-0.5 text-xs text-sky-100/90">
                      8 Program inti HVA mencakup <span className="font-semibold">FMS 5 – FMS 12</span>{' '}
                      termasuk program baru <span className="font-semibold">FMS 12 (Construction & Renovation)</span>.
                      Klik program FMS 5–12 di sisi kanan untuk langsung membuka tabel penilaiannya.
                    </p>
                  </div>
                  {!editingJci ? (
                    <button
                      type="button"
                      onClick={() => handleStartEditJci()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/40 transition-colors hover:bg-white/25"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Mode Edit
                    </button>
                  ) : (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmResetJci(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/40 transition-colors hover:bg-white/25"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Kembalikan ke bawaan
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveJci}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0054A6] transition-colors hover:bg-sky-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEditJci}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/40 transition-colors hover:bg-white/25"
                      >
                        <X className="h-3.5 w-3.5" />
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                {!editingJci && pendingJciDraft && (
                  <DraftResumeBanner
                    title="Draf Edit Pemetaan JCI Belum Selesai"
                    savedAt={pendingJciDraft.savedAt}
                    detail="Editan pemetaan JCI sebelumnya belum disimpan."
                    onResume={() => handleStartEditJci(pendingJciDraft.data)}
                    onDiscard={() => setConfirmDiscardJciDraft(true)}
                  />
                )}

                {!editingJci ? (
                  <>
                    <div className="overflow-x-auto">
                      <JciFmsMappingSvg
                        isDark={isDark}
                        mapping={jciMapping}
                        onSelectFms={handleJumpToFms}
                      />
                    </div>
                    <JciMappingPairList
                      isDark={isDark}
                      mapping={jciMapping}
                      onSelectFms={handleJumpToFms}
                    />
                  </>
                ) : (
                  jciDraft && (
                    <>
                      <p
                        className={`text-xs ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Ubah kode dan nama program, tambah atau hapus program, dan
                        atur panah pemetaannya. Perubahan tersimpan otomatis
                        sebagai draf di perangkat ini
                        {jciAutosave.savedAt
                          ? ` (terakhir ${formatDraftTimeId(jciAutosave.savedAt)})`
                          : ''}
                        ; tekan Simpan untuk menerapkannya.
                      </p>
                      {jciAutosave.warning && (
                        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {jciAutosave.warning}
                        </p>
                      )}
                      <JciMappingEditor
                        isDark={isDark}
                        draft={jciDraft}
                        onChange={setJciDraft}
                      />
                      <div>
                        <p
                          className={`mb-2 text-xs font-bold uppercase tracking-wide ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          Pratinjau Hasil Edit
                        </p>
                        <div className="overflow-x-auto">
                          <JciFmsMappingSvg
                            isDark={isDark}
                            mapping={jciDraft}
                            onSelectFms={handleJumpToFms}
                          />
                        </div>
                      </div>
                    </>
                  )
                )}
              </div>
            </div>

            <ConfirmDeleteModal
              open={confirmDiscardJciDraft}
              itemName="Draf edit pemetaan JCI"
              itemDetail="Editan yang belum disimpan hilang dari perangkat ini; pemetaan tersimpan tidak berubah"
              onCancel={() => setConfirmDiscardJciDraft(false)}
              onConfirm={() => {
                clearFormDraft(jciDraftKey);
                setPendingJciDraft(null);
                setConfirmDiscardJciDraft(false);
              }}
            />
            <ConfirmDeleteModal
              open={confirmResetJci}
              itemName="Isi editor pemetaan JCI"
              itemDetail="Diganti pemetaan bawaan dokumen HVA resmi; berlaku setelah menekan Simpan"
              onCancel={() => setConfirmResetJci(false)}
              onConfirm={handleResetJciToDefault}
            />

          </div>
          </JciSectionErrorBoundary>
        )}

        {/* ===================================================================== */}
        </>)}
        {/* MODAL: TAMBAH PERISTIWA HVA BARU                                      */}
        {/* ===================================================================== */}
        {addEventModalOpen && (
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
                    Tambah Peristiwa Bahaya HVA ({activeYear})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Skor risiko relatif dan diagram batang akan langsung diperbarui.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddEventModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  aria-label="Tutup modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewEvent} className="mt-4 space-y-4">
                {eventFormError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {eventFormError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Kategori FMS (Standar JCI 7th Ed.)
                  </label>
                  <select
                    value={eventDraft.fmsId}
                    onChange={(e) =>
                      setEventDraft((prev) => ({
                        ...prev,
                        fmsId: e.target.value as HvaFmsId,
                      }))
                    }
                    className={`h-9 w-full rounded-lg border px-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    {fmsOrder.map((id) => (
                      <option key={id} value={id}>
                        {fmsMeta[id].indonesianTitle} — {fmsMeta[id].shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Nama Peristiwa / Potensi Bahaya *
                  </label>
                  <input
                    type="text"
                    value={eventDraft.event}
                    onChange={(e) =>
                      setEventDraft((prev) => ({ ...prev, event: e.target.value }))
                    }
                    placeholder="Contoh: Kebocoran gas medis di ruang ICU"
                    className={`h-9 w-full rounded-lg border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500'
                        : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>

                {/* 7 Score Inputs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      { key: 'probability', label: 'Kemungkinan (0–3)' },
                      { key: 'humanImpact', label: 'Dampak Manusia (0–3)' },
                      { key: 'propertyImpact', label: 'Dampak Peralatan (0–3)' },
                      { key: 'businessImpact', label: 'Dampak Bisnis (0–3)' },
                      { key: 'preparedness', label: 'Kesiapsiagaan (0–3)' },
                      { key: 'internalResponse', label: 'Tanggap Internal (0–3)' },
                      { key: 'externalResponse', label: 'Tanggap Eksternal (0–3)' },
                    ] as const
                  ).map((f) => (
                    <div key={f.key}>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {f.label}
                      </label>
                      <select
                        value={eventDraft[f.key]}
                        onChange={(e) =>
                          setEventDraft((prev) => ({
                            ...prev,
                            [f.key]: Number(e.target.value) as HvaScoreValue,
                          }))
                        }
                        className={`h-9 w-full rounded-lg border px-2.5 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                          isDark
                            ? 'border-slate-700 bg-slate-950 text-slate-100'
                            : 'border-slate-300 bg-white text-slate-900'
                        }`}
                      >
                        {SCORE_VALUES.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Live Preview Box */}
                <div
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
                    isDark
                      ? 'border-slate-800 bg-slate-950'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Pratinjau Risiko Relatif (Kaiser Permanente)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Kategori Risiko: {draftPreviewTier.label}
                    </div>
                  </div>
                  <div
                    className={`font-mono text-xl font-bold tabular-nums ${draftPreviewTier.textClass}`}
                  >
                    {draftPreviewPct}%
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setAddEventModalOpen(false)}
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
                    Simpan ke Tabel HVA
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL: TAMBAH TAHUN WORKBOOK HVA BARU                                 */}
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
                <h3 className="text-base font-bold">Buat Workbook HVA Tahun Baru</h3>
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
                    Tahun Penilaian HVA
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2050}
                    value={newYearInput}
                    onChange={(e) => setNewYearInput(e.target.value)}
                    className={`h-9 w-full rounded-lg border px-3 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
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
                      <span className="font-mono font-bold">{activeYear}</span> (untuk
                      evaluasi tahunan lanjutan)
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="radio"
                      checked={newYearMode === 'official'}
                      onChange={() => setNewYearMode('official')}
                      className="mt-0.5 accent-[#0054A6]"
                    />
                    <span>Gunakan template resmi MHKN 2026 (114 peristiwa)</span>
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
                    Buat Workbook
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}


        {fmsFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              className={`w-full max-w-md rounded-xl border p-5 shadow-2xl ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-slate-100'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <h3 className="text-base font-bold">
                  {fmsFormEditId ? 'Edit FMS Tambahan' : 'Tambah FMS Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFmsFormOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Tutup modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveFmsForm} className="mt-4 space-y-4">
                {fmsFormError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {fmsFormError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Nomor FMS
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={fmsFormNumber}
                    onChange={(e) => setFmsFormNumber(e.target.value)}
                    className={`h-9 w-full rounded-lg border px-3 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                  <p className={`mt-1 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Terisi otomatis nomor berikutnya sesudah FMS yang ada; dapat diubah.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Nama FMS *
                  </label>
                  <input
                    type="text"
                    value={fmsFormName}
                    onChange={(e) => setFmsFormName(e.target.value)}
                    placeholder="Contoh: Manajemen Gas Medis"
                    className={`h-9 w-full rounded-lg border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500'
                        : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFmsFormOpen(false)}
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
                    {fmsFormEditId ? 'Simpan Perubahan' : 'Tambah FMS'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={deleteFmsTarget !== null}
          itemName={
            deleteFmsTarget
              ? `${deleteFmsTarget.code} — ${deleteFmsTarget.shortName}`
              : 'FMS tambahan'
          }
          itemDetail="Kartu FMS ini beserta seluruh baris peristiwanya di semua tahun buku kerja ikut terhapus"
          onCancel={() => setDeleteFmsTarget(null)}
          onConfirm={handleDeleteCustomFms}
        />

        <ConfirmDeleteModal
          open={deleteWorkbookOpen}
          itemName={`Buku kerja HVA Tahun ${activeYear}`}
          itemDetail="Seluruh baris peristiwa dan penilaian tahun ini ikut terhapus"
          onCancel={() => setDeleteWorkbookOpen(false)}
          onConfirm={handleDeleteWorkbook}
        />

        <ConfirmDeleteModal
          open={confirmDeleteId !== null}
          itemName={deleteRowName || 'Baris peristiwa HVA'}
          itemDetail="Baris akan hilang dari tabel HVA buku kerja ini"
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            if (confirmDeleteId) handleDeleteRow(selectedFmsId, confirmDeleteId);
          }}
        />
      </div>
    );
  }
);

// ============================================================================
// PAGE 13: JCI 6TH / SNARS 1.1 -> JCI 7TH EDITION MAPPING (dapat diedit)
// Gaya visual mengikuti alur Pelaporan Insiden: kartu berwarna gradasi
// dengan panah penghubung berwarna.
// ============================================================================

/**
 * Batas galat lokal bagian Pemetaan JCI: kegagalan render di bagian ini
 * menampilkan pesan dan tombol muat ulang, bukan halaman kosong.
 */
class JciSectionErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; resetKey: number }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, resetKey: 0 };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Bagian Pemetaan JCI gagal ditampilkan:', error);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          <p className="font-bold">Bagian Pemetaan JCI gagal ditampilkan.</p>
          <p className="mt-1">
            Data HVA lain tetap aman. Coba muat ulang bagian ini; bila masih
            gagal, muat ulang halaman.
          </p>
          <button
            type="button"
            onClick={() =>
              this.setState((prev) => ({
                hasError: false,
                resetKey: prev.resetKey + 1,
              }))
            }
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
          >
            Muat Ulang Bagian Ini
          </button>
        </div>
      );
    }
    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}

const JCI_ACCENT_PALETTE = [
  '#0284C7',
  '#F59E0B',
  '#10B981',
  '#6366F1',
  '#DC2626',
  '#9333EA',
  '#0EA5E9',
  '#0054A6',
];

function jciArrowAccent(
  arrow: { accent?: string },
  target: JciMappingItem | undefined,
  idx: number
): string {
  if (arrow.accent) return arrow.accent;
  if (target?.fmsId)
    return (
      HVA_FMS_META[target.fmsId]?.chartColor ??
      JCI_ACCENT_PALETTE[idx % JCI_ACCENT_PALETTE.length]
    );
  return JCI_ACCENT_PALETTE[idx % JCI_ACCENT_PALETTE.length];
}

function JciFmsMappingSvg({
  isDark,
  mapping,
  onSelectFms,
}: {
  isDark: boolean;
  mapping: JciMappingData;
  onSelectFms: (id: HvaFmsId) => void;
}) {
  const rowHeight = 42;
  const startY = 62;
  const leftX = 20;
  const boxW = 300;
  const rightX = 520;
  const rows = Math.max(mapping.leftItems.length, mapping.rightItems.length);
  const svgHeight = startY + rows * rowHeight + 30;

  const leftIndexById = new Map(mapping.leftItems.map((item, i) => [item.id, i]));
  const rightIndexById = new Map(mapping.rightItems.map((item, i) => [item.id, i]));
  const getCenterY = (i: number) => startY + i * rowHeight + 17;

  // Bracket cakupan HVA: rentang item kanan yang terhubung ke tabel HVA.
  const hvaIndexes = mapping.rightItems
    .map((item, i) => (item.fmsId ? i : -1))
    .filter((i) => i >= 0);
  const bracketTop = hvaIndexes.length ? startY + hvaIndexes[0] * rowHeight + 2 : 0;
  const bracketBottom = hvaIndexes.length
    ? startY + hvaIndexes[hvaIndexes.length - 1] * rowHeight + 34
    : 0;
  const bracketX = rightX + boxW + 18;

  const validArrows = mapping.arrows.filter(
    (a) => leftIndexById.has(a.fromId) && rightIndexById.has(a.toId)
  );
  const accents = Array.from(
    new Set(
      validArrows.map((a, i) =>
        jciArrowAccent(a, mapping.rightItems[rightIndexById.get(a.toId) as number], i)
      )
    )
  );

  return (
    <svg
      viewBox={`0 0 940 ${svgHeight}`}
      className="mx-auto w-full min-w-[780px] max-w-[940px]"
      role="img"
      aria-label="Diagram Pemetaan Standar JCI Edisi ke-6 ke JCI Edisi ke-7 FMS 1 sampai 13"
    >
      <defs>
        <linearGradient id="jci-header-left" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="jci-header-right" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#003B73" />
          <stop offset="55%" stopColor="#005EB8" />
          <stop offset="100%" stopColor="#008E62" />
        </linearGradient>
        <linearGradient id="jci-bracket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0054A6" />
          <stop offset="100%" stopColor="#00A651" />
        </linearGradient>
        {accents.map((color) => (
          <marker
            key={color}
            id={`jci-arrow-${color.replace('#', '')}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={color} />
          </marker>
        ))}
      </defs>

      {/* Column Headers */}
      <rect x={leftX} y={10} width={boxW} height={38} rx={10} fill="url(#jci-header-left)" />
      <text
        x={leftX + boxW / 2}
        y={34}
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="#FFFFFF"
      >
        {mapping.leftTitle}
      </text>

      <rect x={rightX} y={10} width={boxW} height={38} rx={10} fill="url(#jci-header-right)" />
      <text
        x={rightX + boxW / 2}
        y={34}
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="#FFFFFF"
      >
        {mapping.rightTitle}
      </text>

      {/* Curved Mapping Arrows */}
      {validArrows.map((arrow, idx) => {
        const fromIdx = leftIndexById.get(arrow.fromId) as number;
        const toIdx = rightIndexById.get(arrow.toId) as number;
        const x1 = leftX + boxW + 4;
        const y1 = getCenterY(fromIdx);
        const x2 = rightX - 6;
        const y2 = getCenterY(toIdx);
        const midX = (x1 + x2) / 2;
        const color = jciArrowAccent(arrow, mapping.rightItems[toIdx], idx);
        return (
          <path
            key={`${arrow.fromId}-${arrow.toId}-${idx}`}
            d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
            fill="none"
            stroke={color}
            strokeWidth={2.2}
            strokeOpacity={0.85}
            markerEnd={`url(#jci-arrow-${color.replace('#', '')})`}
          />
        );
      })}

      {/* Left Boxes */}
      {mapping.leftItems.map((item, idx) => {
        const y = startY + idx * rowHeight;
        return (
          <g key={item.id}>
            <rect
              x={leftX}
              y={y}
              width={boxW}
              height={34}
              rx={8}
              fill={isDark ? '#0F172A' : '#FFFFFF'}
              stroke="#0284C7"
              strokeOpacity={0.55}
              strokeWidth={1.4}
            />
            <rect x={leftX} y={y} width={6} height={34} rx={3} fill="#0284C7" />
            <circle cx={leftX + 24} cy={y + 17} r={10} fill="#0284C7" />
            <text
              x={leftX + 24}
              y={y + 21}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {idx + 1}
            </text>
            <text
              x={leftX + 42}
              y={y + 21}
              fontSize="11.5"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              fill={isDark ? '#7DD3FC' : '#0369A1'}
            >
              {item.code}
            </text>
            <text
              x={leftX + 102}
              y={y + 21}
              fontSize="11.5"
              fontWeight="500"
              fill={isDark ? '#E2E8F0' : '#1E293B'}
            >
              {item.label}
            </text>
          </g>
        );
      })}

      {/* Right Boxes */}
      {mapping.rightItems.map((item, idx) => {
        const y = startY + idx * rowHeight;
        const isHvaProgram = Boolean(item.fmsId);
        const color =
          (item.fmsId ? HVA_FMS_META[item.fmsId]?.chartColor : undefined) ??
          JCI_ACCENT_PALETTE[idx % JCI_ACCENT_PALETTE.length];

        return (
          <g
            key={item.id}
            onClick={() => {
              if (item.fmsId) onSelectFms(item.fmsId);
            }}
            style={{ cursor: isHvaProgram ? 'pointer' : 'default' }}
          >
            <rect
              x={rightX}
              y={y}
              width={boxW}
              height={34}
              rx={8}
              fill={isDark ? '#111C33' : '#FFFFFF'}
              stroke={color}
              strokeWidth={isHvaProgram ? 1.8 : 1.2}
              strokeOpacity={isHvaProgram ? 1 : 0.6}
            />
            <rect x={rightX} y={y} width={boxW} height={34} rx={8} fill={color} opacity={isDark ? 0.16 : 0.08} />
            <rect x={rightX} y={y} width={6} height={34} rx={3} fill={color} />
            <circle cx={rightX + 24} cy={y + 17} r={10} fill={color} />
            <text
              x={rightX + 24}
              y={y + 21}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {idx + 1}
            </text>
            <text
              x={rightX + 42}
              y={y + 21}
              fontSize="11.5"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              fill={isDark ? '#F1F5F9' : '#0F172A'}
            >
              {item.code}
            </text>
            <text
              x={rightX + 102}
              y={y + 21}
              fontSize="11.5"
              fontWeight={isHvaProgram ? '600' : '500'}
              fill={isDark ? '#E2E8F0' : '#1E293B'}
            >
              {item.label}
            </text>
            {item.isNew && (
              <g>
                <rect x={rightX + boxW - 46} y={y + 8} width={38} height={18} rx={4} fill="#DC2626" />
                <text
                  x={rightX + boxW - 27}
                  y={y + 20.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  NEW
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Right Bracket: Cakupan HVA */}
      {hvaIndexes.length > 0 && (
        <>
          <path
            d={`M ${bracketX - 6} ${bracketTop} L ${bracketX + 6} ${bracketTop} L ${bracketX + 6} ${bracketBottom} L ${bracketX - 6} ${bracketBottom}`}
            fill="none"
            stroke="url(#jci-bracket)"
            strokeWidth="3"
          />
          <g transform={`translate(${bracketX + 20}, ${(bracketTop + bracketBottom) / 2})`}>
            <text x={0} y={-8} fontSize="12" fontWeight="800" fill={isDark ? '#38BDF8' : '#0054A6'}>
              {hvaIndexes.length} Programs
            </text>
            <text x={0} y={10} fontSize="10.5" fontWeight="600" fill={isDark ? '#94A3B8' : '#475569'}>
              Cakupan HVA
            </text>
            <text
              x={0}
              y={25}
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              fill={isDark ? '#94A3B8' : '#64748B'}
            >
              {mapping.rightItems[hvaIndexes[0]].code} – {mapping.rightItems[hvaIndexes[hvaIndexes.length - 1]].code}
            </text>
          </g>
        </>
      )}
    </svg>
  );
}

/** Daftar pasangan pemetaan gaya alur insiden (terbaca baik di HP). */
function JciMappingPairList({
  isDark,
  mapping,
  onSelectFms,
}: {
  isDark: boolean;
  mapping: JciMappingData;
  onSelectFms: (id: HvaFmsId) => void;
}) {
  const leftById = new Map(mapping.leftItems.map((i) => [i.id, i]));
  const rightById = new Map(mapping.rightItems.map((i) => [i.id, i]));
  const validArrows = mapping.arrows.filter(
    (a) => leftById.has(a.fromId) && rightById.has(a.toId)
  );
  const mappedLeftIds = new Set(validArrows.map((a) => a.fromId));
  const unmapped = mapping.leftItems.filter((i) => !mappedLeftIds.has(i.id));

  return (
    <div>
      <p
        className={`mb-2 text-xs font-bold uppercase tracking-wide ${
          isDark ? 'text-slate-400' : 'text-slate-500'
        }`}
      >
        Alur Pemetaan Program
      </p>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {validArrows.map((arrow, idx) => {
          const left = leftById.get(arrow.fromId) as JciMappingItem;
          const right = rightById.get(arrow.toId) as JciMappingItem;
          const color = jciArrowAccent(arrow, right, idx);
          return (
            <div
              key={`${arrow.fromId}-${arrow.toId}-${idx}`}
              className={`overflow-hidden rounded-xl border ${
                isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-white'
              }`}
              style={{ borderColor: `${color}66` }}
            >
              <div className="h-1.5 w-full" style={{ background: `linear-gradient(to right, #0284C7, ${color})` }} />
              <div className="flex items-center gap-2 px-3 py-2.5">
                <span
                  className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                  style={{ backgroundColor: '#0284C7' }}
                >
                  {left.code}
                </span>
                <span className={`min-w-0 flex-1 truncate text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`} title={left.label}>
                  {left.label}
                </span>
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${color}22`, color }}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
                <button
                  type="button"
                  disabled={!right.fmsId}
                  onClick={() => right.fmsId && onSelectFms(right.fmsId)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left disabled:cursor-default"
                  title={right.fmsId ? 'Buka tabel penilaian HVA' : right.label}
                >
                  <span
                    className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                    style={{ backgroundColor: color }}
                  >
                    {right.code}
                  </span>
                  <span className={`min-w-0 truncate text-xs font-semibold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                    {right.label}
                    {right.isNew && <span className="ml-1.5 rounded bg-red-600 px-1 py-px text-[9px] font-extrabold text-white">NEW</span>}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {unmapped.length > 0 && (
        <p className={`mt-2.5 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Belum terpetakan:{' '}
          {unmapped.map((i) => `${i.code} ${i.label}`).join('; ')}
        </p>
      )}
    </div>
  );
}

/** Editor isi pemetaan JCI: program kiri/kanan dan panah pemetaannya. */
function JciMappingEditor({
  isDark,
  draft,
  onChange,
}: {
  isDark: boolean;
  draft: JciMappingData;
  onChange: (next: JciMappingData) => void;
}) {
  const inputCls = `h-9 rounded-lg border px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0054A6] ${
    isDark
      ? 'border-slate-700 bg-slate-950 text-slate-100'
      : 'border-slate-300 bg-white text-slate-900'
  }`;
  const labelCls = `mb-1 block text-[11px] font-bold uppercase tracking-wide ${
    isDark ? 'text-slate-400' : 'text-slate-500'
  }`;
  const panelCls = `rounded-xl border p-3.5 ${
    isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/70'
  }`;

  const updateItem = (
    side: 'leftItems' | 'rightItems',
    id: string,
    patch: Partial<JciMappingItem>
  ) => {
    const nextItems = draft[side].map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onChange(
      side === 'leftItems'
        ? { ...draft, leftItems: nextItems }
        : { ...draft, rightItems: nextItems }
    );
  };

  const removeItem = (side: 'leftItems' | 'rightItems', id: string) => {
    const nextItems = draft[side].filter((item) => item.id !== id);
    const nextArrows = draft.arrows.filter(
      (a) => a.fromId !== id && a.toId !== id
    );
    onChange(
      side === 'leftItems'
        ? { ...draft, leftItems: nextItems, arrows: nextArrows }
        : { ...draft, rightItems: nextItems, arrows: nextArrows }
    );
  };

  const addItem = (side: 'leftItems' | 'rightItems') => {
    const n = draft[side].length + 1;
    const item: JciMappingItem = {
      id: `jci-${side === 'leftItems' ? 'l' : 'r'}-${Date.now()}-${n}`,
      code: `FMS ${n}`,
      label: 'Program Baru',
    };
    onChange({ ...draft, [side]: [...draft[side], item] });
  };

  const updateArrow = (idx: number, patch: Partial<JciMappingData['arrows'][number]>) => {
    onChange({
      ...draft,
      arrows: draft.arrows.map((a, i) => (i === idx ? { ...a, ...patch } : a)),
    });
  };

  const itemRow = (side: 'leftItems' | 'rightItems', item: JciMappingItem) => (
    <div key={item.id} className="flex flex-wrap items-center gap-2">
      <input
        value={item.code}
        onChange={(e) => updateItem(side, item.id, { code: e.target.value })}
        className={`${inputCls} w-24 shrink-0 font-mono font-bold`}
        aria-label="Kode program"
      />
      <input
        value={item.label}
        onChange={(e) => updateItem(side, item.id, { label: e.target.value })}
        className={`${inputCls} min-w-[140px] flex-1`}
        aria-label="Nama program"
      />
      {side === 'rightItems' && (
        <>
          <select
            value={item.fmsId ?? ''}
            onChange={(e) =>
              updateItem(side, item.id, {
                fmsId: e.target.value ? (e.target.value as HvaFmsId) : undefined,
              })
            }
            className={`${inputCls} w-36 shrink-0`}
            aria-label="Tautan tabel HVA"
          >
            <option value="">Tanpa tautan HVA</option>
            {HVA_FMS_ORDER.map((fmsId) => (
              <option key={fmsId} value={fmsId}>
                {HVA_FMS_META[fmsId].code} — {HVA_FMS_META[fmsId].shortName}
              </option>
            ))}
          </select>
          <label className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            <input
              type="checkbox"
              checked={Boolean(item.isNew)}
              onChange={(e) => updateItem(side, item.id, { isNew: e.target.checked })}
              className="h-3.5 w-3.5 accent-[#0054A6]"
            />
            NEW
          </label>
        </>
      )}
      <button
        type="button"
        onClick={() => removeItem(side, item.id)}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-300 text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
        aria-label={`Hapus program ${item.code}`}
        title="Hapus program"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className={labelCls}>Judul Sisi Kiri</label>
          <input
            value={draft.leftTitle}
            onChange={(e) => onChange({ ...draft, leftTitle: e.target.value })}
            className={`${inputCls} w-full`}
          />
        </div>
        <div>
          <label className={labelCls}>Judul Sisi Kanan</label>
          <input
            value={draft.rightTitle}
            onChange={(e) => onChange({ ...draft, rightTitle: e.target.value })}
            className={`${inputCls} w-full`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className={panelCls}>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
              Program {draft.leftTitle || 'Sisi Kiri'}
            </p>
            <button
              type="button"
              onClick={() => addItem('leftItems')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0284C7] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0369A1]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Program
            </button>
          </div>
          <div className="space-y-2">
            {draft.leftItems.map((item) => itemRow('leftItems', item))}
          </div>
        </div>

        <div className={panelCls}>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Program {draft.rightTitle || 'Sisi Kanan'}
            </p>
            <button
              type="button"
              onClick={() => addItem('rightItems')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#008E62] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#007052]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Program
            </button>
          </div>
          <div className="space-y-2">
            {draft.rightItems.map((item) => itemRow('rightItems', item))}
          </div>
        </div>
      </div>

      <div className={panelCls}>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            Panah Pemetaan
          </p>
          <button
            type="button"
            disabled={draft.leftItems.length === 0 || draft.rightItems.length === 0}
            onClick={() =>
              onChange({
                ...draft,
                arrows: [
                  ...draft.arrows,
                  {
                    fromId: draft.leftItems[0].id,
                    toId: draft.rightItems[0].id,
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[#0054A6] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#00448A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Panah
          </button>
        </div>
        <div className="space-y-2">
          {draft.arrows.map((arrow, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <select
                value={arrow.fromId}
                onChange={(e) => updateArrow(idx, { fromId: e.target.value })}
                className={`${inputCls} min-w-[160px] flex-1`}
                aria-label="Program asal panah"
              >
                {draft.leftItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.label}
                  </option>
                ))}
              </select>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#0054A6] dark:text-sky-400" />
              <select
                value={arrow.toId}
                onChange={(e) => updateArrow(idx, { toId: e.target.value })}
                className={`${inputCls} min-w-[160px] flex-1`}
                aria-label="Program tujuan panah"
              >
                {draft.rightItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    arrows: draft.arrows.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-300 text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                aria-label="Hapus panah pemetaan"
                title="Hapus panah"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {draft.arrows.length === 0 && (
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Belum ada panah pemetaan. Tambahkan panah untuk menghubungkan program
              sisi kiri ke sisi kanan.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
