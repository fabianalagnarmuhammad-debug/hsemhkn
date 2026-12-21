import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DataVerificationControl } from './DataVerificationControl';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  buildDataVerificationSheet,
  verificationExportFields,
} from '../utils/dataVerifications';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCountRecapSheet,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
  type ExportSheetData,
} from '../utils/exportAllData';
import { catalogFlow } from '../utils/exportFlows';
import {
  buildYearOptions,
  extractYear,
  filterByYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import { MonthSelect } from './YearMonthFilter';
import { matchesYearMonth } from '../utils/yearMonthFilter';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ClipboardPlus,
  FileSpreadsheet,
  Pencil,
  Plus,
  QrCode,
  Recycle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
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
  computeRowDaurUlangTotal,
  computeRowMasukTotal,
  computeRowOlahTotal,
  DAILY_LOGBOOK_FLOOR_PRESETS,
  derivePeriodLabelFromIso,
  DOMESTIC_WASTE_OFFICERS,
  DOMESTIC_WASTE_SOURCES,
  formatIsoToExcelDate,
  formatKgId,
  roundKg,
  sortPeriodLabelsChronologically,
} from '../data/domesticWasteSeed';
import type { DomesticWasteEntry, SessionUser } from '../types/hse';
import {
  addCustomTpsOfficer,
  getCombinedTpsQuickOfficers,
  loadCustomTpsOfficers,
  removeCustomTpsOfficer,
} from '../utils/domesticWasteOfficers';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { DomesticWasteExportModal } from './DomesticWasteExportModal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { TpsParafField } from './TpsInlineParafPad';
import { HseParafBadge, HseParafModal } from './HseParafModal';
import {
  hasHseParaf,
  hseParafExportValues,
  type HseParafPayload,
} from '../utils/hseLogbookParaf';
import { TpsQrPosterModal } from './TpsQrPosterModal';
import { TpsSubmissionsPanel } from './TpsSubmissionsPanel';

interface DomesticWasteWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  entries: DomesticWasteEntry[];
  onCreateEntry: (payload: Partial<DomesticWasteEntry>) => Promise<void>;
  onUpdateEntry: (id: string, payload: Partial<DomesticWasteEntry>) => Promise<void>;
  /** Paraf HSE pada entri logbook; payload null berarti paraf dihapus. */
  onParafEntry?: (id: string, payload: HseParafPayload | null) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onImportEntries: (entries: Partial<DomesticWasteEntry>[]) => Promise<number>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onOpenTpsScanMode?: () => void;
}

type WasteTab = 'logbook' | 'quick_entry' | 'analytics';
type EntryInputMode = 'sheet' | 'single';

interface WasteFormState {
  date: string;
  sumberSampah: string;
  customSumber: string;
  kardusKg: string;
  botolKg: string;
  kertasKg: string;
  daurUlangLainnyaKg: string;
  residuKg: string;
  mudahTeruraiKg: string;
  petugas: string;
  olahDaurUlangKg: string;
  olahResiduKg: string;
  olahMudahTeruraiKg: string;
  penanggungJawabTps: string;
}

// ===== Draf otomatis sampah domestik (localStorage) =====
// Baris draf harian lembar multi-lantai dan formulir input 1 baris cepat
// disimpan setiap perubahan agar baris yang belum tersimpan (termasuk
// baris tambahan buatan petugas) dapat dilanjutkan persis seperti
// terakhir bila halaman tertutup di tengah pengisian.
const DOMESTIC_WASTE_DRAFT_KEY = 'mhkn_hse_sampah_domestik_draft_v1';

interface DomesticWasteDraftData {
  entryInputMode: EntryInputMode;
  sheetDate: string;
  sheetPetugas: string;
  sheetParaf: string;
  showProcessingCols: boolean;
  dailyRows: DailySheetRow[];
  quickForm: WasteFormState;
  quickParaf: string;
}

function createPristineDomesticWasteDraft(): DomesticWasteDraftData {
  return {
    entryInputMode: 'sheet',
    sheetDate: getTodayIso(),
    sheetPetugas: '',
    sheetParaf: '',
    showProcessingCols: false,
    dailyRows: createInitialDailySheetRows(),
    quickForm: createEmptyWasteForm(''),
    quickParaf: '',
  };
}

function slimDomesticWasteDraft(data: DomesticWasteDraftData): DomesticWasteDraftData {
  // Paraf petugas adalah gambar goresan (data URL) dan paling besar;
  // bila penyimpanan penuh, draf disimpan tanpa paraf.
  return { ...data, sheetParaf: '', quickParaf: '' };
}

interface DailySheetRow {
  rowKey: string;
  sumberSampah: string;
  kardusKg: string;
  botolKg: string;
  kertasKg: string;
  daurUlangLainnyaKg: string;
  residuKg: string;
  mudahTeruraiKg: string;
  olahDaurUlangKg: string;
  olahResiduKg: string;
  olahMudahTeruraiKg: string;
}

const EXCEL_MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  ags: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseInputKg(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return roundKg(num);
}

function createInitialDailySheetRows(): DailySheetRow[] {
  return DAILY_LOGBOOK_FLOOR_PRESETS.map((sumber, idx) => ({
    rowKey: `preset-${idx}-${sumber}`,
    sumberSampah: sumber,
    kardusKg: '',
    botolKg: '',
    kertasKg: '',
    daurUlangLainnyaKg: '',
    residuKg: '',
    mudahTeruraiKg: '',
    olahDaurUlangKg: '',
    olahResiduKg: '',
    olahMudahTeruraiKg: '',
  }));
}

function rowHasAnyWeight(row: DailySheetRow): boolean {
  return [
    row.kardusKg,
    row.botolKg,
    row.kertasKg,
    row.daurUlangLainnyaKg,
    row.residuKg,
    row.mudahTeruraiKg,
    row.olahDaurUlangKg,
    row.olahResiduKg,
    row.olahMudahTeruraiKg,
  ].some((v) => parseInputKg(v) !== null);
}

function computeDailyRowTotalMasuk(row: DailySheetRow): number {
  return roundKg(
    (parseInputKg(row.kardusKg) ?? 0) +
      (parseInputKg(row.botolKg) ?? 0) +
      (parseInputKg(row.kertasKg) ?? 0) +
      (parseInputKg(row.daurUlangLainnyaKg) ?? 0) +
      (parseInputKg(row.residuKg) ?? 0) +
      (parseInputKg(row.mudahTeruraiKg) ?? 0)
  );
}

