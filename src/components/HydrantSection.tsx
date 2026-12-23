import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { ChecklistVerificationPanel } from './ChecklistVerificationPanel';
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
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Barcode,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  Image as ImageIcon,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { APAR_MONTHS } from '../data/aparSeed';
import {
  formatHydrantCheckSymbol,
  HYDRANT_BOX_TYPES,
  HYDRANT_CHECK_ITEMS,
  HYDRANT_DEFAULT_DEPARTMENT,
  HYDRANT_DOCUMENT_CODE,
  HYDRANT_FLOORS_ORDER,
} from '../data/hydrantConfig';
import type {
  AparCheckStatus,
  AparMonthKey,
  HydrantBoxType,
  HydrantFloorGroup,
  HseRecord,
  HydrantMonthlyInspection,
  HydrantUnit,
  SessionUser,
} from '../types/hse';
import { compressEvidencePhoto } from '../utils/aparBarcode';
import { getHydrantBarcodeValue } from '../utils/hydrantBarcode';
import { latestHydrantTestForUnit } from '../data/hydrantTestConfig';
import {
  DEFAULT_INSPECTOR_TITLE,
  signerLabel,
  signerTitleOrDefault,
} from '../utils/signerTitles';
import {
  buildHydrantInspectionCardReport,
  buildHydrantInventoryReport,
  buildHydrantRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { HydrantBarcodeLabelModal } from './HydrantBarcodeLabelModal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { SignaturePadField } from './SignaturePad';
import {
  ChecklistWizardFooter,
  ChecklistWizardStepHeader,
  type ChecklistWizardStep,
} from './ChecklistWizardNav';
import {
  getDynamicChecklistYears,
  replaceShortDateYear,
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
import { YearMonthFilter } from './YearMonthFilter';
import { extractMonth } from '../utils/yearMonthFilter';
import { buildYearOptions, countByYear } from '../utils/yearOptions';

export interface HydrantSectionHandle {
  openCreateModal: () => void;
  triggerExcelImport: () => void;
  exportCurrent: () => void;
  openCardByUnitId: (unitId: string, fromScan?: boolean) => void;
}

interface HydrantSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  hydrantUnits: HydrantUnit[];
  /** Record modul kebakaran untuk kolom Pengujian terakhir inventaris. */
  records?: HseRecord[];
  onCreateHydrant: (payload: Partial<HydrantUnit>) => Promise<void>;
  onUpdateHydrant: (id: string, payload: Partial<HydrantUnit>) => Promise<void>;
  onSaveHydrantInspection: (
    id: string,
    month: AparMonthKey,
    inspection: Omit<HydrantMonthlyInspection, 'updatedAt'>
  ) => Promise<void>;
  onDeleteHydrant: (id: string) => Promise<void>;
  onImportHydrant: (units: Partial<HydrantUnit>[]) => Promise<number>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  initialTab?: HydrantTab;
  scanPriorityMode?: boolean;
  onExitScanPriority?: () => void;
}

export type HydrantTab = 'inventory' | 'card' | 'rekap';
type ConditionFilter = 'ALL' | 'GOOD' | 'DAMAGED' | 'UNINSPECTED';

const SHORT_FLOOR_LABELS: Record<HydrantFloorGroup, string> = {
  BASEMENT: 'Basement',
  'LANTAI 1': 'Lt 1',
  'LANTAI 2': 'Lt 2',
  'LANTAI 3': 'Lt 3',
  'LANTAI 5': 'Lt 5',
  'LANTAI 6': 'Lt 6',
  'LANTAI 7': 'Lt 7',
  'LANTAI 8': 'Lt 8',
  'LANTAI 9': 'Lt 9',
  ROOFTOP: 'Rooftop',
};

function getCurrentMonthKey(): AparMonthKey {
  const idx = new Date().getMonth();
  return APAR_MONTHS[idx] ?? 'Nov';
}

function getTodayShortIndonesian(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function getLatestHydrantInspection(
  unit: HydrantUnit
): { month: AparMonthKey; data: HydrantMonthlyInspection } | null {
  for (let i = APAR_MONTHS.length - 1; i >= 0; i--) {
    const m = APAR_MONTHS[i];
    const rec = unit.inspections?.[m];
    if (rec) return { month: m, data: rec };
  }
  return null;
}

/** Saringan bulan unit: unit mempunyai inspeksi terisi pada bulan itu. */
function hydrantHasFilledInspectionInMonth(unit: HydrantUnit, monthFilter: string): boolean {
  if (monthFilter === 'SEMUA') return true;
  return Object.entries(unit.inspections ?? {}).some(([monthKey, entry]) => {
    const month =
      extractMonth(monthKey) ?? extractMonth(entry?.tanggalInspeksi);
    return month === monthFilter && isMonthlyEntryFilled(entry);
  });
}

function hasDamageInHydrantInspection(rec?: HydrantMonthlyInspection): boolean {
  if (!rec) return false;
  return HYDRANT_CHECK_ITEMS.some((item) => rec[item.key] === 'R');
}

function getHydrantCondition(unit: HydrantUnit): 'GOOD' | 'DAMAGED' | 'UNINSPECTED' {
  const latest = getLatestHydrantInspection(unit);
  if (!latest) return 'UNINSPECTED';
  return hasDamageInHydrantInspection(latest.data) ? 'DAMAGED' : 'GOOD';
}

function getBoxTypeBadgeClass(tipe: HydrantBoxType): string {
  if (tipe === 'HYDRANT OUTDOOR') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80';
  }
  return 'bg-sky-50 text-[#0054A6] border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80';
}

function getCheckCellStyle(val?: AparCheckStatus): string {
  if (val === 'B') {
    return 'bg-emerald-50 text-emerald-800 font-bold dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (val === 'R') {
    return 'bg-[#E0EEF9] text-[#003B73] font-bold dark:bg-sky-950/80 dark:text-sky-200';
  }
  if (val === 'T/A') {
    return 'bg-slate-100 text-slate-600 font-medium dark:bg-slate-800 dark:text-slate-300';
  }
  return 'text-slate-300 dark:text-slate-600';
}

interface HydrantUnitFormState {
  nomor: string;
  lantai: HydrantFloorGroup;
  lokasi: string;
  departemen: string;
  tipeBox: HydrantBoxType;
  pic: string;
  documentCode: string;
  keterangan: string;
}

function createEmptyHydrantForm(defaultFloor: HydrantFloorGroup): HydrantUnitFormState {
  return {
    nomor: '',
    lantai: defaultFloor,
    lokasi: '',
    departemen: HYDRANT_DEFAULT_DEPARTMENT,
    tipeBox: 'HYDRANT INDOOR',
    pic: 'Dedi Handoko',
    documentCode: HYDRANT_DOCUMENT_CODE,
    keterangan: 'LAYAK PAKAI',
  };
}

function createDefaultHydrantMonthForm(
  unit: HydrantUnit,
  month: AparMonthKey,
  userName: string
): Omit<HydrantMonthlyInspection, 'updatedAt'> {
  const existing = unit.inspections?.[month];
  if (existing) {
    const fullName = existing.inspectorName?.trim() || existing.paraf?.trim() || userName;
    return {
      tanggalInspeksi: existing.tanggalInspeksi || getTodayShortIndonesian(),
      itemNormal: existing.itemNormal,
      lampuIndikator: existing.lampuIndikator,
      pullPushButton: existing.pullPushButton,
      phoneJack: existing.phoneJack,
      hornSirene: existing.hornSirene,
      hoseSelang: existing.hoseSelang,
      nozzle: existing.nozzle,
      valve: existing.valve,
      paraf: fullName,
      inspectorName: fullName,
      inspectorTitle: signerTitleOrDefault(existing.inspectorTitle),
      signatureDataUrl: existing.signatureDataUrl,
      evidencePhotoUrl: existing.evidencePhotoUrl,
      evidencePhotoName: existing.evidencePhotoName,
      documentationPhotos: existing.documentationPhotos ?? [],
      catatan: existing.catatan ?? '',
    };
  }
  return {
    tanggalInspeksi: getTodayShortIndonesian(),
    itemNormal: 'B',
    lampuIndikator: 'B',
    pullPushButton: 'B',
    phoneJack: 'B',
    hornSirene: 'B',
    hoseSelang: 'B',
    nozzle: 'B',
    valve: 'B',
    paraf: userName,
    inspectorName: userName,
    inspectorTitle: DEFAULT_INSPECTOR_TITLE,
    signatureDataUrl: undefined,
    evidencePhotoUrl: undefined,
    evidencePhotoName: undefined,
    documentationPhotos: [],
    catatan: '',
  };
}

// ===== Draf otomatis ceklis Hydrant (localStorage) =====
// Isian kartu pemeriksaan bulanan (jawaban per item, foto bukti, paraf dan
// tanda tangan pemeriksa) tersimpan otomatis per unit + tahun + bulan agar
// pengisian di lapangan dapat dilanjutkan persis seperti terakhir bila
// pengguna keluar dari web app di tengah pengisian. Draf terhapus setelah
// inspeksi berhasil disimpan; kunci ceklis tanggal 1 dan koreksi Admin
// tidak berubah.
interface HydrantDraftData {
  monthForm: Omit<HydrantMonthlyInspection, 'updatedAt'>;
  wizardStep: ChecklistWizardStep;
}

function hydrantDraftKey(unitId: string, year: number, month: AparMonthKey): string {
  return `mhkn_hse_ceklis_hydrant_draft_v1:${unitId}:${year}:${month}`;
}

function slimHydrantDraft(data: HydrantDraftData): HydrantDraftData {
  return {
    ...data,
    monthForm: {
      ...data.monthForm,
      evidencePhotoUrl: undefined,
      evidencePhotoName: undefined,
      documentationPhotos: [],
      signatureDataUrl: undefined,
    },
  };
}

function parseExcelToHydrantUnits(
  rows: unknown[][],
  fallbackFloor: HydrantFloorGroup
): Partial<HydrantUnit>[] {
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const upper = row.map((c) => String(c ?? '').trim().toUpperCase());
    if (
      upper.some((c) => c === 'LOKASI' || c === 'POSISI') &&
      upper.some((c) => c === 'NOMOR' || c === 'KODE' || c === 'NO HYDRANT' || c.includes('HIDRAN'))
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const headers = rows[headerIdx].map((c) => String(c ?? '').trim().toUpperCase());
  const findCol = (...keys: string[]) =>
    headers.findIndex((h) => keys.some((k) => h === k || h.includes(k)));

  const colLokasi = findCol('LOKASI', 'POSISI');
  const colNomor = findCol('NOMOR', 'KODE', 'NO HYDRANT', 'HIDRAN');
  const colLantai = findCol('LANTAI', 'AREA');
  const colTipe = findCol('TIPE', 'JENIS', 'BOX');
  const colDept = findCol('DEPARTEMEN', 'DEPT');
  const colPic = findCol('PIC', 'PETUGAS');
  const colKet = findCol('KETERANGAN', 'CATATAN');

  let currentFloor: HydrantFloorGroup = fallbackFloor;
  const parsed: Partial<HydrantUnit>[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const firstCell = String(row[0] ?? '').trim().toUpperCase();
    if (firstCell && !/^\d+$/.test(firstCell)) {
      const matchedFloor = HYDRANT_FLOORS_ORDER.find((f) => firstCell.includes(f));
      if (matchedFloor) {
        currentFloor = matchedFloor;
        continue;
      }
      if (firstCell.includes('REKAPITULASI') || firstCell === 'TOTAL') break;
    }

    const lokasi = colLokasi >= 0 ? String(row[colLokasi] ?? '').trim() : '';
    const nomor = colNomor >= 0 ? String(row[colNomor] ?? '').trim() : '';
    if (!lokasi || !nomor) continue;

    const floorCell = colLantai >= 0 ? String(row[colLantai] ?? '').trim() : '';
    const rawTipe = colTipe >= 0 ? String(row[colTipe] ?? 'HYDRANT INDOOR').trim().toUpperCase() : 'HYDRANT INDOOR';
    const tipeBox: HydrantBoxType =
      rawTipe.includes('OUTDOOR') || rawTipe.includes('PILLAR') || rawTipe.includes('PILAR')
        ? 'HYDRANT OUTDOOR'
        : 'HYDRANT INDOOR';

    parsed.push({
      lantai: (floorCell || (tipeBox === 'HYDRANT OUTDOOR' ? 'LANTAI 1' : currentFloor)) as HydrantFloorGroup,
      lokasi: lokasi.toUpperCase(),
      nomor: nomor.toUpperCase(),
      tipeBox,
      departemen: colDept >= 0 ? String(row[colDept] ?? '').trim() || HYDRANT_DEFAULT_DEPARTMENT : HYDRANT_DEFAULT_DEPARTMENT,
      pic: colPic >= 0 ? String(row[colPic] ?? '').trim() || 'Dedi Handoko' : 'Dedi Handoko',
      keterangan: colKet >= 0 ? String(row[colKet] ?? '').trim() || 'LAYAK PAKAI' : 'LAYAK PAKAI',
    });
  }
  return parsed;
}

/** Clean technical Hydrant Box Indoor vector diagram in fire-protection red */
function HydrantBoxSchematic() {
  return (
    <div className="flex items-center justify-center py-3 px-4 bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl">
      <svg
        viewBox="0 0 380 165"
        className="w-full max-w-[350px] h-auto"
        role="img"
        aria-label="Diagram Komponen Pemeriksaan Hydrant Box Indoor"
      >
        <defs>
          <linearGradient id="mhkHydrantBox" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#991B1B" />
            <stop offset="28%" stopColor="#DC2626" />
            <stop offset="68%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
        </defs>

        {/* Cabinet Outer Frame */}
        <rect x="142" y="14" width="96" height="136" rx="5" fill="url(#mhkHydrantBox)" />
        {/* Top Alarm Panel Section */}
        <rect x="148" y="20" width="84" height="32" rx="3" fill="#7F1D1D" stroke="#FCA5A5" strokeOpacity="0.4" strokeWidth="1" />
        {/* Lampu Indikator */}
        <circle cx="162" cy="30" r="4.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.5" />
        {/* Horn (Sirene) */}
        <circle cx="190" cy="34" r="8" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.2" />
        <circle cx="190" cy="34" r="3" fill="#94A3B8" />
        {/* Pull/Push Button */}
        <rect x="210" y="24" width="14" height="14" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1" />
        <circle cx="217" cy="31" r="3.5" fill="#DC2626" />
        {/* Phone Jack */}
        <circle cx="162" cy="44" r="3" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1" />

        {/* Lower Compartment (Hose, Nozzle, Valve) */}
        <rect x="148" y="58" width="84" height="86" rx="3" fill="#FEF2F2" fillOpacity="0.93" stroke="#991B1B" strokeWidth="1" />
        {/* Hose Rack / Rolled Selang */}
        <rect x="155" y="66" width="44" height="10" rx="2" fill="#475569" />
        <path d="M159 76 L159 124 M167 76 L167 124 M175 76 L175 124 M183 76 L183 124 M191 76 L191 124" stroke="#E2E8F0" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M159 76 L159 124 M167 76 L167 124 M175 76 L175 124 M183 76 L183 124 M191 76 L191 124" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
        {/* Nozzle */}
        <path d="M204 108 L216 108 L219 132 L201 132 Z" fill="#B45309" />
        <rect x="206" y="102" width="8" height="6" rx="1" fill="#78350F" />
        {/* Valve Wheel */}
        <circle cx="214" cy="78" r="10" fill="none" stroke="#DC2626" strokeWidth="3" />
        <line x1="205" y1="78" x2="223" y2="78" stroke="#DC2626" strokeWidth="2" />
        <line x1="214" y1="69" x2="214" y2="87" stroke="#DC2626" strokeWidth="2" />
        <circle cx="214" cy="78" r="2.5" fill="#7F1D1D" />

        {/* Left Callouts */}
        <g className="fill-slate-600 dark:fill-slate-300" fontSize="9.5" fontWeight="600">
          <text x="122" y="31" textAnchor="end">Lampu Indikator</text>
          <line x1="126" y1="28" x2="157" y2="30" stroke="#94A3B8" strokeWidth="1" />

          <text x="122" y="48" textAnchor="end">Phone Jack</text>
          <line x1="126" y1="45" x2="158" y2="44" stroke="#94A3B8" strokeWidth="1" />

          <text x="122" y="96" textAnchor="end">Hose (Selang)</text>
          <line x1="126" y1="93" x2="156" y2="93" stroke="#94A3B8" strokeWidth="1" />
        </g>

        {/* Right Callouts */}
        <g className="fill-slate-600 dark:fill-slate-300" fontSize="9.5" fontWeight="600">
          <text x="258" y="24" textAnchor="start">Horn (Sirene)</text>
          <line x1="198" y1="30" x2="254" y2="21" stroke="#94A3B8" strokeWidth="1" />

          <text x="258" y="42" textAnchor="start">Pull/Push Button</text>
          <line x1="225" y1="33" x2="254" y2="39" stroke="#94A3B8" strokeWidth="1" />

          <text x="258" y="81" textAnchor="start">Valve</text>
          <line x1="225" y1="78" x2="254" y2="78" stroke="#94A3B8" strokeWidth="1" />

          <text x="258" y="122" textAnchor="start">Nozzle</text>
          <line x1="219" y1="119" x2="254" y2="119" stroke="#94A3B8" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

export const HydrantSection = forwardRef<HydrantSectionHandle, HydrantSectionProps>(
  function HydrantSection(
    {
      user,
      theme,
      customLogoUrl,
      hydrantUnits,
      records = [],
      onCreateHydrant,
      onUpdateHydrant,
      onSaveHydrantInspection,
      onDeleteHydrant,
      onImportHydrant,
      onOpenPrintReport,
      initialTab,
      scanPriorityMode = false,
      onExitScanPriority,
    },
    ref
  ) {
    const [hydrantTab, setHydrantTab] = useState<HydrantTab>(initialTab ?? 'inventory');
    useEffect(() => {
      if (initialTab) setHydrantTab(initialTab);
    }, [initialTab]);
    const [selectedFloor, setSelectedFloor] = useState<'ALL' | HydrantFloorGroup>('ALL');
    const [selectedBoxType, setSelectedBoxType] = useState<'ALL' | HydrantBoxType>('ALL');
    const [conditionFilter, setConditionFilter] = useState<ConditionFilter>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Checklist 2026 card state
    const [selectedUnitId, setSelectedUnitId] = useState<string>('');
    const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(() => getCurrentMonthKey());
    const [hydrantWizardStep, setHydrantWizardStep] = useState<ChecklistWizardStep>(1);
    const [monthForm, setMonthForm] = useState<Omit<HydrantMonthlyInspection, 'updatedAt'> | null>(null);
    // Draf otomatis ceklis Hydrant berjalan (per unit + tahun + bulan)
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<HydrantDraftData> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');
    const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_hydrant_draft_v1:none');
    const [savingInspection, setSavingInspection] = useState(false);
    const [inspectionToast, setInspectionToast] = useState<string | null>(null);
    const [inspectionError, setInspectionError] = useState<string | null>(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [barcodeLabelUnit, setBarcodeLabelUnit] = useState<HydrantUnit | null>(null);
    const [zoomedPhoto, setZoomedPhoto] = useState<{ url: string; caption: string } | null>(null);
    const [scanBanner, setScanBanner] = useState<string | null>(null);

    const cameraInputRef = useRef<HTMLInputElement | null>(null);
    const galleryInputRef = useRef<HTMLInputElement | null>(null);
    const excelInputRef = useRef<HTMLInputElement | null>(null);

    // Add / Edit Hydrant Unit Modal state
    const [unitModalMode, setUnitModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
    const [editingUnit, setEditingUnit] = useState<HydrantUnit | null>(null);
    const [unitForm, setUnitForm] = useState<HydrantUnitFormState>(() =>
      createEmptyHydrantForm('BASEMENT')
    );
    const [savingUnit, setSavingUnit] = useState(false);
    const [unitFormError, setUnitFormError] = useState<string | null>(null);

    // Excel import feedback
    const [importing, setImporting] = useState(false);
    const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const isDark = theme === 'dark';
    const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
    const chartTickColor = isDark ? '#94A3B8' : '#475569';
    const logoSrc = customLogoUrl || (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);
    const currentMonthKey = getCurrentMonthKey();

    const sortedUnits = useMemo(() => {
      const floorRank = new Map(HYDRANT_FLOORS_ORDER.map((f, i) => [f, i]));
      return [...hydrantUnits].sort((a, b) => {
        const fa = floorRank.get(a.lantai) ?? 99;
        const fb = floorRank.get(b.lantai) ?? 99;
        if (fa !== fb) return fa - fb;
        return a.no - b.no;
      });
    }, [hydrantUnits]);

    useEffect(() => {
      if (!selectedUnitId && sortedUnits.length > 0) {
        setSelectedUnitId(sortedUnits[0].id);
      } else if (
        selectedUnitId &&
        !sortedUnits.some((u) => u.id === selectedUnitId) &&
        sortedUnits.length > 0
      ) {
        setSelectedUnitId(sortedUnits[0].id);
      } else if (sortedUnits.length === 0 && selectedUnitId) {
        setSelectedUnitId('');
      }
    }, [selectedUnitId, sortedUnits]);

    const activeCardUnit = useMemo(
      () => sortedUnits.find((u) => u.id === selectedUnitId) ?? sortedUnits[0] ?? null,
      [sortedUnits, selectedUnitId]
    );

    // Unit checklist per tahun: tahun tanpa salinan unit tampil kosong.
    const yearCardUnit = useMemo(() => {
      if (!activeCardUnit) return null;
      if (activeCardUnit.year === selectedYear) return activeCardUnit;
      return hydrantUnits.find((u) => u.nomor === activeCardUnit.nomor && u.year === selectedYear) ?? null;
    }, [activeCardUnit, hydrantUnits, selectedYear]);

    // ===== Draf otomatis ceklis Hydrant =====
    const draftFingerprint = useMemo(
      () => (monthForm ? JSON.stringify(monthForm) : ''),
      [monthForm]
    );
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
      setSavedAt: setDraftSavedAt,
    } = useFormDraftAutosave<HydrantDraftData>({
      key: loadedDraftKey,
      // Selama banner draf tampil, autosave ditahan agar draf lama tidak
      // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
      enabled: Boolean(activeCardUnit && monthForm) && !draftBannerVisible,
      fingerprint: draftFingerprint,
      initialFingerprint,
      buildDraft: () => ({
        monthForm: monthForm as Omit<HydrantMonthlyInspection, 'updatedAt'>,
        wizardStep: hydrantWizardStep,
      }),
      slim: slimHydrantDraft,
      onSaved: (savedAt, photosDropped) => {
        const data = draftFlushRef.current.data;
        if (data) setSavedDraft({ savedAt, photosDropped, data });
      },
    });
    // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
    // berpindah unit/periode atau komponen ditutup sebelum jeda autosave.
    const draftFlushRef = useRef<{
      key: string;
      data: HydrantDraftData | null;
      fingerprint: string;
      initialFingerprint: string;
    }>({ key: loadedDraftKey, data: null, fingerprint: '', initialFingerprint: '' });
    if (monthForm) {
      draftFlushRef.current = {
        key: loadedDraftKey,
        data: { monthForm, wizardStep: hydrantWizardStep },
        fingerprint: draftFingerprint,
        initialFingerprint,
      };
    }
    const flushCurrentDraft = () => {
      const ctx = draftFlushRef.current;
      if (ctx.data && ctx.fingerprint !== ctx.initialFingerprint) {
        writeFormDraft(ctx.key, ctx.data, slimHydrantDraft);
      }
    };

    const resumeDraft = () => {
      if (!savedDraft) return;
      setMonthForm(savedDraft.data.monthForm);
      setHydrantWizardStep(savedDraft.data.wizardStep);
      setInitialFingerprint(JSON.stringify(savedDraft.data.monthForm));
      resetDraftTouched();
      setDraftSavedAt(savedDraft.savedAt);
      setDraftBannerVisible(false);
      setInspectionError(null);
    };

    const discardDraft = () => {
      clearFormDraft(loadedDraftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setDraftDiscardOpen(false);
    };

    useEffect(() => {
      if (activeCardUnit) {
        const key = hydrantDraftKey(activeCardUnit.id, selectedYear, selectedMonth);
        const nextForm = createDefaultHydrantMonthForm(
          yearCardUnit ?? { ...activeCardUnit, inspections: {} },
          selectedMonth,
          user.name
        );
        setMonthForm(nextForm);
        setInspectionError(null);
        setHydrantWizardStep(1);
        setLoadedDraftKey(key);
        const fp = JSON.stringify(nextForm);
        setInitialFingerprint(fp);
        resetDraftTouched();
        const existingDraft = readFormDraft<HydrantDraftData>(key);
        if (existingDraft && JSON.stringify(existingDraft.data.monthForm) !== fp) {
          setSavedDraft(existingDraft);
          setDraftBannerVisible(true);
        } else {
          if (existingDraft) clearFormDraft(key);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
      } else {
        setMonthForm(null);
      }
      return () => {
        flushCurrentDraft();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeCardUnit, yearCardUnit, selectedMonth, user.name]);

    // Kunci ceklis bulanan: pengisian hanya aktif pada tanggal 1 untuk bulan berjalan.
    // Jalur koreksi Admin HSE membuka periode terkunci (selain masa depan)
    // dalam sesi ini setelah alasan tertulis diisi; penyimpanan mencatat jejak.
    const monthlyMonthIndex = aparMonthKeyToIndex(selectedMonth);
    const monthlyLock = getMonthlyPeriodLockState(selectedYear, monthlyMonthIndex);
    const monthlyFilled = isMonthlyEntryFilled(yearCardUnit?.inspections?.[selectedMonth]);
    const monthlyPeriodKey = monthlyCorrectionKey('hydrant', selectedYear, monthlyMonthIndex);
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
      'hydrant',
      selectedYear,
      monthlyMonthIndex
    );
    const handleStartCorrection = (reason: string) => {
      setCorrectionSession({ key: monthlyPeriodKey, reason });
      setInspectionError(null);
    };
    const handleCancelCorrection = () => setCorrectionSession(null);
    const recordCorrectionIfActive = async (): Promise<boolean> => {
      if (!correctionActive || !correctionSession) return false;
      const result = await recordMonthlyCorrection(
        'hydrant',
        selectedYear,
        monthlyMonthIndex,
        correctionSession.reason
      );
      setMonthlyCorrectionsMap(result.monthlyChecklistCorrections);
      return true;
    };


    const hydrantStats = useMemo(() => {
      const total = sortedUnits.length;
      const indoor = sortedUnits.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length;
      const outdoor = sortedUnits.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length;
      const inspectedThisMonth = sortedUnits.filter((u) => Boolean(u.inspections?.[currentMonthKey])).length;
      const inspectedAny = sortedUnits.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
      const damaged = sortedUnits.filter((u) => getHydrantCondition(u) === 'DAMAGED').length;
      return { total, indoor, outdoor, inspectedThisMonth, inspectedAny, damaged };
    }, [sortedUnits, currentMonthKey]);

    const floorCounts = useMemo(() => {
      const map: Record<string, number> = {};
      for (const f of HYDRANT_FLOORS_ORDER) map[f] = 0;
      for (const u of sortedUnits) map[u.lantai] = (map[u.lantai] ?? 0) + 1;
      return map;
    }, [sortedUnits]);

    const filteredUnits = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return sortedUnits.filter((u) => {
        if (selectedFloor !== 'ALL' && u.lantai !== selectedFloor) return false;
        if (selectedBoxType !== 'ALL' && u.tipeBox !== selectedBoxType) return false;
        if (conditionFilter !== 'ALL' && getHydrantCondition(u) !== conditionFilter) return false;
        if (q) {
          const hay = `${u.nomor} ${u.lokasi} ${u.lantai} ${u.tipeBox} ${u.departemen} ${u.keterangan ?? ''} ${u.pic}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [sortedUnits, selectedFloor, selectedBoxType, conditionFilter, searchQuery]);

    // Saringan Tahun+Bulan daftar unit: tahun menyaring unit.year, bulan
    // berarti unit mempunyai inspeksi terisi pada bulan itu. Hanya daftar
    // yang terlihat yang dipersempit; statistik, rekap, dan ekspor tetap
    // memakai cakupan sortedUnits/filteredUnits.
    const [ymYear, setYmYear] = useState<string>('SEMUA');
    const [ymMonth, setYmMonth] = useState<string>('SEMUA');
    const ymYears = useMemo(
      () => buildYearOptions(sortedUnits.map((u) => u.year)),
      [sortedUnits]
    );
    const ymYearCounts = useMemo(
      () => countByYear(sortedUnits, (u) => u.year ?? null),
      [sortedUnits]
    );
    const visibleUnits = useMemo(
      () =>
        filteredUnits.filter(
          (u) =>
            (ymYear === 'SEMUA' || u.year === Number(ymYear)) &&
            hydrantHasFilledInspectionInMonth(u, ymMonth)
        ),
      [filteredUnits, ymYear, ymMonth]
    );

    const rekapRows = useMemo(() => {
      return HYDRANT_FLOORS_ORDER.map((floor) => {
        const items = sortedUnits.filter((u) => u.lantai === floor);
        const indoor = items.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length;
        const outdoor = items.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length;
        const inspected = items.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
        const damaged = items.filter((u) => getHydrantCondition(u) === 'DAMAGED').length;
        const pct = items.length > 0 ? Math.round((inspected / items.length) * 100) : 0;
        return {
          floor,
          shortLabel: SHORT_FLOOR_LABELS[floor] ?? floor,
          total: items.length,
          indoor,
          outdoor,
          inspected,
          damaged,
          pct,
        };
      });
    }, [sortedUnits]);

    const openInspectionCard = (unit: HydrantUnit) => {
      setSelectedUnitId(unit.id);
      setHydrantTab('card');
    };

    const openCreateHydrantModal = () => {
      setEditingUnit(null);
      setUnitForm(createEmptyHydrantForm(selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor));
      setUnitFormError(null);
      setUnitModalMode('create');
    };

    const openEditHydrantModal = (unit: HydrantUnit) => {
      setEditingUnit(unit);
      setUnitForm({
        nomor: unit.nomor,
        lantai: unit.lantai,
        lokasi: unit.lokasi,
        departemen: unit.departemen || HYDRANT_DEFAULT_DEPARTMENT,
        tipeBox: unit.tipeBox,
        pic: unit.pic,
        documentCode: unit.documentCode || HYDRANT_DOCUMENT_CODE,
        keterangan: unit.keterangan ?? '',
      });
      setUnitFormError(null);
      setUnitModalMode('edit');
    };

    const handleExportCurrent = () => {
      if (hydrantTab === 'card' && activeCardUnit) {
        onOpenPrintReport(buildHydrantInspectionCardReport(activeCardUnit, user.name));
        return;
      }
      if (hydrantTab === 'rekap') {
        onOpenPrintReport(buildHydrantRekapReport(sortedUnits, user.name));
        return;
      }
      onOpenPrintReport(
        buildHydrantInventoryReport(filteredUnits, {
          floorLabel: selectedFloor === 'ALL' ? 'Semua Lantai' : selectedFloor,
          preparedBy: user.name,
          latestTestByUnitId: Object.fromEntries(
            filteredUnits.map((u) => {
              const t = latestHydrantTestForUnit(u, records);
              return [u.id, t ? `${t.dateLabel} — ${t.detail}` : 'Belum pernah diuji'];
            })
          ),
        })
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreateHydrantModal,
      triggerExcelImport: () => excelInputRef.current?.click(),
      exportCurrent: handleExportCurrent,
      openCardByUnitId: (unitId: string, fromScan = false) => {
        const target = hydrantUnits.find((u) => u.id === unitId);
        if (target) {
          setSelectedUnitId(target.id);
          setHydrantTab('card');
          if (fromScan) {
            setScanBanner(
              `Barcode ${getHydrantBarcodeValue(target)} berhasil dipindai — Checklist Hydrant ${target.nomor} (${target.lokasi}) dibuka.`
            );
          }
        }
      },
    }));

    const handleSaveUnitForm = async (e: React.FormEvent) => {
      e.preventDefault();
      setUnitFormError(null);
      if (!unitForm.nomor.trim() || !unitForm.lokasi.trim()) {
        setUnitFormError('Nomor Hydrant dan Lokasi wajib diisi.');
        return;
      }

      setSavingUnit(true);
      try {
        const payload: Partial<HydrantUnit> = {
          nomor: unitForm.nomor.trim().toUpperCase(),
          lantai: unitForm.lantai,
          lokasi: unitForm.lokasi.trim().toUpperCase(),
          departemen: unitForm.departemen.trim() || HYDRANT_DEFAULT_DEPARTMENT,
          tipeBox: unitForm.tipeBox,
          pic: unitForm.pic.trim() || 'Dedi Handoko',
          documentCode: unitForm.documentCode.trim() || HYDRANT_DOCUMENT_CODE,
          keterangan: unitForm.keterangan.trim(),
        };
        if (unitModalMode === 'create') {
          await onCreateHydrant(payload);
        } else if (editingUnit) {
          await onUpdateHydrant(editingUnit.id, payload);
        }
        setUnitModalMode('closed');
        setEditingUnit(null);
      } catch (err) {
        setUnitFormError(err instanceof Error ? err.message : 'Gagal menyimpan data Hydrant.');
      } finally {
        setSavingUnit(false);
      }
    };

    const [confirmDeleteHydrant, setConfirmDeleteHydrant] = useState(false);

    const handleDeleteCurrentUnit = async () => {
      if (!editingUnit) return;
      setSavingUnit(true);
      setUnitFormError(null);
      try {
        await onDeleteHydrant(editingUnit.id);
        setConfirmDeleteHydrant(false);
        setUnitModalMode('closed');
        setEditingUnit(null);
      } catch (err) {
        setUnitFormError(err instanceof Error ? err.message : 'Gagal menghapus unit Hydrant.');
      } finally {
        setSavingUnit(false);
      }
    };

    const handleEvidencePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (monthlyLocked) {
        e.target.value = '';
        setInspectionError(getMonthlyLockMessage(monthlyLock, monthlyFilled));
        return;
      }
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setInspectionError('File bukti pemeriksaan harus berupa gambar (JPG, PNG, atau WebP).');
        return;
      }
      setUploadingPhoto(true);
      setInspectionError(null);
      try {
        const compressedDataUrl = await compressEvidencePhoto(file, 1280, 0.78);
        setMonthForm((prev) =>
          prev
            ? {
                ...prev,
                evidencePhotoUrl: compressedDataUrl,
                evidencePhotoName: file.name,
              }
            : prev
        );
      } catch (err) {
        setInspectionError(
          err instanceof Error ? err.message : 'Gagal memproses foto bukti pemeriksaan.'
        );
      } finally {
        setUploadingPhoto(false);
      }
    };

    const handleSaveMonthlyInspection = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeCardUnit || !monthForm) return;
      if (monthlyLocked) {
        setInspectionError(getMonthlyLockMessage(monthlyLock, monthlyFilled));
        return;
      }
      setInspectionError(null);
      setInspectionToast(null);

      const fullName = (monthForm.inspectorName || monthForm.paraf || '').trim();
      if (!monthForm.evidencePhotoUrl) {
        setHydrantWizardStep(2);
        setInspectionError(
          'Foto bukti pemeriksaan Hydrant wajib diunggah agar inspeksi tervalidasi.'
        );
        return;
      }
      if (fullName.length < 3) {
        setHydrantWizardStep(3);
        setInspectionError(
          'Nama lengkap petugas pemeriksa wajib diisi (minimal 3 karakter, bukan inisial).'
        );
        return;
      }
      if (!monthForm.signatureDataUrl) {
        setHydrantWizardStep(3);
        setInspectionError(
          'Coretan paraf / tanda tangan digital petugas wajib diisi sebelum menyimpan.'
        );
        return;
      }

      setSavingInspection(true);
      try {
        await onSaveHydrantInspection(activeCardUnit.id, selectedMonth, {
          ...monthForm,
          inspectorName: fullName,
          inspectorTitle: signerTitleOrDefault(monthForm.inspectorTitle),
          paraf: fullName,
          year: selectedYear,
        } as typeof monthForm & { year: number });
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
            setInspectionError(
              'Data koreksi tersimpan, tetapi jejak koreksi gagal dicatat. Simpan kembali untuk mencatat jejak koreksi.'
            );
          }
        }
        setHydrantWizardStep(1);
        setInspectionToast(
          `Checklist ${selectedMonth} ${activeCardUnit.year} oleh ${fullName} untuk Hydrant ${activeCardUnit.nomor} tersimpan lengkap dengan bukti foto & TTD digital.${correctionRecorded ? ' Tercatat sebagai koreksi Admin HSE.' : ''}`
        );
        window.setTimeout(() => setInspectionToast(null), 5000);
      } catch (err) {
        setInspectionError(err instanceof Error ? err.message : 'Gagal menyimpan inspeksi Hydrant.');
      } finally {
        setSavingInspection(false);
      }
    };

    const handleSetAllGood = () => {
      if (!activeCardUnit || !monthForm || monthlyLocked) return;
      const fullName = (monthForm.inspectorName || monthForm.paraf || '').trim() || user.name;
      setMonthForm({
        ...monthForm,
        tanggalInspeksi: monthForm.tanggalInspeksi || getTodayShortIndonesian(),
        itemNormal: 'B',
        lampuIndikator: 'B',
        pullPushButton: 'B',
        phoneJack: 'B',
        hornSirene: 'B',
        hoseSelang: 'B',
        nozzle: 'B',
        valve: 'B',
        paraf: fullName,
        inspectorName: fullName,
        catatan: monthForm.catatan || 'Baik',
      });
    };

    const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setImporting(true);
      setImportFeedback(null);
      try {
        const XLSX = await import('xlsx');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const fallbackFloor: HydrantFloorGroup = selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor;
        const allUnits: Partial<HydrantUnit>[] = [];
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
          allUnits.push(...parseExcelToHydrantUnits(rows, fallbackFloor));
        }
        if (allUnits.length === 0) {
          throw new Error(
            'Tidak ditemukan kolom inventaris Hydrant yang sesuai (NOMOR, LOKASI, LANTAI, TIPE) pada file Excel.'
          );
        }
        const importedCount = await onImportHydrant(allUnits);
        setImportFeedback({
          type: 'ok',
          text: `Berhasil meng-import ${importedCount} unit Hydrant baru dari ${file.name}.`,
        });
      } catch (err) {
        setImportFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal meng-import file Excel Hydrant.',
        });
      } finally {
        setImporting(false);
      }
    };

    const activeUnitIndex = activeCardUnit
      ? sortedUnits.findIndex((u) => u.id === activeCardUnit.id)
      : -1;

    return (
      <div className="flex flex-col gap-5">
        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleExcelImport}
          className="hidden"
        />

        {importFeedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
              importFeedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
            }`}
          >
            <span>{importFeedback.text}</span>
            <button
              type="button"
              onClick={() => setImportFeedback(null)}
              aria-label="Tutup pesan import"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Summary Strip */}
        {!scanPriorityMode && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Unit Hydrant</p>
            <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
              {hydrantStats.total}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {HYDRANT_FLOORS_ORDER.length} Area &amp; Lantai MHKN
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Hydrant Indoor</p>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {hydrantStats.indoor}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Lantai 10 s/d Basement
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Hydrant Outdoor</p>
            <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
              {hydrantStats.outdoor}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Halaman Utara &amp; Selatan
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Terinspeksi ({currentMonthKey} 2026)
            </p>
            <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
              {hydrantStats.inspectedThisMonth}
              <span className="text-sm font-normal text-slate-400">/{hydrantStats.total}</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {hydrantStats.inspectedAny} unit memiliki riwayat 2026
            </p>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Temuan Kondisi Rusak (X)</p>
            <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
              {hydrantStats.damaged}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {hydrantStats.damaged === 0 ? 'Tidak ada temuan rusak' : 'Perlu tindak lanjut FMSGA'}
            </p>
          </div>
        </div>
        )}

        {/* Hydrant Sub-View Tabs (Identical to APAR) */}
        {!scanPriorityMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setHydrantTab('inventory')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                hydrantTab === 'inventory'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Inventaris Hydrant ({hydrantStats.total})</span>
            </button>
            <button
              type="button"
              onClick={() => setHydrantTab('card')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                hydrantTab === 'card'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Checklist Hydrant 2026</span>
            </button>
            <button
              type="button"
              onClick={() => setHydrantTab('rekap')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                hydrantTab === 'rekap'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Rekapitulasi &amp; Analitik</span>
            </button>
          </div>

          {importing && (
            <span className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
              Sedang meng-import file Excel Hydrant...
            </span>
          )}
        </div>
        )}

        {/* SUB-TAB 1: INVENTARIS HYDRANT */}
        {(hydrantTab === 'inventory' || scanPriorityMode) && (
          <div className={`space-y-4 ${scanPriorityMode ? 'order-2' : ''}`}>
            {scanPriorityMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Data Inventaris Hydrant ({hydrantStats.total} Unit)
                  </h3>
                </div>
                {onExitScanPriority && (
                  <button
                    type="button"
                    onClick={onExitScanPriority}
                    className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Tampilkan Rekap &amp; Ringkasan Lengkap
                  </button>
                )}
              </div>
            )}
            {/* Floor Filter Strip */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedFloor('ALL')}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    selectedFloor === 'ALL'
                      ? 'bg-[#0054A6] text-white border-[#0054A6]'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                  }`}
                >
                  Semua Lantai ({hydrantStats.total})
                </button>
                {HYDRANT_FLOORS_ORDER.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setSelectedFloor(fl)}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      selectedFloor === fl
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'bg-white dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-[#0054A6]/50'
                    }`}
                  >
                    {SHORT_FLOOR_LABELS[fl] ?? fl}{' '}
                    <span className="font-mono opacity-80">({floorCounts[fl] ?? 0})</span>
                  </button>
                ))}
              </div>

              {/* Search & Secondary Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <div className="relative lg:col-span-5">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor hydrant, lokasi, lantai, PIC..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <select
                  aria-label="Filter tipe hydrant"
                  value={selectedBoxType}
                  onChange={(e) => setSelectedBoxType(e.target.value as 'ALL' | HydrantBoxType)}
                  className="lg:col-span-3 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                >
                  <option value="ALL">Semua Tipe Hydrant</option>
                  {HYDRANT_BOX_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter kondisi inspeksi hydrant"
                  value={conditionFilter}
                  onChange={(e) => setConditionFilter(e.target.value as ConditionFilter)}
                  className="lg:col-span-4 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                >
                  <option value="ALL">Semua Status Inspeksi</option>
                  <option value="GOOD">Kondisi Baik (✓)</option>
                  <option value="DAMAGED">Ada Temuan Rusak (X)</option>
                  <option value="UNINSPECTED">Belum Diinspeksi 2026</option>
                </select>
              </div>

              <YearMonthFilter
                idPrefix="hydrant-unit"
                className="mt-2.5"
                year={ymYear}
                month={ymMonth}
                onYearChange={setYmYear}
                onMonthChange={setYmMonth}
                years={ymYears}
                yearCounts={ymYearCounts}
                totalCount={filteredUnits.length}
                shownCount={visibleUnits.length}
                countNoun="unit"
              />
            </div>

            {/* Empty Inventory Onboarding OR Live Inventory Table */}
            {sortedUnits.length === 0 ? (
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-red-600/10 dark:bg-red-500/15 flex items-center justify-center shrink-0">
                      <Droplets className="w-6 h-6 text-red-600 dark:text-red-400" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0054A6] dark:text-sky-400">
                        Inventaris Hydrant MHKN · Belum Ada Data
                      </p>
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                        Mulai Input Inventaris Hydrant Box Indoor
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl leading-relaxed">
                        Data inventaris Hydrant masih kosong. Tambahkan unit Hydrant satu per satu atau import file
                        Excel (kolom <span className="font-mono font-semibold">NOMOR</span>,{' '}
                        <span className="font-mono font-semibold">LOKASI</span>,{' '}
                        <span className="font-mono font-semibold">LANTAI</span>,{' '}
                        <span className="font-mono font-semibold">TIPE</span>). Setiap unit otomatis mendapatkan{' '}
                        <strong>Barcode &amp; QR Code</strong> serta <strong>Checklist Hydrant 2026</strong>{' '}
                        ({HYDRANT_DOCUMENT_CODE}).
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => excelInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00A651]" />
                      <span>Import Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={openCreateHydrantModal}
                      className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Hydrant Pertama</span>
                    </button>
                  </div>
                </div>

                {/* Official 8-Item Checklist Standard Overview */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Standar 8 Item Pemeriksaan Bulanan — CHECKLIST HYDRANT BOX INDOOR ({HYDRANT_DOCUMENT_CODE})
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Dilengkapi foto bukti pemeriksaan, nama lengkap petugas, tanda tangan digital, dan kolom keterangan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHydrantTab('card')}
                      className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Lihat Pratinjau Template Checklist</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {HYDRANT_CHECK_ITEMS.map((item, idx) => (
                      <div
                        key={item.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-2.5"
                      >
                        <p className="text-[10px] font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                          ITEM #{idx + 1}
                        </p>
                        <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{item.label}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          Standar: <span className="font-medium text-[#007A3D] dark:text-emerald-400">{item.standard}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Menampilkan <span className="font-mono text-[#0054A6] dark:text-sky-400">{visibleUnits.length}</span>{' '}
                    dari {sortedUnits.length} unit Hydrant
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Klik &ldquo;Checklist 2026&rdquo; untuk mengisi pemeriksaan bulanan
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1080px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        <th className="py-3 px-3 w-12">No</th>
                        <th className="py-3 px-3">Nomor</th>
                        <th className="py-3 px-3">Lantai / Area</th>
                        <th className="py-3 px-3">Posisi / Lokasi</th>
                        <th className="py-3 px-3">Jenis</th>
                        <th className="py-3 px-3">Departemen</th>
                        <th className="py-3 px-3">Status Inspeksi</th>
                        <th className="py-3 px-3">Pengujian</th>
                        <th className="py-3 px-3">Keterangan</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {visibleUnits.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                            Tidak ada unit Hydrant yang cocok dengan filter pencarian.
                          </td>
                        </tr>
                      ) : (
                        visibleUnits.map((unit, idx) => {
                          const latest = getLatestHydrantInspection(unit);
                          const cond = getHydrantCondition(unit);
                          return (
                            <tr
                              key={unit.id}
                              className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                                {unit.nomor}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {unit.lantai}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                                {unit.lokasi}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold ${getBoxTypeBadgeClass(
                                    unit.tipeBox
                                  )}`}
                                >
                                  {unit.tipeBox}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {unit.departemen || HYDRANT_DEFAULT_DEPARTMENT}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {cond === 'GOOD' && latest ? (
                                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                                    Baik (✓) · {latest.month} ({latest.data.inspectorName || latest.data.paraf})
                                  </span>
                                ) : cond === 'DAMAGED' && latest ? (
                                  <span className="text-[#0054A6] dark:text-sky-300 font-semibold">
                                    Temuan Rusak (X) · {latest.month}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 dark:text-slate-500">Belum diinspeksi</span>
                                )}
                                <div className="mt-1">
                                  <DataVerificationControl dataKind="hydrant-unit" dataId={unit.id} user={user} compact />
                                </div>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {(() => {
                                  const lastTest = latestHydrantTestForUnit(unit, records);
                                  return lastTest ? (
                                    <>
                                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                                        {lastTest.dateLabel}
                                      </span>
                                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {lastTest.detail}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-slate-400 dark:text-slate-500">Belum pernah diuji</span>
                                  );
                                })()}
                              </td>
                              <td title={unit.keterangan?.trim() || undefined} className="py-2.5 px-3 text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                                {unit.keterangan?.trim() || '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      openInspectionCard(unit);
                                      if (scanPriorityMode) {
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                      }
                                    }}
                                    className="h-8 px-2.5 rounded-md bg-[#00A651]/10 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    <span>Checklist 2026</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBarcodeLabelUnit(unit)}
                                    title={`Lihat & cetak Barcode ${getHydrantBarcodeValue(unit)}`}
                                    aria-label={`Lihat Barcode unit ${unit.nomor}`}
                                    className="h-8 px-2 rounded-md border border-[#0054A6]/25 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Barcode className="w-3.5 h-3.5" />
                                    <span className="hidden xl:inline">Barcode</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditHydrantModal(unit)}
                                    aria-label={`Edit unit ${unit.nomor}`}
                                    className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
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
            )}
          </div>
        )}

        {/* SUB-TAB 2: CHECKLIST HYDRANT BOX INDOOR 2026 */}
        {(hydrantTab === 'card' || scanPriorityMode) && (
          <div className={`space-y-4 ${scanPriorityMode ? 'order-1' : ''}`}>
            {!activeCardUnit || !monthForm ? (
              /* Clean Template Preview when 0 Hydrant units exist yet */
              <div className="space-y-4">
                <div className="bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#003B73] dark:text-sky-200">
                      Pratinjau Template Checklist Hydrant Box Indoor 2026 ({HYDRANT_DOCUMENT_CODE})
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Tambahkan unit Hydrant pertama agar petugas dapat mengisi checklist bulanan, mengunggah bukti
                      foto, membubuhkan TTD digital, dan mencetak Barcode Hydrant.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateHydrantModal}
                    className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Hydrant Pertama</span>
                  </button>
                </div>

                <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
                  <div className="bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#007D57] px-5 py-3 flex items-center justify-between gap-3">
                    <h3 className="font-display font-bold text-base text-white tracking-wide">
                      Checklist Hydrant Box Indoor 2026
                    </h3>
                    <span className="px-2.5 py-1 rounded-md bg-white/15 text-white font-mono text-[11px] font-semibold">
                      {HYDRANT_DOCUMENT_CODE}
                    </span>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <img
                        src={logoSrc}
                        alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                        className={`h-10 w-auto max-w-[165px] object-contain self-start bg-transparent ${
                          customLogoUrl && isDark ? 'brightness-0 invert' : ''
                        }`}
                      />
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs flex-1 sm:max-w-md">
                        <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400">Departemen</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {HYDRANT_DEFAULT_DEPARTMENT}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400">Tahun</span>
                          <span className="font-mono font-bold text-[#0054A6] dark:text-sky-300">2026</span>
                        </div>
                        <div className="col-span-2 flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400">Lokasi</span>
                          <span className="italic text-slate-400">Belum ada unit Hydrant terdaftar</span>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                      <table className="w-full border-collapse text-xs min-w-[880px]">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                            <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-900 py-2.5 px-3 text-left font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 min-w-[175px]">
                              ITEM CHECK &amp; STANDAR
                            </th>
                            {APAR_MONTHS.map((m) => (
                              <th
                                key={m}
                                className="py-2.5 px-2 text-center font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 last:border-r-0 min-w-[60px]"
                              >
                                {m}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                          <tr>
                            <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                              Tanggal Inspeksi
                            </td>
                            {APAR_MONTHS.map((m) => (
                              <td
                                key={m}
                                className="py-2 px-2 text-center text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                              >
                                —
                              </td>
                            ))}
                          </tr>
                          {HYDRANT_CHECK_ITEMS.map((item) => (
                            <tr key={item.key}>
                              <td className="sticky left-0 z-10 py-2 px-3 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                                <p className="font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                                  {item.label}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                                  {item.standard}
                                </p>
                              </td>
                              {APAR_MONTHS.map((m) => (
                                <td
                                  key={m}
                                  className="py-2 px-2 text-center text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                                >
                                  ·
                                </td>
                              ))}
                            </tr>
                          ))}
                          <tr>
                            <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                              Paraf &amp; Nama (TTD)
                            </td>
                            {APAR_MONTHS.map((m) => (
                              <td
                                key={m}
                                className="py-2 px-2 text-center text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                              >
                                —
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                              Bukti Foto
                            </td>
                            {APAR_MONTHS.map((m) => (
                              <td
                                key={m}
                                className="py-2 px-2 text-center text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                              >
                                —
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                              Keterangan
                            </td>
                            {APAR_MONTHS.map((m) => (
                              <td
                                key={m}
                                className="py-2 px-2 text-center text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                              >
                                —
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-center text-xs font-semibold">
                      <div className="py-1.5 bg-[#00A651] text-white">✓ = Kondisi Baik</div>
                      <div className="py-1.5 bg-[#003B73] text-white">X = Kondisi Rusak</div>
                      <div className="py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        T/A = Tidak Ada
                      </div>
                    </div>

                    <HydrantBoxSchematic />
                  </div>
                </div>
              </div>
            ) : (
              /* Active Hydrant Unit Checklist Card + Interactive Form */
              <div className="space-y-4">
                {/* Unit Navigator Bar */}
                <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <button
                      type="button"
                      disabled={activeUnitIndex <= 0}
                      onClick={() => {
                        if (activeUnitIndex > 0) setSelectedUnitId(sortedUnits[activeUnitIndex - 1].id);
                      }}
                      aria-label="Hydrant sebelumnya"
                      className="h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <select
                      aria-label="Pilih unit Hydrant"
                      value={activeCardUnit.id}
                      onChange={(e) => setSelectedUnitId(e.target.value)}
                      className="flex-1 min-w-[260px] max-w-lg h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {HYDRANT_FLOORS_ORDER.map((floor) => {
                        const group = sortedUnits.filter((u) => u.lantai === floor);
                        if (group.length === 0) return null;
                        return (
                          <optgroup key={floor} label={`${floor} (${group.length} Hydrant)`}>
                            {group.map((u) => (
                              <option key={u.id} value={u.id}>
                                #{u.no} · {u.nomor} — {u.lokasi} ({u.tipeBox})
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>

                    <button
                      type="button"
                      disabled={activeUnitIndex === -1 || activeUnitIndex >= sortedUnits.length - 1}
                      onClick={() => {
                        if (activeUnitIndex >= 0 && activeUnitIndex < sortedUnits.length - 1) {
                          setSelectedUnitId(sortedUnits[activeUnitIndex + 1].id);
                        }
                      }}
                      aria-label="Hydrant berikutnya"
                      className="h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setBarcodeLabelUnit(activeCardUnit)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#0054A6]/30 dark:border-sky-700 bg-sky-50/70 dark:bg-sky-950/40 text-[#0054A6] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Barcode className="w-3.5 h-3.5" />
                      <span>Label Barcode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditHydrantModal(activeCardUnit)}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Info Unit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(buildHydrantInspectionCardReport(activeCardUnit, user.name))
                      }
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Export Kartu Ini</span>
                    </button>
                  </div>
                </div>

                {scanBanner && (
                  <div className="rounded-xl px-4 py-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-medium flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                      <span>{scanBanner}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setScanBanner(null)}
                      aria-label="Tutup pemberitahuan scan"
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* Left 7 Columns: Official Checklist Hydrant Box Indoor 2026 Sheet */}
                  <div
                    className={`xl:col-span-7 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs ${
                      scanPriorityMode ? 'order-2 xl:order-2' : 'order-2 xl:order-1'
                    }`}
                  >
                    <div className="bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#007D57] px-5 py-3 flex items-center justify-between gap-3">
                      <h3 className="font-display font-bold text-base text-white tracking-wide">
                        Checklist{' '}
                        {activeCardUnit.tipeBox === 'HYDRANT INDOOR'
                          ? 'Hydrant Box Indoor'
                          : 'Hydrant Outdoor'}{' '}
                        {activeCardUnit.year}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setBarcodeLabelUnit(activeCardUnit)}
                        className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Barcode className="w-3.5 h-3.5" />
                        <span>{getHydrantBarcodeValue(activeCardUnit)}</span>
                      </button>
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Logo + Unit Metadata */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <img
                          src={logoSrc}
                          alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                          className={`h-10 w-auto max-w-[165px] object-contain self-start bg-transparent ${
                            customLogoUrl && isDark ? 'brightness-0 invert' : ''
                          }`}
                        />
                        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs flex-1 sm:max-w-md">
                          <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                            <span className="text-slate-500 dark:text-slate-400">Nomor</span>
                            <span className="font-mono font-bold text-[#0054A6] dark:text-sky-300">
                              {activeCardUnit.nomor}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                            <span className="text-slate-500 dark:text-slate-400">Departemen</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {activeCardUnit.departemen || HYDRANT_DEFAULT_DEPARTMENT}
                            </span>
                          </div>
                          <div className="col-span-2 flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                            <span className="text-slate-500 dark:text-slate-400">Lokasi</span>
                            <span className="font-semibold text-slate-900 dark:text-white text-right">
                              {activeCardUnit.lokasi} - {activeCardUnit.lantai}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                            <span className="text-slate-500 dark:text-slate-400">PIC</span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {activeCardUnit.pic}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Kode Dok.</span>
                            <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {activeCardUnit.documentCode || HYDRANT_DOCUMENT_CODE}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 12-Month Matrix Grid */}
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                        <table className="w-full border-collapse text-xs min-w-[920px]">
                          <thead>
                            <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                              <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-900 py-2.5 px-3 text-left font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 min-w-[172px] whitespace-nowrap">
                                ITEM CHECK &amp; STANDAR
                              </th>
                              {APAR_MONTHS.map((m) => {
                                const active = selectedMonth === m;
                                return (
                                  <th
                                    key={m}
                                    className={`p-0 border-r border-slate-200 dark:border-slate-700 last:border-r-0 min-w-[64px] ${
                                      active ? 'bg-[#0054A6] text-white' : ''
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setSelectedMonth(m)}
                                      className={`w-full py-2.5 px-2 font-semibold text-center cursor-pointer transition-colors whitespace-nowrap ${
                                        active
                                          ? 'text-white'
                                          : 'text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800'
                                      }`}
                                    >
                                      {m}
                                    </button>
                                  </th>
                                );
                              })}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            {/* Tanggal Inspeksi Row */}
                            <tr className="bg-white dark:bg-[#111C2E]">
                              <td className="sticky left-0 z-10 py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                                Tanggal Inspeksi
                              </td>
                              {APAR_MONTHS.map((m) => {
                                const dt = activeCardUnit.inspections?.[m]?.tanggalInspeksi;
                                return (
                                  <td
                                    key={m}
                                    onClick={() => setSelectedMonth(m)}
                                    className={`py-2.5 px-2 text-center font-mono text-[11px] tabular-nums whitespace-nowrap border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer ${
                                      dt
                                        ? 'font-semibold text-slate-800 dark:text-slate-100 bg-sky-50/40 dark:bg-sky-950/25'
                                        : 'text-slate-300 dark:text-slate-600'
                                    } ${selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/60' : ''}`}
                                  >
                                    {dt || '—'}
                                  </td>
                                );
                              })}
                            </tr>

                            {/* 8 Official Hydrant Box Indoor Check Items */}
                            {HYDRANT_CHECK_ITEMS.map((item) => (
                              <tr key={item.key}>
                                <td className="sticky left-0 z-10 py-2 px-3 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                                  <p className="font-semibold text-slate-800 dark:text-slate-200 leading-tight whitespace-nowrap">
                                    {item.label}
                                  </p>
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                                    {item.standard}
                                  </p>
                                </td>
                                {APAR_MONTHS.map((m) => {
                                  const val = activeCardUnit.inspections?.[m]?.[item.key] ?? '';
                                  const sym = formatHydrantCheckSymbol(val);
                                  return (
                                    <td
                                      key={m}
                                      onClick={() => setSelectedMonth(m)}
                                      className={`py-2 px-2 text-center font-mono border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer ${getCheckCellStyle(
                                        val
                                      )} ${selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/50' : ''}`}
                                    >
                                      {sym || '·'}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}

                            {/* Paraf & Nama / TTD Digital Row */}
                            <tr>
                              <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                                Paraf &amp; Nama (TTD)
                              </td>
                              {APAR_MONTHS.map((m) => {
                                const rec = activeCardUnit.inspections?.[m];
                                const fullName = rec?.inspectorName?.trim() || rec?.paraf?.trim() || '';
                                return (
                                  <td
                                    key={m}
                                    onClick={() => setSelectedMonth(m)}
                                    title={
                                      fullName
                                        ? `Pemeriksa: ${signerLabel(fullName, rec?.inspectorTitle)}`
                                        : undefined
                                    }
                                    className={`py-1.5 px-1.5 text-center border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer align-middle ${
                                      selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/50' : ''
                                    }`}
                                  >
                                    {rec?.signatureDataUrl ? (
                                      <div className="flex flex-col items-center gap-0.5">
                                        <img
                                          src={rec.signatureDataUrl}
                                          alt={`TTD ${fullName || m}`}
                                          className="h-7 max-w-[56px] object-contain bg-white rounded px-0.5"
                                        />
                                        {fullName && (
                                          <span className="text-[9px] leading-tight text-slate-600 dark:text-slate-300 truncate max-w-[58px] block">
                                            {fullName.split(' ')[0]}
                                          </span>
                                        )}
                                      </div>
                                    ) : fullName ? (
                                      <span className="text-[10px] font-semibold text-[#0054A6] dark:text-sky-300 truncate max-w-[58px] block mx-auto">
                                        {fullName}
                                      </span>
                                    ) : (
                                      <span className="text-slate-300 dark:text-slate-600">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>

                            {/* Bukti Foto Row */}
                            <tr>
                              <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                                Bukti Foto
                              </td>
                              {APAR_MONTHS.map((m) => {
                                const rec = activeCardUnit.inspections?.[m];
                                return (
                                  <td
                                    key={m}
                                    onClick={() => setSelectedMonth(m)}
                                    className={`py-1.5 px-1.5 text-center border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer ${
                                      selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/50' : ''
                                    }`}
                                  >
                                    {rec?.evidencePhotoUrl ? (
                                      <span
                                        title={`Bukti foto bulan ${m} terlampir`}
                                        className="inline-flex items-center justify-center w-6 h-6 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[#00A651] dark:text-emerald-300"
                                      >
                                        <Camera className="w-3.5 h-3.5" />
                                      </span>
                                    ) : (
                                      <span className="text-slate-300 dark:text-slate-600">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>

                            {/* Keterangan Row */}
                            <tr>
                              <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                                Keterangan
                              </td>
                              {APAR_MONTHS.map((m) => {
                                const note = activeCardUnit.inspections?.[m]?.catatan?.trim();
                                return (
                                  <td
                                    key={m}
                                    onClick={() => setSelectedMonth(m)}
                                    title={note || undefined}
                                    className={`py-1.5 px-1.5 text-center text-[10px] text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer ${
                                      selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/50' : ''
                                    }`}
                                  >
                                    <span className="block truncate max-w-[58px] mx-auto">{note || '—'}</span>
                                  </td>
                                );
                              })}
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Legend matching uploaded form (✓ = Kondisi Baik, X = Kondisi Rusak, T/A = Tidak Ada) */}
                      <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-center text-xs font-semibold">
                        <div className="py-1.5 bg-[#00A651] text-white">✓ = Kondisi Baik</div>
                        <div className="py-1.5 bg-[#003B73] text-white">X = Kondisi Rusak</div>
                        <div className="py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                          T/A = Tidak Ada
                        </div>
                      </div>

                      {/* Dokumentasi & Validasi Pemeriksaan Bulan Terpilih */}
                      {(() => {
                        const savedMonth = activeCardUnit.inspections?.[selectedMonth];
                        const panelNotFilledLocked =
                          getMonthlyPeriodLockState(
                            activeCardUnit.year,
                            aparMonthKeyToIndex(selectedMonth)
                          ).locked && !isMonthlyEntryFilled(savedMonth);
                        const inspectorDisplay =
                          savedMonth?.inspectorName?.trim() || savedMonth?.paraf?.trim() || '';
                        return (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                              <div>
                                <p className="text-xs font-bold text-[#0054A6] dark:text-sky-400">
                                  Dokumentasi &amp; Validasi Pemeriksaan — Bulan {selectedMonth} {activeCardUnit.year}
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                  {savedMonth ? (
                                    <>
                                      Petugas:{' '}
                                      <span className="font-semibold text-slate-900 dark:text-white">
                                        {inspectorDisplay || '—'}
                                      </span>
                                      {inspectorDisplay && (
                                        <span className="text-slate-500 dark:text-slate-400">
                                          {' '}
                                          — {signerTitleOrDefault(savedMonth?.inspectorTitle)}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      Belum ada pemeriksaan bulan ini.{' '}
                                      {panelNotFilledLocked && (
                                        <span className="px-2 py-0.5 rounded bg-[#003B73] text-white text-[10px] font-bold uppercase tracking-wide">
                                          {MONTHLY_NOT_FILLED_LABEL}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </p>
                              </div>
                              {savedMonth?.tanggalInspeksi && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 shrink-0">
                                  <CalendarClock className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                                  <span className="text-slate-500 dark:text-slate-400">Tanggal:</span>
                                  <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                                    {savedMonth.tanggalInspeksi}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-2.5 flex flex-col justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  Paraf / Tanda Tangan Digital
                                </span>
                                {savedMonth?.signatureDataUrl ? (
                                  <div className="rounded-md bg-white border border-slate-100 p-1.5 flex items-center justify-center h-24">
                                    <img
                                      src={savedMonth.signatureDataUrl}
                                      alt={`Tanda tangan ${inspectorDisplay}`}
                                      className="max-h-20 max-w-full object-contain"
                                    />
                                  </div>
                                ) : (
                                  <div className="rounded-md border border-dashed border-slate-200 dark:border-slate-700 h-24 flex items-center justify-center text-[11px] text-slate-400 dark:text-slate-500">
                                    Belum ada coretan TTD digital
                                  </div>
                                )}
                                <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-center">
                                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {inspectorDisplay || '—'}
                                  </p>
                                  {inspectorDisplay && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {signerTitleOrDefault(savedMonth?.inspectorTitle)}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-2.5 flex flex-col justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  Foto Bukti Pemeriksaan Hydrant
                                </span>
                                {savedMonth?.evidencePhotoUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomedPhoto({
                                        url: savedMonth.evidencePhotoUrl!,
                                        caption: `${activeCardUnit.nomor} (${activeCardUnit.lokasi}) · ${selectedMonth} ${activeCardUnit.year} — Pemeriksa: ${inspectorDisplay || 'Petugas HSE'}`,
                                      })
                                    }
                                    className="relative group rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 h-24 w-full bg-slate-100 dark:bg-slate-900 cursor-pointer"
                                  >
                                    <img
                                      src={savedMonth.evidencePhotoUrl}
                                      alt={`Bukti foto pemeriksaan Hydrant ${activeCardUnit.nomor} bulan ${selectedMonth}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
                                      <span className="opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 rounded bg-slate-900/80 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                                        <ZoomIn className="w-3 h-3" />
                                        Perbesar
                                      </span>
                                    </span>
                                  </button>
                                ) : (
                                  <div className="rounded-md border border-dashed border-slate-200 dark:border-slate-700 h-24 flex items-center justify-center text-[11px] text-slate-400 dark:text-slate-500">
                                    Belum ada foto bukti pemeriksaan
                                  </div>
                                )}
                                <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-center">
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {savedMonth?.evidencePhotoName ||
                                      (savedMonth?.evidencePhotoUrl
                                        ? 'Klik foto untuk perbesar'
                                        : 'Wajib unggah saat inspeksi')}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {savedMonth?.catatan && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-[#111C2E] rounded-lg px-3 py-2 border border-slate-200/80 dark:border-slate-800">
                                <span className="font-semibold text-slate-800 dark:text-slate-100">
                                  Keterangan:
                                </span>{' '}
                                {savedMonth.catatan}
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      <HydrantBoxSchematic />
                    </div>
                  </div>

                  {/* Right 5 Columns: Interactive Monthly Hydrant Inspection Form */}
                  <form
                    onSubmit={handleSaveMonthlyInspection}
                    className={`xl:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 self-start ${
                      scanPriorityMode ? 'order-1 xl:order-1' : 'order-1 xl:order-2'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                          Input Checklist Bulanan · {activeCardUnit.nomor}
                        </p>
                        <h4 className="font-display font-bold text-base text-slate-900 dark:text-white mt-0.5">
                          Pemeriksaan Bulan {selectedMonth} {selectedYear}
                        </h4>
                      </div>
                      {hydrantWizardStep === 1 && (
                        <button
                          type="button"
                          onClick={handleSetAllGood}
                          disabled={monthlyLocked}
                          className="min-h-[34px] px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Set Semua Baik (✓)
                        </button>
                      )}
                    </div>

                    <ChecklistWizardStepHeader
                      step={hydrantWizardStep}
                      onSelectStep={(nextStep) => {
                        setInspectionError(null);
                        setHydrantWizardStep(nextStep);
                      }}
                    />

                    {draftBannerVisible && savedDraft && (
                      <DraftResumeBanner
                        title="Draf Ceklis Hydrant Belum Selesai"
                        savedAt={savedDraft.savedAt}
                        photosDropped={savedDraft.photosDropped}
                        detail={`Hydrant ${activeCardUnit.nomor} · Bulan ${selectedMonth} ${selectedYear}.`}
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
                      formId="hydrant"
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
                      formId="hydrant"
                      year={selectedYear}
                      monthIndex={monthlyMonthIndex}
                      user={user}
                    />

                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleEvidencePhotoSelect}
                      className="hidden"
                    />
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleEvidencePhotoSelect}
                      className="hidden"
                    />

                    {inspectionToast && (
                      <div className="rounded-lg px-3.5 py-2.5 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                        <span>{inspectionToast}</span>
                      </div>
                    )}

                    {inspectionError && (
                      <div className="rounded-lg px-3.5 py-2.5 text-xs font-medium bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0 mt-0.5" />
                        <span>{inspectionError}</span>
                      </div>
                    )}

                    {hydrantWizardStep === 1 && (
                      <div className="space-y-4">
                        {/* Year Dropdown Selector */}
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="hydrant-inspection-year"
                            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Tahun Pemeriksaan:
                          </label>
                          <select
                            id="hydrant-inspection-year"
                            value={selectedYear}
                            onChange={(e) => {
                              const yr = Number(e.target.value);
                              flushCurrentDraft();
                              setSelectedYear(yr);
                              if (monthForm) {
                                const carried = {
                                  ...monthForm,
                                  tanggalInspeksi: replaceShortDateYear(monthForm.tanggalInspeksi, yr),
                                };
                                setMonthForm(carried);
                                const key = hydrantDraftKey(activeCardUnit.id, yr, selectedMonth);
                                setLoadedDraftKey(key);
                                const fp = JSON.stringify(carried);
                                setInitialFingerprint(fp);
                                resetDraftTouched();
                                const existingDraft = readFormDraft<HydrantDraftData>(key);
                                if (
                                  existingDraft &&
                                  JSON.stringify(existingDraft.data.monthForm) !== fp
                                ) {
                                  setSavedDraft(existingDraft);
                                  setDraftBannerVisible(true);
                                } else {
                                  if (existingDraft) clearFormDraft(key);
                                  setSavedDraft(null);
                                  setDraftBannerVisible(false);
                                }
                              }
                            }}
                            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                          >
                            {getDynamicChecklistYears([activeCardUnit.year, selectedYear]).map((yr) => (
                              <option key={yr} value={yr}>
                                Tahun {yr}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Quick Month Selector Strip */}
                        <div className="grid grid-cols-6 gap-1">
                          {APAR_MONTHS.map((m) => {
                            const active = selectedMonth === m;
                            const filled = Boolean(activeCardUnit.inspections?.[m]);
                            const monthNotFilledLocked =
                              getMonthlyPeriodLockState(selectedYear, aparMonthKeyToIndex(m)).locked &&
                              !isMonthlyEntryFilled(activeCardUnit.inspections?.[m]);
                            return (
                              <button
                                key={m}
                                type="button"
                                title={
                                  monthNotFilledLocked
                                    ? `${m} ${selectedYear}: ${MONTHLY_NOT_FILLED_LABEL}`
                                    : undefined
                                }
                                onClick={() => {
                                  setSelectedMonth(m);
                                  setHydrantWizardStep(1);
                                }}
                                className={`h-8 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                    : filled
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {m}
                              </button>
                            );
                          })}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                            Tanggal Pemeriksaan / Inspeksi
                          </label>
                          <input
                            type="text"
                            disabled={monthlyLocked}
                            value={monthlyEmptyLocked ? '' : monthForm.tanggalInspeksi}
                            onChange={(e) => setMonthForm({ ...monthForm, tanggalInspeksi: e.target.value })}
                            placeholder="DD/MM/YY (contoh: 03/12/26)"
                            className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums tracking-wide text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>

                        {/* 8 Hydrant Check Items with Standard Criterion & 3-State Toggle (✓ / X / T/A) */}
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                          {HYDRANT_CHECK_ITEMS.map((item) => {
                            const currentVal = monthlyEmptyLocked ? '' : monthForm[item.key];
                            return (
                              <div
                                key={item.key}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-[#111C2E]"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                                    {item.label}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                                    {item.standard}
                                  </p>
                                </div>
                                <div className="inline-flex items-center gap-1 shrink-0">
                                  {(['B', 'R', 'T/A'] as AparCheckStatus[]).map((opt) => {
                                    const selected = currentVal === opt;
                                    const activeStyle =
                                      opt === 'B'
                                        ? 'bg-[#00A651] text-white border-[#00A651]'
                                        : opt === 'R'
                                          ? 'bg-[#003B73] text-white border-[#003B73]'
                                          : 'bg-slate-700 text-white border-slate-700 dark:bg-slate-500';
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        disabled={monthlyLocked}
                                        title={
                                          opt === 'B'
                                            ? 'Kondisi Baik (✓)'
                                            : opt === 'R'
                                              ? 'Kondisi Rusak (X)'
                                              : 'Tidak Ada (T/A)'
                                        }
                                        onClick={() => setMonthForm({ ...monthForm, [item.key]: opt })}
                                        className={`h-7 min-w-[36px] px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                                          selected
                                            ? activeStyle
                                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        {formatHydrantCheckSymbol(opt)}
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

                    {hydrantWizardStep === 2 && (
                      <div className="space-y-4">
                        {/* Upload Foto Bukti Pemeriksaan Hydrant */}
                        <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              Foto Bukti Pemeriksaan Hydrant{' '}
                              <span className="text-[#0054A6] dark:text-sky-400">*</span>
                            </label>
                            {monthForm.evidencePhotoUrl && (
                              <button
                                type="button"
                                disabled={monthlyLocked}
                                onClick={() =>
                                  setMonthForm({
                                    ...monthForm,
                                    evidencePhotoUrl: undefined,
                                    evidencePhotoName: undefined,
                                  })
                                }
                                className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 hover:underline cursor-pointer"
                              >
                                Hapus Foto
                              </button>
                            )}
                          </div>

                          {monthForm.evidencePhotoUrl ? (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setZoomedPhoto({
                                    url: monthForm.evidencePhotoUrl!,
                                    caption: `Pratinjau Bukti Pemeriksaan Hydrant ${activeCardUnit.nomor} — ${selectedMonth} ${activeCardUnit.year}`,
                                  })
                                }
                                className="relative group block w-full h-44 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900/5 cursor-pointer"
                              >
                                <img
                                  src={monthForm.evidencePhotoUrl}
                                  alt="Pratinjau foto bukti pemeriksaan Hydrant"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-2 right-2 px-2 py-1 rounded bg-slate-900/75 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                                  <ZoomIn className="w-3 h-3" />
                                  Perbesar
                                </span>
                              </button>
                              <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                                <span className="truncate font-medium">
                                  {monthForm.evidencePhotoName || 'Foto bukti pemeriksaan terlampir'}
                                </span>
                                <button
                                  type="button"
                                  disabled={uploadingPhoto || monthlyLocked}
                                  onClick={() => galleryInputRef.current?.click()}
                                  className="font-semibold text-[#0054A6] dark:text-sky-400 hover:underline shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Ganti Foto
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={uploadingPhoto || monthlyLocked}
                                onClick={() => cameraInputRef.current?.click()}
                                className="h-11 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Camera className="w-4 h-4" />
                                <span>{uploadingPhoto ? 'Memproses...' : 'Ambil Foto'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={uploadingPhoto || monthlyLocked}
                                onClick={() => galleryInputRef.current?.click()}
                                className="h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                              >
                                <ImageIcon className="w-4 h-4 text-[#00A651]" />
                                <span>Pilih Galeri</span>
                              </button>
                            </div>
                          )}
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Lampirkan foto unit Hydrant Box di lokasi sebagai bukti fisik pemeriksaan telah dilakukan.
                          </p>
                        </div>

                        <ChecklistDocumentationPhotos
                          photos={monthForm.documentationPhotos ?? []}
                          disabled={monthlyLocked}
                          onChange={(documentationPhotos) =>
                            setMonthForm({ ...monthForm, documentationPhotos })
                          }
                        />
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Keterangan (sesuai kolom Keterangan pada ceklis)
                          </label>
                          <input
                            type="text"
                            disabled={monthlyLocked}
                            value={monthlyEmptyLocked ? '' : monthForm.catatan ?? ''}
                            onChange={(e) => setMonthForm({ ...monthForm, catatan: e.target.value })}
                            placeholder="Contoh: Baik, seluruh komponen siap operasional"
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>
                      </div>
                    )}

                    {hydrantWizardStep === 3 && (
                      <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Nama Lengkap Petugas Pemeriksa{' '}
                            <span className="text-[#0054A6] dark:text-sky-400">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            disabled={monthlyLocked}
                            value={monthlyEmptyLocked ? '' : monthForm.inspectorName ?? monthForm.paraf ?? ''}
                            onChange={(e) => {
                              setInspectionError(null);
                              setMonthForm({
                                ...monthForm,
                                inspectorName: e.target.value,
                                paraf: e.target.value,
                              });
                            }}
                            placeholder="Nama lengkap petugas (bukan inisial)"
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Jabatan Petugas Pemeriksa
                          </label>
                          <input
                            type="text"
                            disabled={monthlyLocked}
                            value={monthlyEmptyLocked ? '' : monthForm.inspectorTitle ?? ''}
                            onChange={(e) => {
                              setInspectionError(null);
                              setMonthForm({
                                ...monthForm,
                                inspectorTitle: e.target.value,
                              });
                            }}
                            placeholder={DEFAULT_INSPECTOR_TITLE}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                            Coretan Paraf / Tanda Tangan Digital{' '}
                            <span className="text-[#0054A6] dark:text-sky-400">*</span>
                          </label>
                          <SignaturePadField
                            value={monthForm.signatureDataUrl}
                            onChange={(dataUrl) => {
                              if (monthlyLocked) return;
                              setInspectionError(null);
                              setMonthForm((prev) =>
                                prev ? { ...prev, signatureDataUrl: dataUrl } : prev
                              );
                            }}
                            disabled={monthlyLocked}
                          />
                        </div>
                      </div>
                    )}

                    <ChecklistWizardFooter
                      step={hydrantWizardStep}
                      onPrev={() => {
                        setInspectionError(null);
                        setHydrantWizardStep((prev) => (prev === 3 ? 2 : 1));
                      }}
                      onNext={() => {
                        setInspectionError(null);
                        setHydrantWizardStep((prev) => (prev === 1 ? 2 : 3));
                      }}
                      saving={savingInspection}
                      saveDisabled={uploadingPhoto || monthlyLocked}
                      saveLabel={`Simpan Checklist ${selectedMonth} ${activeCardUnit.year}`}
                    />
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 3: REKAPITULASI PER LANTAI & ANALITIK */}
        {hydrantTab === 'rekap' && !scanPriorityMode && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Sebaran Unit Hydrant per Lantai &amp; Area ({hydrantStats.total} Unit)
                </h3>
              </div>

              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rekapRows} margin={{ top: 8, right: 12, left: -14, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={48}
                      tick={{ fontSize: 10, fill: chartTickColor }}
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
                      dataKey="indoor"
                      name="HYDRANT INDOOR"
                      stackId="a"
                      fill="#0054A6"
                      maxBarSize={34}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="outdoor"
                      name="HYDRANT OUTDOOR"
                      stackId="a"
                      fill="#00A651"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={34}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Rekapitulasi Inventaris Hydrant Indoor &amp; Outdoor per Lantai
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Klik baris lantai / area mana pun untuk memfilter daftar unit Hydrant di lokasi tersebut.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPrintReport(buildHydrantRekapReport(sortedUnits, user.name))}
                  className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Export Rekap</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px] text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4">Lantai / Area</th>
                      <th className="py-3 px-3 text-center">Indoor</th>
                      <th className="py-3 px-3 text-center">Outdoor</th>
                      <th className="py-3 px-3 text-center">Jumlah</th>
                      <th className="py-3 px-4 w-52">Progres Inspeksi 2026</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapRows.map((row) => (
                      <tr
                        key={row.floor}
                        onClick={() => {
                          setSelectedFloor(row.floor);
                          setHydrantTab('inventory');
                        }}
                        className="hover:bg-sky-50/50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {row.floor}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {row.indoor}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[#00A651] dark:text-emerald-300 tabular-nums">
                          {row.outdoor}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#00A651] rounded-full"
                                style={{ width: `${row.pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums w-12 text-right">
                              {row.inspected}/{row.total}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-sky-50/70 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30">
                      <td className="py-3 px-4 text-slate-900 dark:text-white">TOTAL</td>
                      <td className="py-3 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {hydrantStats.indoor}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[#00A651] dark:text-emerald-300 tabular-nums">
                        {hydrantStats.outdoor}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-slate-900 dark:text-white tabular-nums">
                        {hydrantStats.total}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 tabular-nums">
                        {hydrantStats.inspectedAny}/{hydrantStats.total} unit terinspeksi
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CREATE / EDIT HYDRANT UNIT MODAL */}
        {unitModalMode !== 'closed' && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={unitModalMode === 'create' ? 'Tambah Unit Hydrant Baru' : 'Edit Data Unit Hydrant'}
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Inventaris Hydrant · Mayapada Hospital Kuningan (MHKN)
                  </p>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {unitModalMode === 'create'
                      ? 'Tambah Unit Hydrant Baru'
                      : `Edit Unit Hydrant ${editingUnit?.nomor}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setUnitModalMode('closed')}
                  aria-label="Tutup modal Hydrant"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveUnitForm} className="p-5 space-y-4">
                {unitFormError && (
                  <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                    {unitFormError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nomor Hydrant *
                    </label>
                    <input
                      type="text"
                      required
                      value={unitForm.nomor}
                      onChange={(e) => setUnitForm((f) => ({ ...f, nomor: e.target.value }))}
                      placeholder="Contoh: H.B-01 atau H.L1-05"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lantai / Area *
                    </label>
                    <select
                      value={unitForm.lantai}
                      onChange={(e) => setUnitForm((f) => ({ ...f, lantai: e.target.value as HydrantFloorGroup }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {HYDRANT_FLOORS_ORDER.map((fl) => (
                        <option key={fl} value={fl}>
                          {fl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi Penempatan *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitForm.lokasi}
                    onChange={(e) => setUnitForm((f) => ({ ...f, lokasi: e.target.value }))}
                    placeholder="Contoh: KORIDOR UTARA / DEPAN LIFT PASIEN"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tipe Hydrant
                    </label>
                    <select
                      value={unitForm.tipeBox}
                      onChange={(e) =>
                        setUnitForm((f) => ({ ...f, tipeBox: e.target.value as HydrantBoxType }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {HYDRANT_BOX_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Departemen
                    </label>
                    <input
                      type="text"
                      value={unitForm.departemen}
                      onChange={(e) => setUnitForm((f) => ({ ...f, departemen: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      PIC Pemeriksaan
                    </label>
                    <input
                      type="text"
                      value={unitForm.pic}
                      onChange={(e) => setUnitForm((f) => ({ ...f, pic: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Kode Dokumen
                    </label>
                    <input
                      type="text"
                      value={unitForm.documentCode}
                      onChange={(e) => setUnitForm((f) => ({ ...f, documentCode: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    value={unitForm.keterangan}
                    onChange={(e) => setUnitForm((f) => ({ ...f, keterangan: e.target.value }))}
                    placeholder="Catatan tambahan kondisi atau penempatan Hydrant"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    {unitModalMode === 'edit' && user.role === 'ADMIN' && (
                      <button
                        type="button"
                        disabled={savingUnit}
                        onClick={() => setConfirmDeleteHydrant(true)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Unit</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUnitModalMode('closed')}
                      className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingUnit}
                      className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                    >
                      {savingUnit
                        ? 'Menyimpan...'
                        : unitModalMode === 'create'
                          ? 'Simpan Hydrant'
                          : 'Perbarui Unit'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Printable / Downloadable Hydrant Barcode & QR Sticker Modal */}
        <HydrantBarcodeLabelModal
          unit={barcodeLabelUnit}
          onClose={() => setBarcodeLabelUnit(null)}
          onOpenInspectionCard={(unit) => {
            setBarcodeLabelUnit(null);
            openInspectionCard(unit);
          }}
        />

        {/* Full-Size Evidence Photo Lightbox */}
        {zoomedPhoto && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Foto Bukti Pemeriksaan Hydrant"
            onClick={() => setZoomedPhoto(null)}
          >
            <div
              className="max-w-3xl w-full bg-white dark:bg-[#111C2E] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {zoomedPhoto.caption}
                </p>
                <button
                  type="button"
                  onClick={() => setZoomedPhoto(null)}
                  aria-label="Tutup pratinjau foto"
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
                <img
                  src={zoomedPhoto.url}
                  alt={zoomedPhoto.caption}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf ceklis Hydrant yang belum selesai"
        itemDetail={
          activeCardUnit
            ? `Hydrant ${activeCardUnit.nomor} · Bulan ${selectedMonth} ${selectedYear}`
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />
      <ConfirmDeleteModal
        open={confirmDeleteHydrant && Boolean(editingUnit)}
        itemName={editingUnit ? `Hydrant ${editingUnit.nomor} — ${editingUnit.lokasi}` : ''}
        itemDetail={editingUnit ? editingUnit.lantai : undefined}
        deleting={savingUnit}
        onCancel={() => setConfirmDeleteHydrant(false)}
        onConfirm={handleDeleteCurrentUnit}
      />
      </div>
    );
  }
);