function parseExcelDateCell(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return getTodayIso();

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const dmyText = str.match(/^(\d{1,2})[\s/-]+([A-Za-z]+)[\s/-]+(\d{2,4})$/);
  if (dmyText) {
    const d = Number(dmyText[1]);
    const mon = EXCEL_MONTH_MAP[dmyText[2].toLowerCase()];
    let y = Number(dmyText[3]);
    if (y < 100) y += 2000;
    if (mon !== undefined) {
      return `${y}-${String(mon + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const dmyNum = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmyNum) {
    const d = Number(dmyNum[1]);
    const m = Number(dmyNum[2]);
    let y = Number(dmyNum[3]);
    if (y < 100) y += 2000;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return getTodayIso();
}

function parseExcelToDomesticWaste(
  rows: unknown[][],
  sheetName: string
): Partial<DomesticWasteEntry>[] {
  if (/^REKAP\b/i.test(sheetName.trim())) {
    return [];
  }

  let sheetPeriod = sheetName.replace(/^DOMESTIK\s*/i, '').trim().toUpperCase();
  let penanggungJawab = 'Unit Lingkungan (HSE)';

  let dataStartIdx = -1;
  // Official Screenshot 3 format has Col K (index 10) as narrow 'S' separator and Pengolahan in cols L-N (indices 11-13)
  let olahStartCol = 10;

  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const joined = row.map((c) => String(c ?? '').trim()).join(' ');
    const upperCells = row.map((c) => String(c ?? '').trim().toUpperCase());

    if (joined.toUpperCase().includes('BULAN DAN TAHUN')) {
      const candidate = row
        .slice(1)
        .map((c) => String(c ?? '').replace(/^:\s*/, '').trim())
        .find((c) => c && !c.toUpperCase().includes('BULAN'));
      if (candidate && !sheetPeriod) {
        sheetPeriod = candidate.toUpperCase();
      }
    }
    if (joined.toUpperCase().includes('PENANGGUNG JAWAB')) {
      const candidate = row
        .slice(1)
        .map((c) => String(c ?? '').replace(/^:\s*/, '').trim())
        .find((c) => c && !c.toUpperCase().includes('PENANGGUNG'));
      if (candidate) penanggungJawab = candidate;
    }

    if (upperCells[10] === 'S' && joined.toUpperCase().includes('PENGOLAHAN')) {
      olahStartCol = 11;
    }
    if (upperCells[11] === '(K)') {
      olahStartCol = 11;
    }

    if (
      (upperCells[0] === '(A)' && upperCells[1] === '(B)') ||
      (upperCells.includes('KARDUS') && upperCells.includes('BOTOL'))
    ) {
      dataStartIdx = i + 1;
    }
  }

  if (dataStartIdx === -1) {
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
      const row = rows[i];
      if (!Array.isArray(row)) continue;
      if (row.some((c) => String(c ?? '').toUpperCase().includes('SUMBER SAMPAH'))) {
        dataStartIdx = i + 3;
        break;
      }
    }
  }

  if (dataStartIdx === -1) return [];

  const parsed: Partial<DomesticWasteEntry>[] = [];
  for (let r = dataStartIdx; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const colA = String(row[0] ?? '').trim().toUpperCase();
    const colC = String(row[2] ?? '').trim().toUpperCase();
    if (
      colA === '(A)' ||
      colA === 'NO' ||
      colA.includes('TOTAL') ||
      colA.includes('JUMLAH') ||
      colC.includes('TOTAL SAMPAH')
    ) {
      continue;
    }

    const rawDate = row[1];
    const sumber = String(row[2] ?? '').trim();
    if (!sumber) continue;

    const kardusKg = parseInputKg(String(row[3] ?? ''));
    const botolKg = parseInputKg(String(row[4] ?? ''));
    const kertasKg = parseInputKg(String(row[5] ?? ''));
    const daurUlangLainnyaKg = parseInputKg(String(row[6] ?? ''));
    const residuKg = parseInputKg(String(row[7] ?? ''));
    const mudahTeruraiKg = parseInputKg(String(row[8] ?? ''));
    const petugas = String(row[9] ?? '').trim() || 'Firdaus';
    const olahDaurUlangKg = parseInputKg(String(row[olahStartCol] ?? ''));
    const olahResiduKg = parseInputKg(String(row[olahStartCol + 1] ?? ''));
    const olahMudahTeruraiKg = parseInputKg(String(row[olahStartCol + 2] ?? ''));

    const hasWeight = [
      kardusKg,
      botolKg,
      kertasKg,
      daurUlangLainnyaKg,
      residuKg,
      mudahTeruraiKg,
      olahDaurUlangKg,
      olahResiduKg,
      olahMudahTeruraiKg,
    ].some((v) => v !== null);
    if (!hasWeight) continue;

    const isoDate = parseExcelDateCell(rawDate);
    const derivedPeriod = derivePeriodLabelFromIso(isoDate);
    const periodLabel =
      sheetPeriod && /[A-Z]+\s+\d{4}/.test(sheetPeriod) ? sheetPeriod : derivedPeriod;

    parsed.push({
      date: isoDate,
      dateLabel: formatIsoToExcelDate(isoDate),
      periodLabel,
      sumberSampah: sumber,
      kardusKg,
      botolKg,
      kertasKg,
      daurUlangLainnyaKg,
      residuKg,
      mudahTeruraiKg,
      petugas,
      olahDaurUlangKg,
      olahResiduKg,
      olahMudahTeruraiKg,
      penanggungJawabTps: penanggungJawab,
    });
  }

  return parsed;
}

function createEmptyWasteForm(defaultPetugas: string, defaultDate?: string): WasteFormState {
  return {
    date: defaultDate || getTodayIso(),
    sumberSampah: 'Lantai 9',
    customSumber: '',
    kardusKg: '',
    botolKg: '',
    kertasKg: '',
    daurUlangLainnyaKg: '',
    residuKg: '',
    mudahTeruraiKg: '',
    petugas: defaultPetugas,
    olahDaurUlangKg: '',
    olahResiduKg: '',
    olahMudahTeruraiKg: '',
    penanggungJawabTps: 'Unit Lingkungan (HSE)',
  };
}

export function DomesticWasteWorkspace({
  user,
  theme,
  customLogoUrl,
  entries,
  onCreateEntry,
  onUpdateEntry,
  onParafEntry,
  onDeleteEntry,
  onImportEntries,
  onOpenPrintReport,
  onOpenTpsScanMode,
}: DomesticWasteWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WasteTab>('logbook');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [entryInputMode, setEntryInputMode] = useState<EntryInputMode>('sheet');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('LATEST');
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const [monthFilter, setMonthFilter] = useState<string>('SEMUA');
  const [selectedSource, setSelectedSource] = useState<string>('ALL');
  const [selectedOfficer, setSelectedOfficer] = useState<string>('ALL');
  const [parafFilter, setParafFilter] = useState<'ALL' | 'signed' | 'unsigned'>('ALL');
  const [parafTarget, setParafTarget] = useState<DomesticWasteEntry | null>(null);
  const [savingParaf, setSavingParaf] = useState(false);
  const canParafHse = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const [searchQuery, setSearchQuery] = useState('');
  const [penanggungJawabTps, setPenanggungJawabTps] = useState('Unit Lingkungan (HSE)');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const defaultOfficer = user.name.split(' ')[0] || 'Haikal';

  // Self-add custom officer quick-pick state (persisted in localStorage)
  const [customOfficers, setCustomOfficers] = useState<string[]>(() => loadCustomTpsOfficers());
  const [addingOfficer, setAddingOfficer] = useState(false);
  const [newOfficerDraft, setNewOfficerDraft] = useState('');

  // Paperless Multi-Floor Daily Sheet State (replaces paper form)
  const [sheetDate, setSheetDate] = useState<string>(() => getTodayIso());
  const [sheetPetugas, setSheetPetugas] = useState<string>('');
  const [sheetParaf, setSheetParaf] = useState<string>('');
  const [showProcessingCols, setShowProcessingCols] = useState<boolean>(false);
  const [dailyRows, setDailyRows] = useState<DailySheetRow[]>(() =>
    createInitialDailySheetRows()
  );
  const [sheetSaving, setSheetSaving] = useState(false);
  const [sheetFeedback, setSheetFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Single-row Quick Entry form state
  const [quickForm, setQuickForm] = useState<WasteFormState>(() =>
    createEmptyWasteForm('')
  );
  const [quickParaf, setQuickParaf] = useState<string>('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingEntry, setEditingEntry] = useState<DomesticWasteEntry | null>(null);
  const [modalForm, setModalForm] = useState<WasteFormState>(() =>
    createEmptyWasteForm(defaultOfficer)
  );
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Draf otomatis pencatatan harian sampah domestik berjalan
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<DomesticWasteDraftData> | null>(
    () => readFormDraft<DomesticWasteDraftData>(DOMESTIC_WASTE_DRAFT_KEY)
  );
  const [draftBannerVisible, setDraftBannerVisible] = useState<boolean>(
    () => readFormDraft<DomesticWasteDraftData>(DOMESTIC_WASTE_DRAFT_KEY) !== null
  );
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState<string>(() =>
    JSON.stringify(createPristineDomesticWasteDraft())
  );

  // Excel import & export feedback state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [bannerFeedback, setBannerFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const isDark = theme === 'dark';
  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';
  const logoSrc =
    customLogoUrl ||
    (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);

  // Ganti tahun -> kembali ke periode terbaru pada tahun tersebut.
  useEffect(() => {
    setSelectedPeriod('LATEST');
  }, [yearFilter]);

  const availableYears = useMemo(
    () => buildYearOptions(entries.map((e) => extractYear(e.date) ?? extractYear(e.periodLabel))),
    [entries]
  );

  const yearScopedEntries = useMemo(
    () => filterByYear(entries, yearFilter, (e) => extractYear(e.date) ?? extractYear(e.periodLabel)),
    [entries, yearFilter]
  );

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    for (const e of yearScopedEntries) {
      if (e.periodLabel) set.add(e.periodLabel);
    }
    return sortPeriodLabelsChronologically(Array.from(set));
  }, [yearScopedEntries]);

  const effectivePeriod =
    selectedPeriod === 'LATEST'
      ? availablePeriods[availablePeriods.length - 1] ?? 'DESEMBER 2026'
      : selectedPeriod === 'ALL'
        ? availablePeriods.length === 1
          ? availablePeriods[0]
          : 'ALL'
        : selectedPeriod;

  const availableSources = useMemo(() => {
    const set = new Set<string>(DOMESTIC_WASTE_SOURCES);
    for (const e of entries) set.add(e.sumberSampah);
    return Array.from(set);
  }, [entries]);

  const quickOfficerButtons = useMemo(
    () => getCombinedTpsQuickOfficers(customOfficers),
    [customOfficers]
  );

  const availableOfficers = useMemo(() => {
    const set = new Set<string>(DOMESTIC_WASTE_OFFICERS);
    for (const c of customOfficers) set.add(c);
    if (defaultOfficer) set.add(defaultOfficer);
    for (const e of entries) {
      if (e.petugas) set.add(e.petugas);
    }
    return Array.from(set);
  }, [entries, defaultOfficer, customOfficers]);

  const handleExportAllData = async (format: ExportFormat) => {
    const scoped = [...yearScopedEntries].sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no);
    const entryRow = (e: DomesticWasteEntry) => ({
      no: e.no,
      periode: e.periodLabel,
      tanggal: e.date,
      tanggalLabel: e.dateLabel,
      sumberSampah: e.sumberSampah,
      kardusKg: e.kardusKg,
      botolKg: e.botolKg,
      kertasKg: e.kertasKg,
      daurUlangLainnyaKg: e.daurUlangLainnyaKg,
      totalDaurUlangKg: roundKg(computeRowDaurUlangTotal(e)),
      residuKg: e.residuKg,
      mudahTeruraiKg: e.mudahTeruraiKg,
      totalMasukKg: roundKg(computeRowMasukTotal(e)),
      olahDaurUlangKg: e.olahDaurUlangKg,
      olahResiduKg: e.olahResiduKg,
      olahMudahTeruraiKg: e.olahMudahTeruraiKg,
      totalOlahKg: roundKg(computeRowOlahTotal(e)),
      petugas: e.petugas,
      ...hseParafExportValues(e),
      namaPerusahaan: e.namaPerusahaan ?? '',
      penanggungJawabTps: e.penanggungJawabTps ?? '',
      ...verificationExportFields('domestic-waste', e.id),
      id: e.id,
    });
    const periods = sortPeriodLabelsChronologically(Array.from(new Set(scoped.map((e) => e.periodLabel))));
    const sumBy = (list: DomesticWasteEntry[], fn: (e: DomesticWasteEntry) => number) =>
      roundKg(list.reduce((s, e) => s + fn(e), 0));
    const domesticVerificationSheet = buildDataVerificationSheet('domestic-waste', (id) => {
      const found = scoped.find((e) => e.id === id);
      return found ? `${found.dateLabel} · ${found.sumberSampah}` : id;
    });
    const sheets: ExportSheetData[] = [
      objectsToSheet('Data Sampah Domestik', scoped.map(entryRow) as unknown as Record<string, unknown>[]),
      ...periods.map((period) =>
        objectsToSheet(period, scoped.filter((e) => e.periodLabel === period).map(entryRow) as unknown as Record<string, unknown>[])
      ),
      {
        name: 'Rekap Bulanan',
        headers: ['Periode', 'Jumlah Baris', 'Kardus (kg)', 'Botol (kg)', 'Kertas (kg)', 'Daur Ulang Lainnya (kg)', 'Total Daur Ulang (kg)', 'Residu (kg)', 'Mudah Terurai (kg)', 'Total Masuk (kg)', 'Olah Daur Ulang (kg)', 'Olah Residu (kg)', 'Olah Mudah Terurai (kg)', 'Total Olah (kg)'],
        rows: periods.map((period) => {
          const list = scoped.filter((e) => e.periodLabel === period);
          return [
            period, list.length,
            sumBy(list, (e) => e.kardusKg ?? 0), sumBy(list, (e) => e.botolKg ?? 0),
            sumBy(list, (e) => e.kertasKg ?? 0), sumBy(list, (e) => e.daurUlangLainnyaKg ?? 0),
            sumBy(list, (e) => computeRowDaurUlangTotal(e)), sumBy(list, (e) => e.residuKg ?? 0),
            sumBy(list, (e) => e.mudahTeruraiKg ?? 0), sumBy(list, (e) => computeRowMasukTotal(e)),
            sumBy(list, (e) => e.olahDaurUlangKg ?? 0), sumBy(list, (e) => e.olahResiduKg ?? 0),
            sumBy(list, (e) => e.olahMudahTeruraiKg ?? 0), sumBy(list, (e) => computeRowOlahTotal(e)),
          ];
        }),
      },
      ...(domesticVerificationSheet ? [domesticVerificationSheet] : []),
      buildCountRecapSheet('Rekapitulasi', scoped, [
        { label: 'Per Sumber Sampah', keyFn: (e) => e.sumberSampah },
        { label: 'Per Periode', keyFn: (e) => e.periodLabel },
        { label: 'Per Petugas', keyFn: (e) => e.petugas },
        { label: 'Per Status Paraf HSE', keyFn: (e) => (hasHseParaf(e) ? 'Terparaf HSE' : 'Belum diparaf HSE') },
        { label: 'Per Penandatangan HSE', keyFn: (e) => e.hseParafName?.trim() || '(belum diparaf)' },
      ], [
        ['Baris terparaf HSE', scoped.filter((e) => hasHseParaf(e)).length],
        ['Baris belum diparaf HSE', scoped.filter((e) => !hasHseParaf(e)).length],
        ['Total masuk (kg)', sumBy(scoped, (e) => computeRowMasukTotal(e))],
        ['Total daur ulang (kg)', sumBy(scoped, (e) => computeRowDaurUlangTotal(e))],
        ['Total pengolahan (kg)', sumBy(scoped, (e) => computeRowOlahTotal(e))],
        ['Persentase daur ulang', (() => { const tm = sumBy(scoped, (e) => computeRowMasukTotal(e)); return tm > 0 ? `${Math.round((sumBy(scoped, (e) => computeRowDaurUlangTotal(e)) / tm) * 100)}%` : '0%'; })()],
      ]),
    ];
    await downloadExportWorkbook({
      flows: catalogFlow('ling_sampah_domestik'),
      title: 'Export Semua Data - Sampah Domestik (Log Book TPS)',
      slug: 'sampah-domestik',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets,
    }, format);
  };

  const handleAddQuickOfficer = (target: 'sheet' | 'single') => {
    const { customOfficers: nextList, addedName } = addCustomTpsOfficer(newOfficerDraft);
    if (!addedName) return;
    setCustomOfficers(nextList);
    if (target === 'sheet') {
      setSheetPetugas(addedName);
    } else {
      setQuickForm((f) => ({ ...f, petugas: addedName }));
    }
    setNewOfficerDraft('');
    setAddingOfficer(false);
  };

  const handleRemoveQuickOfficer = (name: string) => {
    setCustomOfficers(removeCustomTpsOfficer(name));
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...yearScopedEntries]
      .filter((e) => {
        if (effectivePeriod !== 'ALL' && e.periodLabel !== effectivePeriod) return false;
        if (selectedSource !== 'ALL' && e.sumberSampah !== selectedSource) return false;
        if (selectedOfficer !== 'ALL' && e.petugas !== selectedOfficer) return false;
        if (parafFilter === 'signed' && !hasHseParaf(e)) return false;
        if (parafFilter === 'unsigned' && hasHseParaf(e)) return false;
        if (q) {
          const hay =
            `${e.dateLabel} ${e.date} ${e.sumberSampah} ${e.petugas} ${e.periodLabel} ${e.hseParafName ?? ''} ${e.hseParafTitle ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.no - b.no;
      });
  }, [yearScopedEntries, effectivePeriod, selectedSource, selectedOfficer, parafFilter, searchQuery]);

  // Saringan bulan hanya mempersempit daftar yang dirender; statistik
  // (totals/rekap) dan ekspor tetap mengikuti yearFilter seperti semula.
  const displayedEntries = useMemo(
    () =>
      filteredEntries.filter((e) =>
        matchesYearMonth(e.date || e.periodLabel, 'SEMUA', monthFilter)
      ),
    [filteredEntries, monthFilter]
  );

  const parafCounts = useMemo(() => {
    const scoped = yearScopedEntries.filter(
      (e) => effectivePeriod === 'ALL' || e.periodLabel === effectivePeriod
    );
    return {
      signed: scoped.filter((e) => hasHseParaf(e)).length,
      total: scoped.length,
    };
  }, [yearScopedEntries, effectivePeriod]);

  // Entries already recorded for the selected daily sheet date
  const entriesForSheetDate = useMemo(() => {
    return entries
      .filter((e) => e.date === sheetDate)
      .sort((a, b) => a.no - b.no);
  }, [entries, sheetDate]);

  // Live totals for the multi-floor daily sheet
  const dailySheetSummary = useMemo(() => {
    let filledCount = 0;
    let kardus = 0;
    let botol = 0;
    let kertas = 0;
    let lainnya = 0;
    let residu = 0;
    let mudahTerurai = 0;
    let olahDU = 0;
    let olahRes = 0;
    let olahMT = 0;

    for (const row of dailyRows) {
      if (rowHasAnyWeight(row) && row.sumberSampah.trim()) {
        filledCount += 1;
      }
      kardus += parseInputKg(row.kardusKg) ?? 0;
      botol += parseInputKg(row.botolKg) ?? 0;
      kertas += parseInputKg(row.kertasKg) ?? 0;
      lainnya += parseInputKg(row.daurUlangLainnyaKg) ?? 0;
      residu += parseInputKg(row.residuKg) ?? 0;
      mudahTerurai += parseInputKg(row.mudahTeruraiKg) ?? 0;
      olahDU += parseInputKg(row.olahDaurUlangKg) ?? 0;
      olahRes += parseInputKg(row.olahResiduKg) ?? 0;
      olahMT += parseInputKg(row.olahMudahTeruraiKg) ?? 0;
    }

    return {
      filledCount,
      kardus: roundKg(kardus),
      botol: roundKg(botol),
      kertas: roundKg(kertas),
      lainnya: roundKg(lainnya),
      residu: roundKg(residu),
      mudahTerurai: roundKg(mudahTerurai),
      totalMasuk: roundKg(kardus + botol + kertas + lainnya + residu + mudahTerurai),
      olahDU: roundKg(olahDU),
      olahRes: roundKg(olahRes),
      olahMT: roundKg(olahMT),
    };
  }, [dailyRows]);

  const totals = useMemo(() => {
    let kardus = 0;
    let botol = 0;
    let kertas = 0;
    let lainnya = 0;
    let residu = 0;
    let mudahTerurai = 0;
    let olahDaurUlang = 0;
    let olahResidu = 0;
    let olahMudahTerurai = 0;

    for (const e of filteredEntries) {
      kardus += e.kardusKg ?? 0;
      botol += e.botolKg ?? 0;
      kertas += e.kertasKg ?? 0;
      lainnya += e.daurUlangLainnyaKg ?? 0;
      residu += e.residuKg ?? 0;
      mudahTerurai += e.mudahTeruraiKg ?? 0;
      olahDaurUlang += e.olahDaurUlangKg ?? 0;
      olahResidu += e.olahResiduKg ?? 0;
      olahMudahTerurai += e.olahMudahTeruraiKg ?? 0;
    }

    const daurUlang = roundKg(kardus + botol + kertas + lainnya);
    const totalMasuk = roundKg(daurUlang + residu + mudahTerurai);
    const totalOlah = roundKg(olahDaurUlang + olahResidu + olahMudahTerurai);
    const recyclePct = totalMasuk > 0 ? Math.round((daurUlang / totalMasuk) * 1000) / 10 : 0;

    return {
      kardus: roundKg(kardus),
      botol: roundKg(botol),
      kertas: roundKg(kertas),
      lainnya: roundKg(lainnya),
      daurUlang,
      residu: roundKg(residu),
      mudahTerurai: roundKg(mudahTerurai),
      totalMasuk,
      olahDaurUlang: roundKg(olahDaurUlang),
      olahResidu: roundKg(olahResidu),
      olahMudahTerurai: roundKg(olahMudahTerurai),
      totalOlah,
      recyclePct,
    };
  }, [filteredEntries]);

  const sourceRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        sumber: string;
        count: number;
        daurUlang: number;
        residu: number;
        mudahTerurai: number;
        totalMasuk: number;
        totalOlah: number;
      }
    >();

    for (const e of filteredEntries) {
      const du = computeRowDaurUlangTotal(e);
      const res = e.residuKg ?? 0;
      const mt = e.mudahTeruraiKg ?? 0;
      const tm = computeRowMasukTotal(e);
      const to = computeRowOlahTotal(e);
      const cur = map.get(e.sumberSampah);
      if (cur) {
        cur.count += 1;
        cur.daurUlang = roundKg(cur.daurUlang + du);
        cur.residu = roundKg(cur.residu + res);
        cur.mudahTerurai = roundKg(cur.mudahTerurai + mt);
        cur.totalMasuk = roundKg(cur.totalMasuk + tm);
        cur.totalOlah = roundKg(cur.totalOlah + to);
      } else {
        map.set(e.sumberSampah, {
          sumber: e.sumberSampah,
          count: 1,
          daurUlang: du,
          residu: roundKg(res),
          mudahTerurai: roundKg(mt),
          totalMasuk: tm,
          totalOlah: to,
        });
      }
    }

    const orderRank = new Map(DOMESTIC_WASTE_SOURCES.map((s, i) => [s, i]));
    return Array.from(map.values()).sort((a, b) => {
      const ra = orderRank.get(a.sumber) ?? 99;
      const rb = orderRank.get(b.sumber) ?? 99;
      if (ra !== rb) return ra - rb;
      return b.totalMasuk - a.totalMasuk;
    });
  }, [filteredEntries]);

  const compositionChartData = useMemo(
    () => [
      { label: 'Kardus', kg: totals.kardus, color: '#00A651' },
      { label: 'Botol', kg: totals.botol, color: '#10B981' },
      { label: 'Kertas', kg: totals.kertas, color: '#0284C7' },
      { label: 'Daur Ulang Lain', kg: totals.lainnya, color: '#0EA5E9' },
      { label: 'Residu', kg: totals.residu, color: '#0054A6' },
      { label: 'Mudah Terurai', kg: totals.mudahTerurai, color: '#003B73' },
    ],
    [totals]
  );

  const officerRecap = useMemo(() => {
    const map = new Map<string, { petugas: string; entries: number; totalKg: number }>();
    for (const e of filteredEntries) {
      const name = e.petugas || 'Tanpa Nama';
      const kg = computeRowMasukTotal(e);
      const cur = map.get(name);
      if (cur) {
        cur.entries += 1;
        cur.totalKg = roundKg(cur.totalKg + kg);
      } else {
        map.set(name, { petugas: name, entries: 1, totalKg: kg });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.entries - a.entries);
  }, [filteredEntries]);

  // ===== Draf otomatis pencatatan harian sampah domestik =====
  const buildDraft = (): DomesticWasteDraftData => ({
    entryInputMode,
    sheetDate,
    sheetPetugas,
    sheetParaf,
    showProcessingCols,
    dailyRows,
    quickForm,
    quickParaf,
  });
  const draftFingerprint = useMemo(
    () => JSON.stringify(buildDraft()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      entryInputMode,
      sheetDate,
      sheetPetugas,
      sheetParaf,
      showProcessingCols,
      dailyRows,
      quickForm,
      quickParaf,
    ]
  );
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<DomesticWasteDraftData>({
    key: DOMESTIC_WASTE_DRAFT_KEY,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: activeTab === 'quick_entry' && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft,
    slim: slimDomesticWasteDraft,
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({ savedAt, photosDropped, data: buildDraft() }),
  });

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setEntryInputMode(draft.entryInputMode);
    setSheetDate(draft.sheetDate);
    setSheetPetugas(draft.sheetPetugas);
    setSheetParaf(draft.sheetParaf);
    setShowProcessingCols(draft.showProcessingCols);
    setDailyRows(draft.dailyRows);
    setQuickForm(draft.quickForm);
    setQuickParaf(draft.quickParaf);
    setInitialFingerprint(JSON.stringify(draft));
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setSheetFeedback(null);
    setQuickFeedback(null);
  };

  const discardDraft = () => {
    clearFormDraft(DOMESTIC_WASTE_DRAFT_KEY);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  // Setelah simpan berhasil: draf terhapus dan keadaan sesudah simpan
  // menjadi titik awal baru agar isian tersisa tidak dianggap draf.
  const finishDraftAfterSave = (nextState: DomesticWasteDraftData) => {
    clearFormDraft(DOMESTIC_WASTE_DRAFT_KEY);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setInitialFingerprint(JSON.stringify(nextState));
    resetDraftTouched();
  };

  const openEditModal = (entry: DomesticWasteEntry) => {
    const isPreset = DOMESTIC_WASTE_SOURCES.includes(entry.sumberSampah);
    setEditingEntry(entry);
    setModalForm({
      date: entry.date,
      sumberSampah: isPreset ? entry.sumberSampah : '__CUSTOM__',
      customSumber: isPreset ? '' : entry.sumberSampah,
      kardusKg: formatKgId(entry.kardusKg),
      botolKg: formatKgId(entry.botolKg),
      kertasKg: formatKgId(entry.kertasKg),
      daurUlangLainnyaKg: formatKgId(entry.daurUlangLainnyaKg),
      residuKg: formatKgId(entry.residuKg),
      mudahTeruraiKg: formatKgId(entry.mudahTeruraiKg),
      petugas: entry.petugas,
      olahDaurUlangKg: formatKgId(entry.olahDaurUlangKg),
      olahResiduKg: formatKgId(entry.olahResiduKg),
      olahMudahTeruraiKg: formatKgId(entry.olahMudahTeruraiKg),
      penanggungJawabTps: entry.penanggungJawabTps || penanggungJawabTps,
    });
    setModalError(null);
    setModalMode('edit');
  };

  const buildPayloadFromForm = (form: WasteFormState): Partial<DomesticWasteEntry> => {
    const sumber =
      form.sumberSampah === '__CUSTOM__'
        ? form.customSumber.trim()
        : form.sumberSampah.trim();
    return {
      date: form.date,
      dateLabel: formatIsoToExcelDate(form.date),
      periodLabel: derivePeriodLabelFromIso(form.date),
      sumberSampah: sumber,
      kardusKg: parseInputKg(form.kardusKg),
      botolKg: parseInputKg(form.botolKg),
      kertasKg: parseInputKg(form.kertasKg),
      daurUlangLainnyaKg: parseInputKg(form.daurUlangLainnyaKg),
      residuKg: parseInputKg(form.residuKg),
      mudahTeruraiKg: parseInputKg(form.mudahTeruraiKg),
      petugas: form.petugas.trim() || defaultOfficer,
      olahDaurUlangKg: parseInputKg(form.olahDaurUlangKg),
      olahResiduKg: parseInputKg(form.olahResiduKg),
      olahMudahTeruraiKg: parseInputKg(form.olahMudahTeruraiKg),
      penanggungJawabTps: form.penanggungJawabTps.trim() || penanggungJawabTps,
    };
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const payload = buildPayloadFromForm(modalForm);
    if (!payload.sumberSampah) {
      setModalError('Sumber Sampah wajib diisi.');
      return;
    }
    const hasAnyWeight = [
      payload.kardusKg,
      payload.botolKg,
      payload.kertasKg,
      payload.daurUlangLainnyaKg,
      payload.residuKg,
      payload.mudahTeruraiKg,
      payload.olahDaurUlangKg,
      payload.olahResiduKg,
      payload.olahMudahTeruraiKg,
    ].some((v) => v !== null && v !== undefined);
    if (!hasAnyWeight) {
      setModalError('Isi minimal satu kolom berat sampah (Kg) lebih dari 0.');
      return;
    }

    setModalSaving(true);
    try {
      if (modalMode === 'create') {
        await onCreateEntry(payload);
      } else if (editingEntry) {
        await onUpdateEntry(editingEntry.id, payload);
      }
      setModalMode('closed');
      setEditingEntry(null);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Gagal menyimpan pencatatan sampah.'
      );
    } finally {
      setModalSaving(false);
    }
  };

  // Paraf HSE pada entri logbook (setelah petugas selesai menginput)
  const handleSaveParaf = async (payload: HseParafPayload) => {
    if (!parafTarget) return;
    setSavingParaf(true);
    try {
      if (onParafEntry) {
        await onParafEntry(parafTarget.id, payload);
      } else {
        await onUpdateEntry(parafTarget.id, payload);
      }
      setBannerFeedback({
        type: 'ok',
        text: `Paraf HSE tersimpan untuk ${parafTarget.dateLabel} · ${parafTarget.sumberSampah} oleh ${payload.hseParafName} — ${payload.hseParafTitle}.`,
      });
      setParafTarget(null);
    } finally {
      setSavingParaf(false);
    }
  };

  const handleRemoveParaf = async () => {
    if (!parafTarget) return;
    setSavingParaf(true);
    try {
      if (onParafEntry) {
        await onParafEntry(parafTarget.id, null);
      } else {
        await onUpdateEntry(parafTarget.id, {
          hseParaf: '',
          hseParafName: '',
          hseParafTitle: '',
          hseParafAt: '',
        });
      }
      setBannerFeedback({
        type: 'ok',
        text: `Paraf HSE dihapus dari ${parafTarget.dateLabel} · ${parafTarget.sumberSampah}. Entri kembali berstatus Belum diparaf HSE.`,
      });
      setParafTarget(null);
    } finally {
      setSavingParaf(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!editingEntry) return;
    setModalSaving(true);
    setModalError(null);
    try {
      await onDeleteEntry(editingEntry.id);
      setModalMode('closed');
      setEditingEntry(null);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Gagal menghapus data pencatatan.'
      );
    } finally {
      setModalSaving(false);
    }
  };

  // Paperless Multi-Floor Daily Sheet Handlers
  const updateDailyRowField = (
    rowKey: string,
    field: keyof DailySheetRow,
    value: string
  ) => {
    setDailyRows((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, [field]: value } : row))
    );
  };

  const handleAddDailyRow = () => {
    setDailyRows((prev) => [
      ...prev,
      {
        rowKey: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sumberSampah: 'Lantai 2',
        kardusKg: '',
        botolKg: '',
        kertasKg: '',
        daurUlangLainnyaKg: '',
        residuKg: '',
        mudahTeruraiKg: '',
        olahDaurUlangKg: '',
        olahResiduKg: '',
        olahMudahTeruraiKg: '',
      },
    ]);
  };

  const handleRemoveDailyRow = (rowKey: string) => {
    setDailyRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.rowKey !== rowKey);
    });
  };

  const handleResetDailySheet = () => {
    const resetRows = createInitialDailySheetRows();
    setDailyRows(resetRows);
    setSheetFeedback(null);
    // Reset adalah penghapusan isian yang disengaja: draf baris lama
    // ikut dibuang agar tidak muncul lagi sebagai banner pemulihan.
    finishDraftAfterSave({ ...buildDraft(), dailyRows: resetRows });
  };

  const handleSaveDailySheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSheetFeedback(null);

    const officerName = sheetPetugas.trim();
    if (!officerName) {
      setSheetFeedback({
        type: 'err',
        text: 'Nama Petugas Pencatat wajib diisi sebelum submit.',
      });
      return;
    }

    if (!sheetParaf.trim()) {
      setSheetFeedback({
        type: 'err',
        text: 'Paraf Petugas wajib digoreskan terlebih dahulu sebelum submit.',
      });
      return;
    }

    const periodLabel = derivePeriodLabelFromIso(sheetDate);
    const dateLabel = formatIsoToExcelDate(sheetDate);

    const batch: Partial<DomesticWasteEntry>[] = [];
    for (const row of dailyRows) {
      const sumber = row.sumberSampah.trim();
      if (!sumber || !rowHasAnyWeight(row)) continue;
      batch.push({
        date: sheetDate,
        dateLabel,
        periodLabel,
        sumberSampah: sumber,
        kardusKg: parseInputKg(row.kardusKg),
        botolKg: parseInputKg(row.botolKg),
        kertasKg: parseInputKg(row.kertasKg),
        daurUlangLainnyaKg: parseInputKg(row.daurUlangLainnyaKg),
        residuKg: parseInputKg(row.residuKg),
        mudahTeruraiKg: parseInputKg(row.mudahTeruraiKg),
        petugas: officerName,
        petugasParaf: sheetParaf,
        olahDaurUlangKg: parseInputKg(row.olahDaurUlangKg),
        olahResiduKg: parseInputKg(row.olahResiduKg),
        olahMudahTeruraiKg: parseInputKg(row.olahMudahTeruraiKg),
        penanggungJawabTps: penanggungJawabTps.trim() || 'Unit Lingkungan (HSE)',
      });
    }

    if (batch.length === 0) {
      setSheetFeedback({
        type: 'err',
        text: 'Isi minimal satu angka berat (Kg) pada lantai/sumber sampah terlebih dahulu.',
      });
      return;
    }

    setSheetSaving(true);
    try {
      if (batch.length === 1) {
        await onCreateEntry(batch[0]);
      } else {
        await onImportEntries(batch);
      }
      // Remember officer in quick-pick list automatically for next-day use
      const { customOfficers: syncedList } = addCustomTpsOfficer(officerName);
      setCustomOfficers(syncedList);

      const totalSavedKg = roundKg(
        batch.reduce((acc, item) => {
          return (
            acc +
            (item.kardusKg ?? 0) +
            (item.botolKg ?? 0) +
            (item.kertasKg ?? 0) +
            (item.daurUlangLainnyaKg ?? 0) +
            (item.residuKg ?? 0) +
            (item.mudahTeruraiKg ?? 0)
          );
        }, 0)
      );
      setSheetFeedback({
        type: 'ok',
        text: `Berhasil menyimpan ${batch.length} baris logbook (${formatKgId(totalSavedKg, false)} kg) untuk tanggal ${dateLabel} oleh ${officerName} (paraf petugas tersimpan). Baris baru siap diparaf HSE pada tabel Data Tercatat di bawah / tab Log Book. Data otomatis masuk ke sheet DOMESTIK ${periodLabel}.`,
      });
      setSelectedPeriod(periodLabel);
      const resetRows = createInitialDailySheetRows();
      setDailyRows(resetRows);
      setSheetParaf('');
      finishDraftAfterSave({ ...buildDraft(), dailyRows: resetRows, sheetParaf: '' });
    } catch (err) {
      setSheetFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan lembar pencatatan harian TPS.',
      });
    } finally {
      setSheetSaving(false);
    }
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickFeedback(null);
    const officerName = quickForm.petugas.trim();
    if (!officerName) {
      setQuickFeedback({
        type: 'err',
        text: 'Nama Petugas Pencatat wajib diisi sebelum submit.',
      });
      return;
    }
    if (!quickParaf.trim()) {
      setQuickFeedback({
        type: 'err',
        text: 'Paraf Petugas wajib digoreskan terlebih dahulu sebelum submit.',
      });
      return;
    }
    const payload = {
      ...buildPayloadFromForm(quickForm),
      petugas: officerName,
      petugasParaf: quickParaf,
    };
    if (!payload.sumberSampah) {
      setQuickFeedback({
        type: 'err',
        text: 'Pilih atau isi Sumber Sampah terlebih dahulu.',
      });
      return;
    }
    const hasAnyWeight = [
      payload.kardusKg,
      payload.botolKg,
      payload.kertasKg,
      payload.daurUlangLainnyaKg,
      payload.residuKg,
      payload.mudahTeruraiKg,
      payload.olahDaurUlangKg,
      payload.olahResiduKg,
      payload.olahMudahTeruraiKg,
    ].some((v) => v !== null && v !== undefined);
    if (!hasAnyWeight) {
      setQuickFeedback({
        type: 'err',
        text: 'Isi minimal satu kolom berat sampah (Kg) lebih dari 0.',
      });
      return;
    }

    setQuickSaving(true);
    try {
      await onCreateEntry(payload);
      const { customOfficers: syncedList } = addCustomTpsOfficer(officerName);
      setCustomOfficers(syncedList);
      if (payload.periodLabel) setSelectedPeriod(payload.periodLabel);
      setQuickFeedback({
        type: 'ok',
        text: `Tersimpan: ${payload.dateLabel} · ${payload.sumberSampah} (${officerName} · paraf petugas terverifikasi). Entri siap diparaf HSE pada tabel Data Tercatat / tab Log Book. Siap input baris berikutnya.`,
      });
      const clearedQuickForm: WasteFormState = {
        ...quickForm,
        kardusKg: '',
        botolKg: '',
        kertasKg: '',
        daurUlangLainnyaKg: '',
        residuKg: '',
        mudahTeruraiKg: '',
        olahDaurUlangKg: '',
        olahResiduKg: '',
        olahMudahTeruraiKg: '',
      };
      setQuickForm(clearedQuickForm);
      setQuickParaf('');
      finishDraftAfterSave({ ...buildDraft(), quickForm: clearedQuickForm, quickParaf: '' });
    } catch (err) {
      setQuickFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data harian TPS.',
      });
    } finally {
      setQuickSaving(false);
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setBannerFeedback(null);
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const allParsed: Partial<DomesticWasteEntry>[] = [];
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        allParsed.push(...parseExcelToDomesticWaste(rows, sheetName));
      }
      if (allParsed.length === 0) {
        throw new Error(
          'Tidak ditemukan baris valid pada file Excel. Pastikan format mengikuti Log Book Sampah Domestik TPS (kolom A–M).'
        );
      }
      const importedCount = await onImportEntries(allParsed);
      setBannerFeedback({
        type: 'ok',
        text: `Berhasil meng-import ${importedCount} baris log book sampah domestik dari ${file.name}.`,
      });
    } catch (err) {
      setBannerFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal meng-import file Excel sampah domestik.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
            <ModuleHeaderCard
        icon={Recycle}
        tone="emerald"
        groupLabel="Lingkungan · MHKN"
        title={'Sampah Domestik (Log Book TPS)'}
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-sky-50/75 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[#003B73] dark:text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-300" />
              <span>QR Barcode TPS</span>
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5 text-[#00A651]" />
              <span>{importing ? 'Meng-import...' : 'Import Excel (.XLSX)'}</span>
            </button>

            <YearSelect id="sampah-domestik-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <MonthSelect id="sampah-domestik-month-filter" value={monthFilter} onChange={setMonthFilter} />
            <ExportAllButton onExport={handleExportAllData} />
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('quick_entry');
                setEntryInputMode('sheet');
              }}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardPlus className="w-4 h-4" />
              <span>Input Harian Petugas</span>
            </button>

          </>
        }
      />

      {/* Kiriman TPS publik dari Sheets (Tahap 1; tampil hanya saat saklar logbook = Sheets) */}
      <TpsSubmissionsPanel />

      {/* Feedback Banner (Import / Export) */}
      {bannerFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
            bannerFeedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {bannerFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
            )}
            <span>{bannerFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerFeedback(null)}
            aria-label="Tutup pesan"
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Sampah Masuk TPS
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatKgId(totals.totalMasuk, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
              {filteredEntries.length} entri
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {sourceRecapRows.length} sumber/lantai tercatat
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sampah Daur Ulang (D–G)
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {formatKgId(totals.daurUlang, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {String(totals.recyclePct).replace('.', ',')}%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
            Kardus {formatKgId(totals.kardus, false)} · Botol{' '}
            {formatKgId(totals.botol, false)} · Kertas {formatKgId(totals.kertas, false)} kg
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Residu &amp; Mudah Terurai (H–I)
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
              {formatKgId(totals.residu, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums">
              +{formatKgId(totals.mudahTerurai, false)} kg
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Residu (H) · Mudah Terurai / Organik (I)
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pengolahan Sampah (K–M)
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
              {formatKgId(totals.totalOlah, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Tercatat TPS
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
            Daur Ulang {formatKgId(totals.olahDaurUlang, false)} · Residu{' '}
            {formatKgId(totals.olahResidu, false)} kg
          </p>
        </div>
      </div>

      {/* Sub-Tab & Period/Filter Toolbar */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('logbook')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'logbook'
                  ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Log Book Harian TPS ({filteredEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quick_entry')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'quick_entry'
                  ? 'bg-white dark:bg-[#16243A] text-[#00A651] dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardPlus className="w-3.5 h-3.5" />
              <span>Input Harian Petugas</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analitik &amp; Rekap per Sumber</span>
            </button>
          </div>

          {/* Month Sheet Switcher matching Excel Workbook Tabs */}
          {activeTab !== 'quick_entry' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
              {availablePeriods.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedPeriod('ALL')}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                    effectivePeriod === 'ALL'
                      ? 'bg-[#0054A6] text-white border-[#0054A6]'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                  }`}
                >
                  Semua Bulan
                </button>
              )}
              {availablePeriods.map((period) => {
                const active = effectivePeriod === period;
                return (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setSelectedPeriod(period)}
                    className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#00A651] text-white border-[#00A651]'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/50'
                    }`}
                  >
                    DOMESTIK {period}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeTab === 'logbook' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tanggal (01-Des-26), sumber (Lantai 9, B1, Basement), atau petugas..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0054A6]"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter sumber sampah"
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Sumber Sampah</option>
                {availableSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter petugas pencatat"
                value={selectedOfficer}
                onChange={(e) => setSelectedOfficer(e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Petugas Pencatat</option>
                {availableOfficers.map((off) => (
                  <option key={off} value={off}>
                    {off}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                aria-label="Filter status paraf HSE"
                value={parafFilter}
                onChange={(e) =>
                  setParafFilter(e.target.value as 'ALL' | 'signed' | 'unsigned')
                }
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Paraf HSE</option>
                <option value="signed">Terparaf HSE</option>
                <option value="unsigned">Belum Diparaf HSE</option>
              </select>
            </div>
          </div>
        )}

        {activeTab === 'logbook' && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              <BadgeCheck className="w-3.5 h-3.5" />
              {parafCounts.signed} dari {parafCounts.total} baris terparaf HSE
            </span>
            <span>
              Menampilkan {displayedEntries.length} dari {filteredEntries.length} data
            </span>
            <span>
              {parafCounts.total - parafCounts.signed} baris menunggu paraf HSE
              {canParafHse
                ? ' — klik tombol Paraf HSE pada baris setelah petugas selesai menginput.'
                : '.'}
            </span>
          </div>
        )}
      </div>

      {/* TAB 1: EXACT DIGITAL REPLICA OF FORMULIR PENCATATAN HARIAN PENGELOLAAN SAMPAH DI TPS */}
      {activeTab === 'logbook' && (
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Official Form Header Matching Uploaded Excel Sheet */}
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={logoSrc}
                  alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                  className={`h-9 w-auto max-w-[150px] object-contain shrink-0 bg-transparent ${
                    customLogoUrl && isDark ? 'brightness-0 invert' : ''
                  }`}
                />
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Formulir Pencatatan Harian Pengelolaan Sampah di TPS
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nama Perusahaan:{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Mayapada Hospital Kuningan
                    </span>
                    <span className="mx-1.5">·</span>
                    Bulan &amp; Tahun:{' '}
                    <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-300">
                      {effectivePeriod === 'ALL'
                        ? availablePeriods.join(' / ') || 'DESEMBER 2026'
                        : effectivePeriod}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label
                  htmlFor="pj-tps-input"
                  className="text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  Penanggung Jawab TPS:
                </label>
                <input
                  id="pj-tps-input"
                  type="text"
                  value={penanggungJawabTps}
                  onChange={(e) => setPenanggungJawabTps(e.target.value)}
                  className="h-8 px-2.5 w-48 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                />
              </div>
            </div>
          </div>

          {/* Exact Multi-Tier Table Matching Columns (A) through (M) with narrow S divider */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[1180px] text-xs">
              <thead>
                {/* Tier 1 Group Headers — High-contrast dark Mayapada header */}
                <tr className="bg-[#00356B] text-white border-b border-white/20 text-[11px] font-bold">
                  <th
                    rowSpan={3}
                    className="py-2.5 px-2 text-center border-r border-white/20 w-10 bg-[#00356B] sticky left-0 z-20"
                  >
                    No
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2.5 px-2.5 text-center border-r border-white/20 w-28 bg-[#00356B] sticky left-10 z-20"
                  >
                    Hari dan Tanggal Masuk Sampah ke TPS
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2.5 px-2.5 text-center border-r border-white/20 w-28 bg-[#00356B] sticky left-[152px] z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]"
                  >
                    Sumber Sampah
                  </th>
                  <th
                    colSpan={7}
                    className="py-2.5 px-2 text-center border-r border-white/20 bg-[#004B91] text-white"
                  >
                    Sampah Masuk / di-angkut ke TPS
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2.5 px-1 text-center border-r border-white/20 bg-[#002447] text-sky-200 w-6 text-[10px]"
                    title="Pemisah Kolom Masuk & Pengolahan (Format Resmi)"
                  >
                    S
                  </th>
                  <th
                    colSpan={3}
                    className="py-2.5 px-2 text-center border-r border-white/20 bg-[#006B34] text-white"
                  >
                    Pengolahan Sampah
                  </th>
                  <th rowSpan={3} className="py-2.5 px-2 text-center w-28 bg-[#00356B]">
                    Aksi
                  </th>
                </tr>

                {/* Tier 2 Sub-Group Headers */}
                <tr className="bg-[#002B58] text-white border-b border-white/20 text-[11px] font-semibold">
                  <th
                    colSpan={4}
                    className="py-2 px-2 text-center border-r border-white/20 bg-[#006B34] text-white"
                  >
                    Sampah Daur Ulang / Dapat digunakan Kembali (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-20 bg-[#004080]"
                  >
                    Residu (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-20 bg-[#004080]"
                  >
                    Mudah Terurai (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-32 bg-[#004080]"
                  >
                    Nama &amp; Paraf Petugas Pencatat Sampah
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-24 bg-[#00582B]"
                  >
                    Sampah Daur Ulang / Dapat digunakan Kembali (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-20 bg-[#00582B]"
                  >
                    Residu (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-2 px-2 text-center border-r border-white/20 w-20 bg-[#00582B]"
                  >
                    Mudah Terurai (Kg)
                  </th>
                </tr>

                {/* Tier 3 Leaf Columns for Daur Ulang */}
                <tr className="bg-[#00582B] text-white border-b border-white/20 text-[11px] font-semibold">
                  <th className="py-1.5 px-2 text-center border-r border-white/20 w-18 bg-[#00582B]">
                    Kardus
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-white/20 w-18 bg-[#00582B]">
                    Botol
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-white/20 w-18 bg-[#00582B]">
                    Kertas
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-white/20 w-24 bg-[#00582B]">
                    Daur Ulang Lainnya
                  </th>
                </tr>

                {/* Column Reference Letters Row (A) - (M) matching official Excel form */}
                <tr className="bg-[#002447] text-[10px] font-mono text-sky-100 border-b border-[#00A651]">
                  {[
                    '(A)',
                    '(B)',
                    '(C)',
                    '(D)',
                    '( E )',
                    '(F)',
                    '(G)',
                    '(H)',
                    '(I)',
                    '(J)',
                    '',
                    '(K)',
                    '(L)',
                    '(M)',
                    '',
                  ].map((col, i) => (
                    <th
                      key={i}
                      className="py-1 px-1 text-center font-semibold border-r border-white/15 last:border-r-0 bg-[#002447]"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {displayedEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={15}
                      className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Belum ada data sampah domestik untuk filter ini.
                    </td>
                  </tr>
                ) : (
                  displayedEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-sky-50/40 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-2 px-2 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800 sticky left-0 z-10 bg-white dark:bg-[#111C2E]">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums border-r border-slate-100 dark:border-slate-800 sticky left-10 z-10 bg-white dark:bg-[#111C2E]">
                        {entry.dateLabel}
                      </td>
                      <td className="py-2 px-2.5 text-center font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap border-r border-slate-100 dark:border-slate-800 sticky left-[152px] z-10 bg-white dark:bg-[#111C2E] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]">
                        {entry.sumberSampah}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.kardusKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.botolKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.kertasKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.daurUlangLainnyaKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.residuKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.mudahTeruraiKg)}
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="whitespace-nowrap">{entry.petugas}</span>
                          {entry.petugasParaf && entry.petugasParaf.startsWith('data:image/') && (
                            <img
                              src={entry.petugasParaf}
                              alt={`Paraf ${entry.petugas}`}
                              className="h-5 w-12 object-contain bg-white rounded border border-slate-200 px-0.5"
                            />
                          )}
                          <HseParafBadge entry={entry} />
                          <DataVerificationControl dataKind="domestic-waste" dataId={entry.id} user={user} compact />
                        </div>
                      </td>
                      <td className="bg-slate-50/90 dark:bg-slate-950/70 border-r border-slate-200/80 dark:border-slate-800" />
                      <td className="py-2 px-2 text-center font-mono text-emerald-700 dark:text-emerald-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahDaurUlangKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahResiduKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahMudahTeruraiKg)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          {canParafHse && (
                            <button
                              type="button"
                              onClick={() => setParafTarget(entry)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#00582B] hover:bg-[#00451F] text-white text-[10.5px] font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                              title="Paraf HSE untuk entri ini (setelah petugas selesai menginput)"
                            >
                              <BadgeCheck className="w-3 h-3" />
                              <span>{hasHseParaf(entry) ? 'Ubah Paraf HSE' : 'Paraf HSE'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            aria-label={`Edit entri ${entry.dateLabel} ${entry.sumberSampah}`}
                            className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}

                {/* Live Summary Total Sampah Footer Row (matches Screenshot 2 Row 527) */}
                {displayedEntries.length > 0 && (
                  <tr className="bg-sky-50/80 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30 text-xs">
                    <td
                      colSpan={3}
                      className="py-2.5 px-3 text-right text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700"
                    >
                      Total Sampah
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.kardus, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.botol, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.kertas, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.lainnya, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.residu, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.mudahTerurai, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.totalMasuk, false)} kg
                    </td>
                    <td className="bg-slate-100/90 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-700" />
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahDaurUlang, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahResidu, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahMudahTerurai, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center text-[10px] font-mono text-slate-500">
                      kg
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Official Footer Signature & Direct Export Strip */}
          <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Rekap admin tersedia dalam format Excel resmi (.xlsx) per{' '}
                <strong>Bulan</strong>, <strong>3 Bulan</strong>, <strong>6 Bulan</strong>, dan{' '}
                <strong>Tahunan</strong>.
              </p>
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="min-h-[36px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel Format Resmi TPS</span>
              </button>
            </div>

            <div className="text-xs text-slate-700 dark:text-slate-300 sm:text-left min-w-[200px]">
              <p>Mengetahui,</p>
              <div className="h-9" />
              <p className="font-semibold text-slate-900 dark:text-white">
                Penanggung Jawab TPS
              </p>
              {penanggungJawabTps.trim() && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({penanggungJawabTps.trim()})
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PAPERLESS DAILY OFFICER LOGBOOK (MULTI-FLOOR SHEET + SINGLE ENTRY) */}
      {activeTab === 'quick_entry' && (
        <div className="space-y-5">
          {draftBannerVisible && savedDraft && (
            <DraftResumeBanner
              title="Draf Pencatatan Harian Sampah Domestik Belum Selesai"
              savedAt={savedDraft.savedAt}
              photosDropped={savedDraft.photosDropped}
              detail={`Tanggal ${savedDraft.data.sheetDate}${
                savedDraft.data.sheetPetugas.trim()
                  ? ` · Petugas ${savedDraft.data.sheetPetugas.trim()}`
                  : ''
              } · ${savedDraft.data.dailyRows.filter((r) => rowHasAnyWeight(r)).length} baris terisi.`}
              onResume={resumeDraft}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />
          {/* Mode Switcher */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Pencatatan Harian Petugas TPS (Tanpa Kertas)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Isi timbangan per lantai langsung dari HP/komputer. Gunakan titik atau koma
                  untuk desimal (contoh: <span className="font-mono">2,75</span> atau{' '}
                  <span className="font-mono">2.75</span>).
                </p>
              </div>

              <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start shrink-0">
                <button
                  type="button"
                  onClick={() => setEntryInputMode('sheet')}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    entryInputMode === 'sheet'
                      ? 'bg-white dark:bg-[#16243A] text-[#00A651] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Lembar Multi-Lantai (Praktis)
                </button>
                <button
                  type="button"
                  onClick={() => setEntryInputMode('single')}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    entryInputMode === 'single'
                      ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Input 1 Baris Cepat
                </button>
              </div>
            </div>

            {entryInputMode === 'sheet' ? (
              <form onSubmit={handleSaveDailySheet} className="space-y-4">
                {sheetFeedback && (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border ${
                      sheetFeedback.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {sheetFeedback.type === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#0054A6] shrink-0" />
                      )}
                      <span>{sheetFeedback.text}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSheetFeedback(null)}
                      aria-label="Tutup notifikasi"
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Top Strip: Tanggal, Petugas, PJ TPS, Toggle Pengolahan */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="daily-sheet-date"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Tanggal Penimbangan *
                      </label>
                      <button
                        type="button"
                        onClick={() => setSheetDate(getTodayIso())}
                        className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Hari Ini
                      </button>
                    </div>
                    <input
                      id="daily-sheet-date"
                      type="date"
                      required
                      value={sheetDate}
                      onChange={(e) => setSheetDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label
                      htmlFor="daily-sheet-officer"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Nama Petugas Pencatat *
                    </label>
                    <input
                      id="daily-sheet-officer"
                      type="text"
                      required
                      list="tps-officer-sheet-presets"
                      value={sheetPetugas}
                      onChange={(e) => setSheetPetugas(e.target.value)}
                      placeholder="Contoh: Haikal / Arif / Firdaus"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                    <datalist id="tps-officer-sheet-presets">
                      {availableOfficers.map((off) => (
                        <option key={off} value={off} />
                      ))}
                    </datalist>
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor="daily-sheet-pj"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Penanggung Jawab TPS
                    </label>
                    <input
                      id="daily-sheet-pj"
                      type="text"
                      value={penanggungJawabTps}
                      onChange={(e) => setPenanggungJawabTps(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowProcessingCols((v) => !v)}
                      className={`w-full h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        showProcessingCols
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#00A651] text-[#006B34] dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0054A6]/50'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{showProcessingCols ? 'Sembunyi K–M' : 'Kolom K–M'}</span>
                    </button>
                  </div>
                </div>

                {/* Quick 1-Tap Officer Picker with Self-Add */}
                <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold mr-1">
                    Pilih cepat petugas:
                  </span>
                  {quickOfficerButtons.map(({ name, isCustom }) => {
                    const active =
                      sheetPetugas.trim().toLowerCase() === name.toLowerCase();
                    return (
                      <span
                        key={name}
                        className={`inline-flex items-center rounded-md border overflow-hidden transition-colors ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSheetPetugas(name)}
                          className="px-2.5 py-1 font-semibold cursor-pointer"
                        >
                          {name}
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuickOfficer(name)}
                            title={`Hapus ${name} dari pilih cepat`}
                            aria-label={`Hapus ${name}`}
                            className={`pr-1.5 pl-0.5 py-1 cursor-pointer ${
                              active
                                ? 'text-sky-100 hover:text-white'
                                : 'text-slate-400 hover:text-red-500'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}

                  {!addingOfficer ? (
                    <button
                      type="button"
                      onClick={() => setAddingOfficer(true)}
                      className="px-2.5 py-1 rounded-md border border-dashed border-[#00A651] bg-emerald-50/70 dark:bg-emerald-950/30 text-[#007A3D] dark:text-emerald-300 font-semibold inline-flex items-center gap-1 hover:bg-emerald-100/70 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Tambah Nama Sendiri</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newOfficerDraft}
                        onChange={(e) => setNewOfficerDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddQuickOfficer('sheet');
                          }
                        }}
                        placeholder="Ketik nama Anda..."
                        autoFocus
                        className="h-7 px-2.5 w-36 rounded-md border border-[#00A651] bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddQuickOfficer('sheet')}
                        className="h-7 px-2.5 rounded-md bg-[#00A651] hover:bg-[#008A43] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingOfficer(false);
                          setNewOfficerDraft('');
                        }}
                        aria-label="Batal tambah petugas"
                        className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <span className="ml-auto font-mono font-semibold text-[#00A651] dark:text-emerald-400">
                    Target Sheet: DOMESTIK {derivePeriodLabelFromIso(sheetDate)}
                  </span>
                </div>

                {/* Interactive Multi-Floor Weighing Grid (Digital Twin of Paper Sheet) */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs min-w-[820px]">
                      <thead>
                        <tr className="bg-[#00356B] text-white border-b border-white/20 text-[11px] font-bold">
                          <th className="py-2.5 px-2 text-center w-9 border-r border-white/20 bg-[#00356B] sticky left-0 z-20">
                            No
                          </th>
                          <th className="py-2.5 px-2.5 text-left w-36 border-r border-white/20 bg-[#00356B] sticky left-9 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">
                            Sumber / Lantai (C)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#006B34] text-white border-r border-white/20">
                            Kardus (D)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#006B34] text-white border-r border-white/20">
                            Botol (E)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#006B34] text-white border-r border-white/20">
                            Kertas (F)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#006B34] text-white border-r border-white/20">
                            Daur Lain (G)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#004B91] text-white border-r border-white/20">
                            Residu (H)
                          </th>
                          <th className="py-2.5 px-2 text-center bg-[#004B91] text-white border-r border-white/20">
                            Organik (I)
                          </th>
                          {showProcessingCols && (
                            <>
                              <th className="py-2.5 px-2 text-center bg-[#00582B] text-white border-r border-white/20">
                                Olah DU (K)
                              </th>
                              <th className="py-2.5 px-2 text-center bg-[#00582B] text-white border-r border-white/20">
                                Olah Res (L)
                              </th>
                              <th className="py-2.5 px-2 text-center bg-[#00582B] text-white border-r border-white/20">
                                Olah Org (M)
                              </th>
                            </>
                          )}
                          <th className="py-2.5 px-2 text-right w-20 border-r border-white/20 bg-[#00356B]">
                            Total (Kg)
                          </th>
                          <th
                            className="py-2.5 px-1.5 text-center w-9 bg-[#00356B]"
                            aria-label="Hapus baris"
                          />
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dailyRows.map((row, idx) => {
                          const rowTotal = computeDailyRowTotalMasuk(row);
                          const isFilled = rowHasAnyWeight(row);
                          return (
                            <tr
                              key={row.rowKey}
                              className={
                                isFilled
                                  ? 'bg-emerald-50/35 dark:bg-emerald-950/15'
                                  : 'bg-white dark:bg-[#111C2E]'
                              }
                            >
                              <td className={`py-1.5 px-2 text-center font-mono text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800 sticky left-0 z-10 ${isFilled ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-[#111C2E]'}`}>
                                {idx + 1}
                              </td>
                              <td className={`py-1.5 px-2 border-r border-slate-100 dark:border-slate-800 sticky left-9 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${isFilled ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-[#111C2E]'}`}>
                                <input
                                  type="text"
                                  list="tps-source-list"
                                  value={row.sumberSampah}
                                  onChange={(e) =>
                                    updateDailyRowField(
                                      row.rowKey,
                                      'sumberSampah',
                                      e.target.value
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0054A6]"
                                />
                              </td>
                              {(
                                [
                                  'kardusKg',
                                  'botolKg',
                                  'kertasKg',
                                  'daurUlangLainnyaKg',
                                  'residuKg',
                                  'mudahTeruraiKg',
                                ] as const
                              ).map((field) => (
                                <td
                                  key={field}
                                  className="py-1.5 px-1.5 border-r border-slate-100 dark:border-slate-800"
                                >
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={row[field]}
                                    onChange={(e) =>
                                      updateDailyRowField(row.rowKey, field, e.target.value)
                                    }
                                    placeholder="-"
                                    className={`w-full h-8 px-2 text-center rounded border text-xs font-mono tabular-nums focus:outline-none ${
                                      field === 'residuKg' || field === 'mudahTeruraiKg'
                                        ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0054A6] dark:text-sky-300 focus:border-[#0054A6]'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#00A651] dark:text-emerald-300 focus:border-[#00A651]'
                                    }`}
                                  />
                                </td>
                              ))}
                              {showProcessingCols &&
                                (
                                  [
                                    'olahDaurUlangKg',
                                    'olahResiduKg',
                                    'olahMudahTeruraiKg',
                                  ] as const
                                ).map((field) => (
                                  <td
                                    key={field}
                                    className="py-1.5 px-1.5 border-r border-slate-100 dark:border-slate-800"
                                  >
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={row[field]}
                                      onChange={(e) =>
                                        updateDailyRowField(
                                          row.rowKey,
                                          field,
                                          e.target.value
                                        )
                                      }
                                      placeholder="-"
                                      className="w-full h-8 px-2 text-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#00A651]"
                                    />
                                  </td>
                                ))}
                              <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums border-r border-slate-100 dark:border-slate-800">
                                {rowTotal > 0 ? formatKgId(rowTotal, false) : '–'}
                              </td>
                              <td className="py-1.5 px-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDailyRow(row.rowKey)}
                                  disabled={dailyRows.length <= 1}
                                  title="Hapus baris"
                                  aria-label={`Hapus baris ${row.sumberSampah}`}
                                  className="h-7 w-7 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}

                        {/* Live Totals Row */}
                        <tr className="bg-sky-50/75 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/25">
                          <td
                            colSpan={2}
                            className="py-2.5 px-3 text-right text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700"
                          >
                            Total Input ({dailySheetSummary.filledCount} baris terisi)
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.kardus, false)}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.botol, false)}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.kertas, false)}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.lainnya, false)}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.residu, false)}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.mudahTerurai, false)}
                          </td>
                          {showProcessingCols && (
                            <>
                              <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                                {formatKgId(dailySheetSummary.olahDU, false)}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                                {formatKgId(dailySheetSummary.olahRes, false)}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                                {formatKgId(dailySheetSummary.olahMT, false)}
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-2 text-right font-mono text-slate-900 dark:text-white tabular-nums border-r border-slate-200 dark:border-slate-700">
                            {formatKgId(dailySheetSummary.totalMasuk, false)}
                          </td>
                          <td className="py-2.5 px-1 text-center text-[10px] font-mono text-slate-400">
                            kg
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <datalist id="tps-source-list">
                    {availableSources.map((src) => (
                      <option key={src} value={src} />
                    ))}
                  </datalist>
                </div>

                {/* Mandatory Officer Paraf before Submit */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <TpsParafField
                    value={sheetParaf}
                    onChange={setSheetParaf}
                    officerName={sheetPetugas}
                    height={120}
                  />
                </div>

                {/* Bottom Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddDailyRow}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#0054A6]" />
                      <span>Tambah Baris Area</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDailySheet}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Isian</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={sheetSaving}
                    className="min-h-[42px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008A43] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>
                      {sheetSaving
                        ? 'Menyimpan...'
                        : `Simpan Semua Catatan (${dailySheetSummary.filledCount} Baris · ${formatKgId(dailySheetSummary.totalMasuk, false)} kg)`}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              /* Single-Row Quick Entry Form */
              <form onSubmit={handleQuickSubmit} className="space-y-4">
                {quickFeedback && (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
                      quickFeedback.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
                    }`}
                  >
                    {quickFeedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#0054A6] shrink-0" />
                    )}
                    <span>{quickFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      (B) Hari &amp; Tanggal Masuk TPS *
                    </label>
                    <input
                      type="date"
                      required
                      value={quickForm.date}
                      onChange={(e) =>
                        setQuickForm((f) => ({ ...f, date: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      (C) Sumber Sampah *
                    </label>
                    <select
                      value={quickForm.sumberSampah}
                      onChange={(e) =>
                        setQuickForm((f) => ({ ...f, sumberSampah: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {DOMESTIC_WASTE_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Sumber Lainnya (Ketik Manual)...</option>
                    </select>
                    {quickForm.sumberSampah === '__CUSTOM__' && (
                      <input
                        type="text"
                        value={quickForm.customSumber}
                        onChange={(e) =>
                          setQuickForm((f) => ({ ...f, customSumber: e.target.value }))
                        }
                        placeholder="Contoh: Area Parkir / Gudang Farmasi"
                        className="mt-2 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      (J) Nama &amp; Paraf Petugas Pencatat *
                    </label>
                    <input
                      type="text"
                      list="tps-officer-presets"
                      required
                      value={quickForm.petugas}
                      onChange={(e) =>
                        setQuickForm((f) => ({ ...f, petugas: e.target.value }))
                      }
                      placeholder="Haikal / Arif / Firdaus / Iqbal"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                    <datalist id="tps-officer-presets">
                      {availableOfficers.map((off) => (
                        <option key={off} value={off} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Quick 1-Tap Officer Picker with Self-Add (Single Mode) */}
                <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold mr-1">
                    Pilih cepat petugas:
                  </span>
                  {quickOfficerButtons.map(({ name, isCustom }) => {
                    const active =
                      quickForm.petugas.trim().toLowerCase() === name.toLowerCase();
                    return (
                      <span
                        key={name}
                        className={`inline-flex items-center rounded-md border overflow-hidden transition-colors ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setQuickForm((f) => ({ ...f, petugas: name }))}
                          className="px-2.5 py-1 font-semibold cursor-pointer"
                        >
                          {name}
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuickOfficer(name)}
                            aria-label={`Hapus ${name}`}
                            className={`pr-1.5 pl-0.5 py-1 cursor-pointer ${
                              active
                                ? 'text-sky-100 hover:text-white'
                                : 'text-slate-400 hover:text-red-500'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                  {!addingOfficer ? (
                    <button
                      type="button"
                      onClick={() => setAddingOfficer(true)}
                      className="px-2.5 py-1 rounded-md border border-dashed border-[#00A651] bg-emerald-50/70 dark:bg-emerald-950/30 text-[#007A3D] dark:text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Tambah Nama Sendiri</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newOfficerDraft}
                        onChange={(e) => setNewOfficerDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddQuickOfficer('single');
                          }
                        }}
                        placeholder="Ketik nama Anda..."
                        autoFocus
                        className="h-7 px-2.5 w-36 rounded-md border border-[#00A651] bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddQuickOfficer('single')}
                        className="h-7 px-2.5 rounded-md bg-[#00A651] hover:bg-[#008A43] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingOfficer(false);
                          setNewOfficerDraft('');
                        }}
                        aria-label="Batal tambah petugas"
                        className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick 1-Tap Floor Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                    Lantai cepat:
                  </span>
                  {DAILY_LOGBOOK_FLOOR_PRESETS.map((floor) => {
                    const active = quickForm.sumberSampah === floor;
                    return (
                      <button
                        key={floor}
                        type="button"
                        onClick={() =>
                          setQuickForm((f) => ({ ...f, sumberSampah: floor }))
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                        }`}
                      >
                        {floor}
                      </button>
                    );
                  })}
                </div>

                {/* Sampah Masuk (D - I) */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
                    Sampah Masuk / di-angkut ke TPS (Kg)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { key: 'kardusKg', label: '(D) Kardus' },
                      { key: 'botolKg', label: '(E) Botol' },
                      { key: 'kertasKg', label: '(F) Kertas' },
                      { key: 'daurUlangLainnyaKg', label: '(G) Daur Ulang Lain' },
                      { key: 'residuKg', label: '(H) Residu' },
                      { key: 'mudahTeruraiKg', label: '(I) Mudah Terurai' },
                    ].map((field) => (
                      <div key={field.key}>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {field.label}
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={quickForm[field.key as keyof WasteFormState]}
                          onChange={(e) =>
                            setQuickForm((f) => ({ ...f, [field.key]: e.target.value }))
                          }
                          placeholder="0,00"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pengolahan Sampah (K - M) */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <p className="text-xs font-bold text-[#00A651] dark:text-emerald-400">
                    Pengolahan Sampah di TPS (Opsional — Kg)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      {
                        key: 'olahDaurUlangKg',
                        label: '(K) Sampah Daur Ulang / Digunakan Kembali (Kg)',
                      },
                      { key: 'olahResiduKg', label: '(L) Residu (Kg)' },
                      { key: 'olahMudahTeruraiKg', label: '(M) Mudah Terurai (Kg)' },
                    ].map((field) => (
                      <div key={field.key}>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {field.label}
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={quickForm[field.key as keyof WasteFormState]}
                          onChange={(e) =>
                            setQuickForm((f) => ({ ...f, [field.key]: e.target.value }))
                          }
                          placeholder="0,00"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00A651]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mandatory Officer Paraf (Single Row Mode) */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <TpsParafField
                    value={quickParaf}
                    onChange={setQuickParaf}
                    officerName={quickForm.petugas}
                    height={116}
                  />
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('logbook')}
                    className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    ← Kembali ke Tabel Log Book TPS
                  </button>
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="min-h-[42px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008A43] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Recycle className="w-4 h-4" />
                    <span>{quickSaving ? 'Menyimpan...' : 'Simpan ke Log Book TPS'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Live "Already Logged Today" Table so officers verify immediately and avoid duplicates */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                  Data Tercatat pada Tanggal {formatIsoToExcelDate(sheetDate)} (
                  {entriesForSheetDate.length} entri)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Verifikasi langsung catatan yang sudah masuk agar tidak terjadi pencatatan
                  ganda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPeriod(derivePeriodLabelFromIso(sheetDate));
                  setActiveTab('logbook');
                }}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Lihat di Log Book Lengkap →
              </button>
            </div>

            {entriesForSheetDate.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada catatan sampah domestik untuk tanggal{' '}
                <strong className="font-mono text-slate-700 dark:text-slate-200">
                  {formatIsoToExcelDate(sheetDate)}
                </strong>
                . Isi berat per lantai pada lembar di atas lalu klik Simpan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs min-w-[700px]">
                  <thead>
                    <tr className="bg-[#00356B] text-white border-b border-[#00A651] text-[11px] font-bold">
                      <th className="py-2.5 px-3 text-center w-10">No</th>
                      <th className="py-2.5 px-3 text-left">Sumber Sampah</th>
                      <th className="py-2.5 px-2 text-center bg-[#006B34]">Kardus</th>
                      <th className="py-2.5 px-2 text-center bg-[#006B34]">Botol</th>
                      <th className="py-2.5 px-2 text-center bg-[#006B34]">Kertas</th>
                      <th className="py-2.5 px-2 text-center bg-[#006B34]">Daur Lain</th>
                      <th className="py-2.5 px-2 text-center bg-[#004B91]">Residu</th>
                      <th className="py-2.5 px-2 text-center bg-[#004B91]">Organik</th>
                      <th className="py-2.5 px-3 text-center">Petugas &amp; Paraf</th>
                      <th className="py-2.5 px-2 text-center w-28">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {entriesForSheetDate.map((entry, i) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2 px-3 text-center font-mono text-slate-400 tabular-nums">
                          {i + 1}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                          {entry.sumberSampah}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                          {formatKgId(entry.kardusKg)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                          {formatKgId(entry.botolKg)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                          {formatKgId(entry.kertasKg)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                          {formatKgId(entry.daurUlangLainnyaKg)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {formatKgId(entry.residuKg)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {formatKgId(entry.mudahTeruraiKg)}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white">
                          <div className="inline-flex flex-col items-center gap-1">
                            <div className="inline-flex items-center gap-1.5">
                              <span>{entry.petugas}</span>
                              {entry.petugasParaf && entry.petugasParaf.startsWith('data:image/') && (
                                <img
                                  src={entry.petugasParaf}
                                  alt={`Paraf ${entry.petugas}`}
                                  className="h-5 w-10 object-contain bg-white rounded border border-slate-200 px-0.5"
                                />
                              )}
                            </div>
                            <HseParafBadge entry={entry} />
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            {canParafHse && (
                              <button
                                type="button"
                                onClick={() => setParafTarget(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#00582B] hover:bg-[#00451F] text-white text-[10.5px] font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                                title="Paraf HSE untuk entri ini (setelah petugas selesai menginput)"
                              >
                                <BadgeCheck className="w-3 h-3" />
                                <span>{hasHseParaf(entry) ? 'Ubah Paraf HSE' : 'Paraf HSE'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(entry)}
                              aria-label={`Edit ${entry.sumberSampah}`}
                              className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* TAB 3: ANALITIK & REKAP PER SUMBER SAMPAH */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Stacked Bar Chart per Sumber Sampah */}
            <div className="lg:col-span-7 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                Sebaran Timbulan Sampah Domestik per Sumber / Lantai (Kg)
              </h3>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sourceRecapRows}
                    margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartGridColor}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="sumber"
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      height={48}
                      tick={{ fontSize: 10, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                      unit=" kg"
                    />
                    <Tooltip
                      formatter={(val: unknown) => [
                        `${formatKgId(Number(val), false)} kg`,
                        '',
                      ]}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="daurUlang"
                      name="Daur Ulang (Kg)"
                      stackId="w"
                      fill="#00A651"
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="residu"
                      name="Residu (Kg)"
                      stackId="w"
                      fill="#0054A6"
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="mudahTerurai"
                      name="Mudah Terurai (Kg)"
                      stackId="w"
                      fill="#003B73"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Composition Bar Chart */}
            <div className="lg:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                Komposisi Jenis Sampah Masuk (Kg)
              </h3>
              <div className="h-[195px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={compositionChartData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 6, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartGridColor}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={106}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [
                        `${formatKgId(Number(val), false)} kg`,
                        'Berat',
                      ]}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="kg"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={20}
                      isAnimationActive={false}
                    >
                      {compositionChartData.map((entry) => (
                        <Cell key={entry.label} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aktivitas Petugas Pencatat TPS
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {officerRecap.map((off) => (
                    <span key={off.petugas} className="text-slate-600 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">
                        {off.petugas}
                      </strong>
                      :{' '}
                      <span className="font-mono tabular-nums">
                        {off.entries} entri ({formatKgId(off.totalKg, false)} kg)
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recapitulation Table per Sumber Sampah */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                  Rekapitulasi Timbulan Sampah Domestik per Sumber / Lantai
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Klik baris sumber mana pun untuk memfilter Log Book Harian TPS berdasarkan
                  sumber tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel Multi-Periode</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px] text-xs">
                <thead>
                  <tr className="bg-[#00356B] text-white border-b border-[#00A651] text-[11px] font-bold uppercase tracking-wide">
                    <th className="py-3 px-4">Sumber Sampah</th>
                    <th className="py-3 px-3 text-center">Jumlah Entri</th>
                    <th className="py-3 px-3 text-right bg-[#006B34]">Daur Ulang (Kg)</th>
                    <th className="py-3 px-3 text-right bg-[#004B91]">Residu (Kg)</th>
                    <th className="py-3 px-3 text-right bg-[#004B91]">Mudah Terurai (Kg)</th>
                    <th className="py-3 px-3 text-right">Total Masuk (Kg)</th>
                    <th className="py-3 px-4 text-right bg-[#00582B]">Pengolahan (Kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sourceRecapRows.map((row) => (
                    <tr
                      key={row.sumber}
                      onClick={() => {
                        setSelectedSource(row.sumber);
                        setActiveTab('logbook');
                      }}
                      className="hover:bg-sky-50/50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {row.sumber}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(row.daurUlang, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(row.residu, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(row.mudahTerurai, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatKgId(row.totalMasuk, false)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatKgId(row.totalOlah, false)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-sky-50/70 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">TOTAL</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-900 dark:text-white tabular-nums">
                      {filteredEntries.length}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                      {formatKgId(totals.daurUlang, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                      {formatKgId(totals.residu, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                      {formatKgId(totals.mudahTerurai, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatKgId(totals.totalMasuk, false)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatKgId(totals.totalOlah, false)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MULTI-PERIOD OFFICIAL EXCEL EXPORT MODAL */}
      <DomesticWasteExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        entries={entries}
        defaultPenanggungJawab={penanggungJawabTps}
        preparedBy={user.name}
        customLogoUrl={customLogoUrl}
        onOpenPrintReport={onOpenPrintReport}
        onExportSuccess={(msg) => setBannerFeedback({ type: 'ok', text: msg })}
      />

      {/* TPS QR BARCODE WALL POSTER MODAL */}
      <TpsQrPosterModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        customLogoUrl={customLogoUrl}
        onOpenScanPage={onOpenTpsScanMode}
      />

      {/* CREATE / EDIT MODAL */}
      {modalMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={
            modalMode === 'create'
              ? 'Catat Sampah Harian TPS'
              : 'Edit Pencatatan Sampah TPS'
          }
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                  Formulir Pencatatan Harian Pengelolaan Sampah di TPS
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {modalMode === 'create'
                    ? 'Catat Sampah Domestik Baru'
                    : `Edit Pencatatan · ${editingEntry?.dateLabel} (${editingEntry?.sumberSampah})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              {modalError && (
                <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                  {modalError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (B) Tanggal Masuk TPS *
                  </label>
                  <input
                    type="date"
                    required
                    value={modalForm.date}
                    onChange={(e) =>
                      setModalForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (C) Sumber Sampah *
                  </label>
                  <select
                    value={modalForm.sumberSampah}
                    onChange={(e) =>
                      setModalForm((f) => ({ ...f, sumberSampah: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {DOMESTIC_WASTE_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Sumber Lainnya...</option>
                  </select>
                  {modalForm.sumberSampah === '__CUSTOM__' && (
                    <input
                      type="text"
                      value={modalForm.customSumber}
                      onChange={(e) =>
                        setModalForm((f) => ({ ...f, customSumber: e.target.value }))
                      }
                      placeholder="Nama sumber / area"
                      className="mt-1.5 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (J) Petugas Pencatat *
                  </label>
                  <input
                    type="text"
                    required
                    value={modalForm.petugas}
                    onChange={(e) =>
                      setModalForm((f) => ({ ...f, petugas: e.target.value }))
                    }
                    placeholder="Haikal / Arif / Firdaus / Iqbal"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
                  Sampah Masuk / di-angkut ke TPS (Kg)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'kardusKg', label: '(D) Kardus (Kg)' },
                    { key: 'botolKg', label: '(E) Botol (Kg)' },
                    { key: 'kertasKg', label: '(F) Kertas (Kg)' },
                    { key: 'daurUlangLainnyaKg', label: '(G) Daur Ulang Lain (Kg)' },
                    { key: 'residuKg', label: '(H) Residu (Kg)' },
                    { key: 'mudahTeruraiKg', label: '(I) Mudah Terurai (Kg)' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={modalForm[field.key as keyof WasteFormState]}
                        onChange={(e) =>
                          setModalForm((f) => ({ ...f, [field.key]: e.target.value }))
                        }
                        placeholder="0,00"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-bold text-[#00A651] dark:text-emerald-400">
                  Pengolahan Sampah (Kg)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'olahDaurUlangKg', label: '(K) Daur Ulang (Kg)' },
                    { key: 'olahResiduKg', label: '(L) Residu (Kg)' },
                    { key: 'olahMudahTeruraiKg', label: '(M) Mudah Terurai (Kg)' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={modalForm[field.key as keyof WasteFormState]}
                        onChange={(e) =>
                          setModalForm((f) => ({ ...f, [field.key]: e.target.value }))
                        }
                        placeholder="0,00"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00A651]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  {modalMode === 'edit' && (
                    <button
                      type="button"
                      disabled={modalSaving}
                      onClick={() => editingEntry && setDeleteTarget({ id: editingEntry.id, name: `Pencatatan sampah ${editingEntry.date || ''}` })}
                      className="min-h-[38px] px-3 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Baris</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalMode('closed')}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={modalSaving}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {modalSaving
                      ? 'Menyimpan...'
                      : modalMode === 'create'
                        ? 'Simpan Pencatatan'
                        : 'Perbarui Data'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PARAF HSE MODAL */}
      <HseParafModal
        open={Boolean(parafTarget)}
        entryKey={parafTarget?.id ?? ''}
        entryTitle={
          parafTarget
            ? `${parafTarget.dateLabel} · ${parafTarget.sumberSampah}`
            : ''
        }
        entrySubtitle={
          parafTarget
            ? `Petugas pencatat: ${parafTarget.petugas} · Total masuk ${formatKgId(computeRowMasukTotal(parafTarget), false)} kg · Periode ${parafTarget.periodLabel}`
            : undefined
        }
        defaultSignerName={user.name}
        existing={parafTarget}
        saving={savingParaf}
        onClose={() => setParafTarget(null)}
        onSave={handleSaveParaf}
        onRemove={handleRemoveParaf}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.name : ''}
        deleting={deletingEntry}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeletingEntry(true);
          try {
            await handleDeleteCurrent();
            setDeleteTarget(null);
          } finally {
            setDeletingEntry(false);
          }
        }}
      />

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf pencatatan harian sampah domestik yang belum selesai"
        itemDetail={
          savedDraft ? `Tanggal ${savedDraft.data.sheetDate}` : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />
    </div>
  );
}

