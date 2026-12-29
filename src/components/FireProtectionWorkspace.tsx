import { ChecklistVerificationPanel } from './ChecklistVerificationPanel';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { DataVerificationControl } from './DataVerificationControl';
import {
  buildDataVerificationSheet,
  type DataVerificationKind,
} from '../utils/dataVerifications';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  extractYear,
  filterByYear,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { YearSelect } from './YearSelect';
import { MonthSelect } from './YearMonthFilter';
import { extractMonth, filterByYearMonth } from '../utils/yearMonthFilter';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Barcode,
  BellRing,
  BriefcaseMedical,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Droplets,
  FileCheck2,
  FileText,
  Flame,
  Gauge,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Package,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Radio,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  Wrench,
  X,
  ZoomIn,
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
  APAR_CHECK_ITEMS,
  APAR_FLOORS_ORDER,
  APAR_MEDIA_TYPES,
  APAR_MONTHS,
} from '../data/aparSeed';
import type {
  AparCheckStatus,
  AparFloorGroup,
  AparMediaType,
  AparMonthKey,
  AparMonthlyInspection,
  AparSpareEntry,
  AparUnit,
  ApdInventoryItem,
  FireDrillReport,
  HseRecord,
  HydrantMonthlyInspection,
  HydrantUnit,
  KotakK3Unit,
  ModuleId,
  RecordStatus,
  SessionUser,
  SumatoUnit,
} from '../types/hse';
import {
  buildExpiryHorizonSummary,
  evaluateAparExpiryNotification,
  formatDaysCountdown,
  formatIndoDateShort,
  formatTodayRefillDates,
  type AparExpiryEvaluation,
} from '../utils/aparExpiry';
import {
  compressEvidencePhoto,
  getAparBarcodeValue,
} from '../utils/aparBarcode';
import {
  buildAparExpiryReport,
  buildAparInspectionCardReport,
  buildAparInventoryReport,
  buildAparRekapReport,
  buildAparSpareInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  FIRE_TRAINING_SUBCATEGORY,
  matchesFireChecklistCategory,
} from '../data/fireProtectionConfig';
import type { ThemeMode } from '../utils/theme';
import { getHydrantBarcodeValue } from '../utils/hydrantBarcode';
import {
  DEFAULT_INSPECTOR_TITLE,
  DEFAULT_KOTAK_K3_INSPECTOR_TITLE,
  signerLabel,
  signerTitleOrDefault,
} from '../utils/signerTitles';
import { HYDRANT_DEFAULT_DEPARTMENT, HYDRANT_DOCUMENT_CODE } from '../data/hydrantConfig';
import { AparBarcodeLabelModal } from './AparBarcodeLabelModal';
import {
  BatchBarcodeExportModal,
  type BatchBarcodeCardItem,
} from './BatchBarcodeExportModal';
import { AparSpareSection } from './AparSpareSection';
import {
  FireChecklistPanel,
  type FireChecklistPanelHandle,
} from './FireChecklistPanel';
import {
  McfaBeritaAcaraSection,
  type McfaBeritaAcaraSectionHandle,
} from './McfaBeritaAcaraSection';
import {
  PengujianMcfaSection,
  isPengujianMcfaRecord,
  type PengujianMcfaHandle,
} from './PengujianMcfaSection';
import {
  TanggaDaruratSection,
  type TanggaDaruratSectionHandle,
} from './TanggaDaruratSection';
import {
  EmergencyCallLiftSection,
  type EmergencyCallLiftSectionHandle,
} from './EmergencyCallLiftSection';
import {
  PengujianSiameseSection,
  isPengujianSiameseRecord,
  type PengujianSiameseSectionHandle,
} from './PengujianSiameseSection';
import {
  MkkgAuditSection,
  type MkkgAuditSectionHandle,
} from './MkkgAuditSection';
import {
  FsraAssessmentSection,
  type FsraAssessmentHandle,
} from './FsraAssessmentSection';
import {
  FSRA_CATEGORY_MAP,
  computeFsraSummary,
  loadFsraWorkbooks,
} from '../data/fsraOfficial2026Data';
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
  buildMonthlyCorrectionSheet,
  getMonthlyCorrections,
  monthlyCorrectionKey,
  monthlyCorrectionMarkerForMonthKey,
  readMonthlyCorrectionsMap,
  recordMonthlyCorrection,
} from '../utils/monthlyCorrections';
import {
  buildChecklistVerificationSheet,
  type ChecklistFormId,
} from '../utils/checklistVerifications';

function verificationSheets(formIds: ChecklistFormId[]) {
  return formIds
    .map((formId) => buildChecklistVerificationSheet(formId))
    .filter((sheet): sheet is NonNullable<typeof sheet> => sheet !== null);
}

/** Sheet verifikasi Unit Head HSE per jenis data (kosong bila belum ada). */
function dataVerificationSheets(kinds: DataVerificationKind[]) {
  return kinds
    .map((kind) => buildDataVerificationSheet(kind))
    .filter((sheet): sheet is NonNullable<typeof sheet> => sheet !== null);
}
import { MonthlyCorrectionPanel } from './MonthlyCorrectionPanel';
import {
  FireDrillSection,
  type FireDrillSectionHandle,
  type FireDrillSubmitPayload,
} from './FireDrillSection';
import {
  FireTrainingSection,
  type FireTrainingSectionHandle,
} from './FireTrainingSection';
import { PelatihanCoverageSection } from './PelatihanCoverageSection';
import { HydrantSection, type HydrantSectionHandle } from './HydrantSection';
import {
  HydrantTestSection,
  type HydrantTestSectionHandle,
} from './HydrantTestSection';
import {
  formatHydrantFlow,
  formatHydrantPressure,
  matchesHydrantTestRecord,
  resolveHydrantTestData,
  summarizeHydrantTests,
} from '../data/hydrantTestConfig';
import { KotakK3Section, type KotakK3SectionHandle } from './KotakK3Section';
import {
  KotakEmergencyHubSection,
  type KotakEmergencyHubHandle,
} from './KotakEmergencyHubSection';
import type { KotakK3InspectionSavePayload } from './KotakK3InspectionCardModal';
import { SumatoSection, type SumatoSectionHandle } from './SumatoSection';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { SignaturePadField } from './SignaturePad';
import {
  ChecklistWizardFooter,
  ChecklistWizardStepHeader,
  type ChecklistWizardStep,
} from './ChecklistWizardNav';

interface FireProtectionWorkspaceProps {
  token: string;
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  aparUnits: AparUnit[];
  aparSpareUnits: AparSpareEntry[];
  hydrantUnits: HydrantUnit[];
  sumatoUnits: SumatoUnit[];
  kotakK3Units: KotakK3Unit[];
  apdInventory: ApdInventoryItem[];
  fireDrillReports: FireDrillReport[];
  records: HseRecord[];
  initialEditAparId?: string | null;
  onClearInitialEditApar?: () => void;
  initialCardAparId?: string | null;
  onClearInitialCardApar?: () => void;
  initialCardHydrantId?: string | null;
  onClearInitialCardHydrant?: () => void;
  initialCardKotakK3Id?: string | null;
  onClearInitialCardKotakK3?: () => void;
  /** Unit Tangga Darurat dari pindaian barcode/QR ('timur' | 'barat'). */
  initialTanggaDaruratUnitId?: string | null;
  onClearInitialTanggaDarurat?: () => void;
  /** Unit Emergency Call Lift dari pindaian barcode/QR. */
  initialEmergencyCallLiftUnitId?: string | null;
  onClearInitialEmergencyCallLift?: () => void;
  onOpenBarcodeScanner?: () => void;
  onCreateApar: (payload: Partial<AparUnit>) => Promise<void>;
  onUpdateApar: (id: string, payload: Partial<AparUnit>) => Promise<void>;
  onSaveAparInspection: (
    id: string,
    month: AparMonthKey,
    inspection: Omit<AparMonthlyInspection, 'updatedAt'>
  ) => Promise<void>;
  onDeleteApar: (id: string) => Promise<void>;
  onImportApar: (units: Partial<AparUnit>[]) => Promise<number>;
  onCreateAparSpare: (payload: Partial<AparSpareEntry>) => Promise<void>;
  onUpdateAparSpare: (id: string, payload: Partial<AparSpareEntry>) => Promise<void>;
  onDeleteAparSpare: (id: string) => Promise<void>;
  onCreateHydrant: (payload: Partial<HydrantUnit>) => Promise<void>;
  onUpdateHydrant: (id: string, payload: Partial<HydrantUnit>) => Promise<void>;
  onSaveHydrantInspection: (
    id: string,
    month: AparMonthKey,
    inspection: Omit<HydrantMonthlyInspection, 'updatedAt'>
  ) => Promise<void>;
  onDeleteHydrant: (id: string) => Promise<void>;
  onImportHydrant: (units: Partial<HydrantUnit>[]) => Promise<number>;
  onCreateSumato: (payload: Partial<SumatoUnit>) => Promise<void>;
  onUpdateSumato: (id: string, payload: Partial<SumatoUnit>) => Promise<void>;
  onDeleteSumato: (id: string) => Promise<void>;
  onImportSumato: (units: Partial<SumatoUnit>[]) => Promise<number>;
  onCreateKotakK3: (payload: Partial<KotakK3Unit>) => Promise<void>;
  onUpdateKotakK3: (id: string, payload: Partial<KotakK3Unit>) => Promise<void>;
  onSaveKotakK3Inspection?: (id: string, payload: KotakK3InspectionSavePayload) => Promise<void>;
  onDeleteKotakK3: (id: string) => Promise<void>;
  onCreateApdItem: (payload: Partial<ApdInventoryItem>) => Promise<void>;
  onUpdateApdItem: (id: string, payload: Partial<ApdInventoryItem>) => Promise<void>;
  onDeleteApdItem: (id: string) => Promise<void>;
  onCreateFireDrill: (payload: FireDrillSubmitPayload) => Promise<void>;
  onUpdateFireDrill: (id: string, payload: Partial<FireDrillSubmitPayload>) => Promise<void>;
  onDeleteFireDrill: (id: string) => Promise<void>;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onAddFireRecord?: (moduleId: ModuleId, defaultSubCategory?: string) => void;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type FirePillar =
  | 'fsra'
  | 'pelatihan'
  | 'simulasi'
  | 'aktif'
  | 'pasif'
  | 'uji_pemeliharaan'
  | 'mkkg'
  | 'kotak_emergency';
type AktifSubTab = 'apar' | 'hydrant' | 'sumato' | 'mcfa';
// Jalur Evakuasi dan Titik Kumpul dihapus dari tampilan atas permintaan
// pengguna 2026-12-23; data lamanya tetap tersimpan, tidak ditampilkan.
type PasifSubTab = 'tangga_darurat';
type UjiSubTab =
  | 'apar_check'
  | 'hydrant_check'
  | 'hydrant_test'
  | 'siamese_test'
  // MCFA (Berita Acara Fire Alarm) dan Emergency Call Lift terpisah.
  | 'mcfa'
  | 'emergency_call_lift'
  | 'kotak_k3'
  | 'tangga_darurat';

type AparTab = 'inventory' | 'cadangan' | 'card' | 'rekap';
type ConditionFilter = 'ALL' | 'GOOD' | 'DAMAGED' | 'UNINSPECTED';
type ExpiryFilter = 'ALL' | 'WITHIN_3M' | 'WITHIN_6M' | 'WITHIN_12M' | 'SAFE';
type ExpiryHorizonView = '3m' | '6m' | '12m' | 'all';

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

function getLatestInspection(unit: AparUnit): { month: AparMonthKey; data: AparMonthlyInspection } | null {
  for (let i = APAR_MONTHS.length - 1; i >= 0; i--) {
    const m = APAR_MONTHS[i];
    const rec = unit.inspections?.[m];
    if (rec) return { month: m, data: rec };
  }
  return null;
}

function hasDamageInInspection(rec?: AparMonthlyInspection): boolean {
  if (!rec) return false;
  return APAR_CHECK_ITEMS.some((item) => rec[item.key] === 'R');
}

/** Saringan bulan unit APAR: unit mempunyai inspeksi terisi pada bulan itu. */
function aparHasFilledInspectionInMonth(unit: AparUnit, monthFilter: string): boolean {
  if (monthFilter === 'SEMUA') return true;
  return Object.entries(unit.inspections ?? {}).some(([monthKey, entry]) => {
    const month = extractMonth(monthKey) ?? extractMonth(entry?.tanggalInspeksi);
    return month === monthFilter && isMonthlyEntryFilled(entry);
  });
}

function getUnitCondition(unit: AparUnit): 'GOOD' | 'DAMAGED' | 'UNINSPECTED' {
  const latest = getLatestInspection(unit);
  if (!latest) return 'UNINSPECTED';
  return hasDamageInInspection(latest.data) ? 'DAMAGED' : 'GOOD';
}

function getMediaBadgeClass(jenis: AparMediaType): string {
  if (jenis === 'CO2') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80';
  }
  if (jenis === 'WATER SPRAY') {
    return 'bg-[#EFF6FC] text-[#003B73] border-[#B8D4EE] dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80';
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

const SHORT_FLOOR_LABELS: Record<AparFloorGroup, string> = {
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
  'BINAKARSA LT 6': 'BK Lt 6',
  'AMBULANCE DAN SHUTTLE': 'Amb/Sh',
  'BINAKARSA LT 15': 'BK Lt 15',
};

interface AparUnitFormState {
  nomor: string;
  lantai: AparFloorGroup;
  posisi: string;
  jenis: AparMediaType;
  kapasitasKg: string;
  refillDate: string;
  expDate: string;
  pic: string;
  keterangan: string;
}

function createEmptyAparForm(defaultFloor: AparFloorGroup): AparUnitFormState {
  return {
    nomor: '',
    lantai: defaultFloor,
    posisi: '',
    jenis: 'POWDER',
    kapasitasKg: '3',
    refillDate: '27/02/2026',
    expDate: '27-Feb-28',
    pic: 'Dedi Handoko',
    keterangan: '',
  };
}

function createDefaultMonthForm(
  unit: AparUnit,
  month: AparMonthKey,
  userName: string
): Omit<AparMonthlyInspection, 'updatedAt'> {
  const existing = unit.inspections?.[month];
  if (existing) {
    const fullName = existing.inspectorName?.trim() || existing.paraf?.trim() || userName;
    return {
      tanggalInspeksi: existing.tanggalInspeksi || getTodayShortIndonesian(),
      pinPengaman: existing.pinPengaman,
      valve: existing.valve,
      handle: existing.handle,
      pressure: existing.pressure,
      tabung: existing.tabung,
      hose: existing.hose,
      nozzle: existing.nozzle,
      roda: existing.roda,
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
    pinPengaman: 'B',
    valve: 'B',
    handle: 'B',
    pressure: 'B',
    tabung: 'B',
    hose: 'B',
    nozzle: 'B',
    roda: unit.kapasitasKg <= 6 ? 'T/A' : 'B',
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

// ===== Draf otomatis ceklis APAR (localStorage) =====
// Isian kartu pemeriksaan bulanan (jawaban per item, foto bukti, paraf dan
// tanda tangan pemeriksa) tersimpan otomatis per unit + tahun + bulan agar
// pengisian di lapangan dapat dilanjutkan persis seperti terakhir bila
// pengguna keluar dari web app di tengah pengisian. Draf terhapus setelah
// inspeksi berhasil disimpan; kunci ceklis tanggal 1 dan koreksi Admin
// tidak berubah.
interface AparDraftData {
  monthForm: Omit<AparMonthlyInspection, 'updatedAt'>;
  wizardStep: ChecklistWizardStep;
}

function aparDraftKey(unitId: string, year: number, month: AparMonthKey): string {
  return `mhkn_hse_ceklis_apar_draft_v1:${unitId}:${year}:${month}`;
}

function slimAparDraft(data: AparDraftData): AparDraftData {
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

function parseExcelToAparUnits(rows: unknown[][], fallbackFloor: AparFloorGroup): Partial<AparUnit>[] {
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const upper = row.map((c) => String(c ?? '').trim().toUpperCase());
    if (upper.some((c) => c === 'POSISI' || c === 'LOKASI') && upper.some((c) => c === 'NOMOR' || c === 'JENIS')) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const headers = rows[headerIdx].map((c) => String(c ?? '').trim().toUpperCase());
  const findCol = (...keys: string[]) => headers.findIndex((h) => keys.some((k) => h === k || h.includes(k)));

  const colPosisi = findCol('POSISI', 'LOKASI');
  const colJenis = findCol('JENIS');
  const colKap = findCol('KAP', 'BERAT');
  const colExp = findCol('EXP', 'KADALUARSA', 'KEDALUWARSA');
  const colNomor = findCol('NOMOR', 'KODE');
  const colLantai = findCol('LANTAI', 'AREA');
  const colKet = findCol('KETERANGAN', 'CATATAN');

  let currentFloor: AparFloorGroup = fallbackFloor;
  const parsed: Partial<AparUnit>[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const firstCell = String(row[0] ?? '').trim().toUpperCase();
    // Detect section divider rows like "BASEMENT — Jumlah: 22 APAR"
    if (firstCell && !/^\d+$/.test(firstCell)) {
      const matchedFloor = APAR_FLOORS_ORDER.find((f) => firstCell.includes(f));
      if (matchedFloor) {
        currentFloor = matchedFloor;
        continue;
      }
      if (firstCell.includes('REKAPITULASI') || firstCell === 'TOTAL') break;
    }

    const posisi = colPosisi >= 0 ? String(row[colPosisi] ?? '').trim() : '';
    const nomor = colNomor >= 0 ? String(row[colNomor] ?? '').trim() : '';
    if (!posisi || !nomor) continue;

    const floorCell = colLantai >= 0 ? String(row[colLantai] ?? '').trim() : '';
    const kapVal = Number(String(row[colKap] ?? '3').replace(',', '.'));

    parsed.push({
      lantai: (floorCell || currentFloor) as AparFloorGroup,
      posisi: posisi.toUpperCase(),
      jenis: (colJenis >= 0 ? String(row[colJenis] ?? 'POWDER').trim().toUpperCase() : 'POWDER') as AparMediaType,
      kapasitasKg: Number.isFinite(kapVal) && kapVal > 0 ? kapVal : 3,
      expDate: colExp >= 0 ? String(row[colExp] ?? '27-Feb-28').trim() || '27-Feb-28' : '27-Feb-28',
      nomor: nomor.toUpperCase(),
      keterangan: colKet >= 0 ? String(row[colKet] ?? '').trim() : '',
    });
  }
  return parsed;
}

/** Clean technical APAR anatomy vector diagram with red fire-extinguisher cylinder */
function AparAnatomySchematic() {
  return (
    <div className="flex items-center justify-center py-3 px-4 bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl">
      <svg
        viewBox="0 0 360 155"
        className="w-full max-w-[330px] h-auto"
        role="img"
        aria-label="Diagram Bagian Pemeriksaan APAR"
      >
        {/* Cylinder body in fire-extinguisher red gradient */}
        <defs>
          <linearGradient id="mhkAparBody" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#991B1B" />
            <stop offset="32%" stopColor="#EF4444" />
            <stop offset="55%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
        </defs>

        {/* Handle & Valve */}
        <path d="M168 20 L196 15 L198 20 L172 25 Z" fill="#1E293B" />
        <rect x="172" y="24" width="16" height="10" rx="2" fill="#475569" />
        {/* Safety Pin */}
        <circle cx="168" cy="24" r="3.5" fill="none" stroke="#00A651" strokeWidth="2" />
        <line x1="171" y1="24" x2="177" y2="24" stroke="#00A651" strokeWidth="1.5" />
        {/* Pressure Gauge */}
        <circle cx="188" cy="30" r="4.5" fill="#F8FAFC" stroke="#991B1B" strokeWidth="1.5" />
        <line x1="188" y1="30" x2="190" y2="27.5" stroke="#00A651" strokeWidth="1.4" />
        {/* Neck */}
        <rect x="171" y="34" width="18" height="7" rx="1.5" fill="#64748B" />
        {/* Main Tank (Red APAR) */}
        <path
          d="M158 55 C158 43 166 40 180 40 C194 40 202 43 202 55 L202 136 C202 142 197 146 180 146 C163 146 158 142 158 136 Z"
          fill="url(#mhkAparBody)"
        />
        {/* Subtle vertical specular sheen */}
        <rect x="167" y="47" width="4" height="92" rx="2" fill="#FFFFFF" fillOpacity="0.18" />
        {/* Label strip on red tank */}
        <rect x="163" y="68" width="34" height="36" rx="3" fill="#FFFFFF" fillOpacity="0.94" />
        <rect x="166" y="73" width="28" height="4" rx="1" fill="#DC2626" />
        <rect x="166" y="81" width="22" height="3" rx="1" fill="#1E293B" />
        <rect x="166" y="87" width="26" height="2.5" rx="1" fill="#94A3B8" />
        <rect x="166" y="92" width="18" height="2.5" rx="1" fill="#94A3B8" />

        {/* Hose & Nozzle */}
        <path
          d="M172 30 C145 32 142 62 145 125"
          fill="none"
          stroke="#1E293B"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path d="M139 124 L151 124 L154 142 L136 142 Z" fill="#0F172A" />

        {/* Left Callouts */}
        <g className="fill-slate-600 dark:fill-slate-300" fontSize="10" fontWeight="600">
          <text x="115" y="25" textAnchor="end">Pin Pengaman</text>
          <line x1="120" y1="22" x2="163" y2="24" stroke="#94A3B8" strokeWidth="1" />

          <text x="115" y="45" textAnchor="end">Valve</text>
          <line x1="120" y1="42" x2="170" y2="30" stroke="#94A3B8" strokeWidth="1" />

          <text x="115" y="74" textAnchor="end">Hose</text>
          <line x1="120" y1="71" x2="144" y2="71" stroke="#94A3B8" strokeWidth="1" />

          <text x="115" y="136" textAnchor="end">Nozzle</text>
          <line x1="120" y1="133" x2="136" y2="133" stroke="#94A3B8" strokeWidth="1" />
        </g>

        {/* Right Callouts */}
        <g className="fill-slate-600 dark:fill-slate-300" fontSize="10" fontWeight="600">
          <text x="242" y="21" textAnchor="start">Handle</text>
          <line x1="199" y1="18" x2="237" y2="18" stroke="#94A3B8" strokeWidth="1" />

          <text x="242" y="38" textAnchor="start">Pressure</text>
          <line x1="194" y1="31" x2="237" y2="35" stroke="#94A3B8" strokeWidth="1" />

          <text x="242" y="88" textAnchor="start">Tabung</text>
          <line x1="204" y1="85" x2="237" y2="85" stroke="#94A3B8" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

export function FireProtectionWorkspace({
  token,
  user,
  theme,
  customLogoUrl,
  aparUnits,
  aparSpareUnits,
  hydrantUnits,
  sumatoUnits,
  kotakK3Units,
  apdInventory,
  fireDrillReports: allFireDrillReports,
  records: allRecords,
  initialEditAparId,
  onClearInitialEditApar,
  initialCardAparId,
  onClearInitialCardApar,
  initialCardHydrantId,
  onClearInitialCardHydrant,
  initialCardKotakK3Id,
  onClearInitialCardKotakK3,
  initialTanggaDaruratUnitId,
  onClearInitialTanggaDarurat,
  initialEmergencyCallLiftUnitId,
  onClearInitialEmergencyCallLift,
  onOpenBarcodeScanner,
  onCreateApar,
  onUpdateApar,
  onSaveAparInspection,
  onDeleteApar,
  onImportApar,
  onCreateAparSpare,
  onUpdateAparSpare,
  onDeleteAparSpare,
  onCreateHydrant,
  onUpdateHydrant,
  onSaveHydrantInspection,
  onDeleteHydrant,
  onImportHydrant,
  onCreateSumato,
  onUpdateSumato,
  onDeleteSumato,
  onImportSumato,
  onCreateKotakK3,
  onUpdateKotakK3,
  onSaveKotakK3Inspection,
  onDeleteKotakK3,
  onCreateApdItem,
  onUpdateApdItem,
  onDeleteApdItem,
  onCreateFireDrill,
  onUpdateFireDrill,
  onDeleteFireDrill,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: FireProtectionWorkspaceProps) {
  // Filter tahun data periodik (drill, FSRA/checklist, inspeksi): rentang tahun
  // data tertua (atau 2026) s.d. tahun berjalan + 10. Inventaris master tetap utuh.
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'k3_proteksi_kebakaran'),
    [allRecords]
  );
  const availableYears = useMemo(
    () =>
      buildYearOptions([
        ...moduleAllRecords.map((r) => recordYear(r)),
        ...allFireDrillReports.map((d) => extractYear(d.tanggal)),
        ...aparUnits.map((u) => u.year),
        ...hydrantUnits.map((u) => u.year),
        ...kotakK3Units.map((u) => u.year),
      ]),
    [moduleAllRecords, allFireDrillReports, aparUnits, hydrantUnits, kotakK3Units]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const fireDrillReports = useMemo(
    () => filterByYear(allFireDrillReports, yearFilter, (d) => extractYear(d.tanggal)),
    [allFireDrillReports, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );
  // Saringan bulan pendamping tahun: hanya mempersempit daftar yang
  // terlihat (record checklist/pelatihan, laporan drill, tabel APAR).
  // Statistik pilar dan seluruh ekspor tetap memakai cakupan tahun
  // (records/fireDrillReports/yearScopedModuleRecords). Bagian Hydrant,
  // Kotak K3, Sumato, FSRA, dan Pengujian Hydrant punya saringan
  // Tahun+Bulan sendiri sehingga prop-nya tidak diubah.
  const [monthFilter, setMonthFilter] = useState<string>('SEMUA');
  const visibleRecords = useMemo(
    () => filterByYearMonth(records, 'SEMUA', monthFilter, (r) => r.date || r.createdAt),
    [records, monthFilter]
  );
  const visibleFireDrillReports = useMemo(
    () => filterByYearMonth(fireDrillReports, 'SEMUA', monthFilter, (d) => d.tanggal),
    [fireDrillReports, monthFilter]
  );

  const buildAparSheets = (): ExportSheetData[] => {
    const correctionsMap = readMonthlyCorrectionsMap();
    return [
    objectsToSheet(
      'APAR',
      aparUnits.map((u) => ({
        ...u,
        inspections: `${Object.keys(u.inspections ?? {}).length} bulan terinspeksi`,
      })) as unknown as Record<string, unknown>[],
      undefined,
      'Inventaris master APAR (seluruh unit). Rincian inspeksi bulanan ada pada sheet Inspeksi APAR.'
    ),
    {
      name: 'Inspeksi APAR',
      headers: ['Nomor APAR', 'Lantai', 'Posisi', 'Media', 'Kapasitas (kg)', 'Tahun', 'Bulan', 'Tanggal Inspeksi', 'Pin Pengaman', 'Valve', 'Handle', 'Pressure', 'Tabung', 'Hose', 'Nozzle', 'Roda', 'Pemeriksa', 'Jabatan Pemeriksa', 'Catatan', 'Koreksi Admin'],
      rows: aparUnits
        .filter((u) => yearFilter === 'SEMUA' || u.year === Number(yearFilter))
        .flatMap((u) =>
          Object.entries(u.inspections ?? {}).map(([bulan, insp]) => [
            u.nomor, u.lantai, u.posisi, u.jenis, u.kapasitasKg, u.year, bulan,
            insp?.tanggalInspeksi ?? '', insp?.pinPengaman ?? '', insp?.valve ?? '',
            insp?.handle ?? '', insp?.pressure ?? '', insp?.tabung ?? '', insp?.hose ?? '',
            insp?.nozzle ?? '', insp?.roda ?? '', insp?.inspectorName ?? insp?.paraf ?? '',
            insp ? signerTitleOrDefault(insp.inspectorTitle) : '', insp?.catatan ?? '',
            monthlyCorrectionMarkerForMonthKey(correctionsMap, 'apar', u.year, bulan),
          ])
        ),
    },
    objectsToSheet('APAR Cadangan', aparSpareUnits as unknown as Record<string, unknown>[]),
    ];
  };

  const buildHydrantSheets = (): ExportSheetData[] => {
    const correctionsMap = readMonthlyCorrectionsMap();
    return [
    objectsToSheet(
      'Hydrant',
      hydrantUnits.map((u) => ({
        ...u,
        inspections: `${Object.keys(u.inspections ?? {}).length} bulan terinspeksi`,
      })) as unknown as Record<string, unknown>[],
      undefined,
      'Inventaris master hydrant (seluruh unit). Rincian inspeksi bulanan ada pada sheet Inspeksi Hydrant.'
    ),
    {
      name: 'Inspeksi Hydrant',
      headers: ['Nomor Hydrant', 'Lantai', 'Lokasi', 'Tipe Box', 'Tahun', 'Bulan', 'Tanggal Inspeksi', 'Item Normal', 'Lampu Indikator', 'Pull/Push Button', 'Phone Jack', 'Horn/Sirene', 'Hose/Selang', 'Nozzle', 'Valve', 'Pemeriksa', 'Jabatan Pemeriksa', 'Catatan', 'Koreksi Admin'],
      rows: hydrantUnits
        .filter((u) => yearFilter === 'SEMUA' || u.year === Number(yearFilter))
        .flatMap((u) =>
          Object.entries(u.inspections ?? {}).map(([bulan, insp]) => [
            u.nomor, u.lantai, u.lokasi, u.tipeBox, u.year, bulan,
            insp?.tanggalInspeksi ?? '', insp?.itemNormal ?? '', insp?.lampuIndikator ?? '',
            insp?.pullPushButton ?? '', insp?.phoneJack ?? '', insp?.hornSirene ?? '',
            insp?.hoseSelang ?? '', insp?.nozzle ?? '', insp?.valve ?? '',
            insp?.inspectorName ?? insp?.paraf ?? '',
            insp ? signerTitleOrDefault(insp.inspectorTitle) : '', insp?.catatan ?? '',
            monthlyCorrectionMarkerForMonthKey(correctionsMap, 'hydrant', u.year, bulan),
          ])
        ),
    },
    ];
  };

  /** Sheet hasil Pengujian Hydrant berkala (mengikuti saringan tahun ekspor). */
  const buildHydrantTestSheets = (): ExportSheetData[] => {
    const testRecords = yearScopedModuleRecords
      .filter(matchesHydrantTestRecord)
      .sort((a, b) => b.date.localeCompare(a.date));
    const summary = summarizeHydrantTests(testRecords);
    return [
      {
        name: 'Pengujian Hydrant',
        headers: [
          'Kode',
          'Tanggal Pengujian',
          'Titik / Lokasi Hydrant',
          'Petugas Penguji',
          'Tekanan Air',
          'Debit / Aliran',
          'Kondisi Selang',
          'Kondisi Nozzle',
          'Kondisi Box Hydrant',
          'Kebocoran',
          'Rincian Kebocoran',
          'Kesimpulan',
          'Catatan Tindak Lanjut',
          'Status',
          'Diverifikasi Oleh',
          'Tanggal Verifikasi',
          'Catatan Verifikasi',
          'Foto Dokumentasi',
        ],
        rows: testRecords.map((rec) => {
          const data = resolveHydrantTestData(rec);
          return [
            rec.code,
            rec.date,
            data.hydrantPoint,
            data.testerName,
            formatHydrantPressure(data.pressureBar),
            formatHydrantFlow(data.flowRateLpm),
            data.hoseCondition,
            data.nozzleCondition,
            data.boxCondition,
            data.leakage,
            data.leakageNote ?? '',
            data.conclusion,
            data.followUpNote ?? rec.notes ?? '',
            rec.status,
            rec.verifiedBy ?? '',
            rec.verifiedAt ?? '',
            rec.verificationNote ?? '',
            rec.attachment ? rec.attachment.fileName : '',
          ];
        }),
        note: `Hasil Pengujian Hydrant berkala: ${summary.total} pengujian, ${summary.goodCount} berfungsi baik (${summary.goodPct}%), ${summary.repairCount} perlu perbaikan, ${summary.leakageCount} dengan kebocoran.`,
      },
    ];
  };

  const buildKotakK3Sheets = (): ExportSheetData[] => {
    const correctionsMap = readMonthlyCorrectionsMap();
    return [
    objectsToSheet(
      'Kotak K3',
      kotakK3Units.map((u) => ({
        ...u,
        items: (u.items ?? []).map((it) => `${it.jenisAlat}: ${it.jumlah} (${it.keterangan})`).join('; '),
        inspections: `${Object.keys(u.inspections ?? {}).length} bulan terinspeksi`,
      })) as unknown as Record<string, unknown>[]
    ),
    {
      name: 'Inspeksi Kotak K3',
      headers: ['Nomor Kotak', 'Lantai', 'Posisi', 'Jenis Box', 'Tahun', 'Bulan', 'Tanggal Inspeksi', 'Pemeriksa', 'Jabatan Pemeriksa', 'Hasil Item', 'Catatan', 'Koreksi Admin'],
      rows: kotakK3Units
        .filter((u) => yearFilter === 'SEMUA' || u.year === Number(yearFilter))
        .flatMap((u) =>
          Object.entries(u.inspections ?? {}).map(([bulan, insp]) => [
            u.nomor, u.lantai, u.posisi, u.jenisBox, u.year ?? '', bulan,
            insp?.tanggalInspeksi ?? '', insp?.inspectorName ?? insp?.paraf ?? '',
            insp
              ? signerTitleOrDefault(insp.inspectorTitle, DEFAULT_KOTAK_K3_INSPECTOR_TITLE)
              : '',
            Object.entries(insp?.itemChecks ?? {}).map(([k, v]) => `${k}: ${v || '-'}`).join('; '),
            insp?.catatan ?? '',
            monthlyCorrectionMarkerForMonthKey(correctionsMap, 'kotak-k3', u.year ?? 0, bulan),
          ])
        ),
    },
    ];
  };

  const buildDrillSheets = (): ExportSheetData[] => [
    objectsToSheet('Fire Drill & Simulasi', fireDrillReports as unknown as Record<string, unknown>[]),
    buildCountRecapSheet('Rekap Drill', fireDrillReports, [
      { label: 'Per Skenario', keyFn: (d) => d.skenario },
      { label: 'Per Status', keyFn: (d) => d.status },
      { label: 'Per Lokasi', keyFn: (d) => d.lokasi },
    ], [['Total peserta', fireDrillReports.reduce((s, d) => s + (d.jumlahPeserta ?? 0), 0)]]),
  ];

  const buildFireRecapSheet = (): ExportSheetData =>
    buildCountRecapSheet('Rekap Proteksi Kebakaran', aparUnits, [
      { label: 'APAR per Lantai', keyFn: (u) => u.lantai },
      { label: 'APAR per Media', keyFn: (u) => u.jenis },
      { label: 'APAR per Tahun Kedaluwarsa', keyFn: (u) => String(extractYear(u.expDate) ?? '(tanpa tanggal)') },
      { label: 'APAR per Tahun Inspeksi', keyFn: (u) => String(u.year) },
    ], [
      ['Total APAR', aparUnits.length],
      ['Total APAR cadangan', aparSpareUnits.length],
      ['Total hydrant', hydrantUnits.length],
      ['Total sumato', sumatoUnits.length],
      ['Total kotak K3', kotakK3Units.length],
      ['Total item APD', apdInventory.length],
      ['Total fire drill (periode terpilih)', fireDrillReports.length],
      ['Total catatan FSRA/checklist (periode terpilih)', yearScopedModuleRecords.length],
    ]);

  const buildFsraSheetsForExport = (): ExportSheetData[] => {
    const fromSection = fsraRef.current?.getExportSheets();
    if (fromSection && fromSection.length > 0) return fromSection;
    const workbooks = loadFsraWorkbooks();
    const years = Object.keys(workbooks).map(Number).filter(Number.isFinite).sort((a, b) => b - a);
    const year = yearFilter !== 'SEMUA' ? Number(yearFilter) : years[0] ?? 2026;
    const wb = workbooks[year];
    const headers = ['No', 'Kategori', 'Nama Kategori', 'PIC', 'Item Penilaian', 'Penilaian', 'Catatan Pendukung'];
    if (!wb) {
      return [{ name: 'Data FSRA', headers, rows: [], note: `Belum ada data instrumen FSRA untuk Tahun ${year}.` }];
    }
    const summary = computeFsraSummary(wb);
    const ratingId = (r: string) => (r === 'baik' ? 'Baik' : r === 'kurang_baik' ? 'Kurang Baik' : r === 'na' ? 'N/A' : 'Belum Diisi');
    return [
      {
        name: 'Data FSRA',
        headers,
        rows: [...wb.items].sort((a, b) => a.no - b.no).map((it) => [
          it.no, it.category, FSRA_CATEGORY_MAP[it.category]?.name ?? '', it.pic, it.question, ratingId(it.rating), it.supportingNote,
        ]),
        note: `Instrumen FSRA Tahun ${year}.`,
      },
      {
        name: 'Temuan FSRA',
        headers: ['No', 'Rincian Temuan', 'Kontrol Sudah Ada', 'Kontrol Tambahan', 'Dilakukan Oleh', 'Direview Oleh', 'Deadline', 'Status', 'Item Terkait'],
        rows: wb.findings.map((f, i) => [i + 1, f.rincianTemuan, f.kontrolSudahAda, f.kontrolTambahan, f.dilakukanOleh, f.direviewOleh, f.deadline, f.status, f.linkedItemNo ?? '']),
      },
      {
        name: 'Rekap per Kategori FSRA',
        headers: ['Kode', 'Kategori', 'PIC', 'Total', 'Baik', 'Kurang Baik', 'N/A', 'Belum Diisi', 'Baik (%)'],
        rows: summary.categories.map((c) => [c.code, c.name, c.picLabel, c.total, c.baik, c.kurangBaik, c.na, c.kosong, Math.round(c.baikPct * 10) / 10]),
      },
    ];
  };

  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'),
      title: 'Export Semua Data - Proteksi Kebakaran',
      slug: 'proteksi-kebakaran',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildAparSheets(),
        ...buildHydrantSheets(),
        ...buildHydrantTestSheets(),
        objectsToSheet('Sumato', sumatoUnits as unknown as Record<string, unknown>[]),
        ...buildKotakK3Sheets(),
        objectsToSheet('APD', apdInventory as unknown as Record<string, unknown>[]),
        ...buildDrillSheets(),
        ...buildFsraSheetsForExport(),
        ...buildRecordSheets(yearScopedModuleRecords, { dataSheetName: 'Data FSRA & Checklist' }),
        buildFireRecapSheet(),
        buildMonthlyCorrectionSheet(['apar', 'hydrant', 'kotak-k3'], yearFilter),
        ...verificationSheets(['apar', 'hydrant', 'kotak-k3']),
        ...dataVerificationSheets([
          'apar-unit',
          'hydrant-unit',
          'kotak-k3-unit',
          'sumato-unit',
          'apd-inventory',
          'record',
        ]),
      ],
    }, format);
  };

  const handleExportSubbagian = async (format: ExportFormat) => {
    const base = { yearLabel: yearFilterLabel(yearFilter), preparedBy: user.name };
    if (pillar === 'fsra') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'),
        ...base,
        title: 'Export Subbagian - Fire Safety Risk Assessment (FSRA)',
        slug: 'proteksi-kebakaran-fsra',
        yearLabel: String(fsraRef.current?.getActiveYear() ?? yearFilterLabel(yearFilter)),
        sheets: buildFsraSheetsForExport(),
      }, format);
      return;
    }
    if (pillar === 'simulasi') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'), ...base, title: 'Export Subbagian - Simulasi Kebakaran & Evakuasi', slug: 'proteksi-kebakaran-simulasi', sheets: buildDrillSheets() }, format);
      return;
    }
    if (pillar === 'kotak_emergency') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'), ...base, title: 'Export Subbagian - Kotak Emergency (HSE)', slug: 'proteksi-kebakaran-kotak-k3', sheets: [...buildKotakK3Sheets(), buildMonthlyCorrectionSheet(['kotak-k3'], yearFilter), ...verificationSheets(['kotak-k3']), ...dataVerificationSheets(['kotak-k3-unit', 'apd-inventory'])] }, format);
      return;
    }
    if (pillar === 'aktif') {
      const sheets =
        aktifTab === 'hydrant' ? [...buildHydrantSheets(), buildMonthlyCorrectionSheet(['hydrant'], yearFilter), ...verificationSheets(['hydrant']), ...dataVerificationSheets(['hydrant-unit'])]
        : aktifTab === 'sumato' ? [objectsToSheet('Sumato', sumatoUnits as unknown as Record<string, unknown>[]), ...dataVerificationSheets(['sumato-unit'])]
        : aktifTab === 'mcfa' ? buildRecordSheets(yearScopedModuleRecords.filter((r) => /mcfa/i.test(`${r.subCategory} ${r.title}`)))
        : [...buildAparSheets(), buildMonthlyCorrectionSheet(['apar'], yearFilter), ...verificationSheets(['apar']), ...dataVerificationSheets(['apar-unit'])];
      await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'), ...base, title: `Export Subbagian - Proteksi Aktif (${aktifTab})`, slug: `proteksi-kebakaran-aktif-${aktifTab}`, sheets }, format);
      return;
    }
    if (pillar === 'uji_pemeliharaan') {
      await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'),
        ...base,
        title: 'Export Subbagian - Uji Coba & Pemeliharaan',
        slug: 'proteksi-kebakaran-uji-pemeliharaan',
        sheets: [...buildAparSheets(), ...buildHydrantSheets(), ...buildHydrantTestSheets(), ...buildKotakK3Sheets(), ...buildRecordSheets(yearScopedModuleRecords), buildMonthlyCorrectionSheet(['apar', 'hydrant', 'kotak-k3'], yearFilter), ...verificationSheets(['apar', 'hydrant', 'kotak-k3']), ...dataVerificationSheets(['apar-unit', 'hydrant-unit', 'kotak-k3-unit', 'record'])],
      }, format);
      return;
    }
    const keyword = pillar === 'pelatihan' ? /pelatihan|training/i : pillar === 'mkkg' ? /mkkg|sertifikat/i : /tangga darurat/i;
    const label = pillar === 'pelatihan' ? 'Pelatihan Penanggulangan Kebakaran' : pillar === 'mkkg' ? 'MKKG' : 'Proteksi Kebakaran Pasif';
    await downloadExportWorkbook({
      flows: catalogFlow('k3_proteksi_kebakaran'),
      ...base,
      title: `Export Subbagian - ${label}`,
      slug: `proteksi-kebakaran-${pillar}`,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter((r) => keyword.test(`${r.subCategory} ${r.title} ${r.reportTitle ?? ''}`))),
    }, format);
  };

  const [pillar, setPillar] = useState<FirePillar>('fsra');
  const [aktifTab, setAktifTab] = useState<AktifSubTab>('apar');
  const [pasifTab, setPasifTab] = useState<PasifSubTab>('tangga_darurat');
  const [ujiTab, setUjiTab] = useState<UjiSubTab>('apar_check');
  const [emergencySubTab, setEmergencySubTab] = useState<'boxes' | 'warehouse'>('boxes');

  const [aparTab, setAparTab] = useState<AparTab>('inventory');
  const [scanPriorityMode, setScanPriorityMode] = useState<'apar' | 'hydrant' | 'kotak_emergency' | null>(null);
  const [pendingHydrantCardId, setPendingHydrantCardId] = useState<string | null>(null);
  const [batchBarcodeCategory, setBatchBarcodeCategory] = useState<'apar' | 'hydrant' | null>(null);

  const hydrantRef = useRef<HydrantSectionHandle | null>(null);
  const hydrantTestRef = useRef<HydrantTestSectionHandle | null>(null);
  const sumatoRef = useRef<SumatoSectionHandle | null>(null);
  const kotakK3Ref = useRef<KotakK3SectionHandle | null>(null);
  const emergencyHubRef = useRef<KotakEmergencyHubHandle | null>(null);
  const fireDrillRef = useRef<FireDrillSectionHandle | null>(null);
  const fireTrainingRef = useRef<FireTrainingSectionHandle | null>(null);
  const checklistRef = useRef<FireChecklistPanelHandle | null>(null);
  const mcfaRef = useRef<McfaBeritaAcaraSectionHandle | null>(null);
  const pengujianMcfaRef = useRef<PengujianMcfaHandle | null>(null);
  const tanggaDaruratRef = useRef<TanggaDaruratSectionHandle | null>(null);
  const emergencyCallLiftRef = useRef<EmergencyCallLiftSectionHandle | null>(null);
  const siameseRef = useRef<PengujianSiameseSectionHandle | null>(null);
  const mkkgRef = useRef<MkkgAuditSectionHandle | null>(null);
  const fsraRef = useRef<FsraAssessmentHandle | null>(null);
  const [fsraItemCount, setFsraItemCount] = useState<number>(58);

  // APAR Inventory filters
  const [selectedFloor, setSelectedFloor] = useState<'ALL' | AparFloorGroup>('ALL');
  const [selectedMedia, setSelectedMedia] = useState<'ALL' | AparMediaType>('ALL');
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [expiryHorizon, setExpiryHorizon] = useState<ExpiryHorizonView>('3m');
  const [searchQuery, setSearchQuery] = useState('');
  const expiryPanelRef = useRef<HTMLDivElement | null>(null);

  // Kartu Pemeriksaan 2026 state
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(() => getCurrentMonthKey());
  const [aparWizardStep, setAparWizardStep] = useState<ChecklistWizardStep>(1);
  const [monthForm, setMonthForm] = useState<Omit<AparMonthlyInspection, 'updatedAt'> | null>(null);
  // Draf otomatis ceklis APAR berjalan (per unit + tahun + bulan)
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<AparDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [loadedDraftKey, setLoadedDraftKey] = useState('mhkn_hse_ceklis_apar_draft_v1:none');
  const [savingInspection, setSavingInspection] = useState(false);
  const [inspectionToast, setInspectionToast] = useState<string | null>(null);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [barcodeLabelUnit, setBarcodeLabelUnit] = useState<AparUnit | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ url: string; caption: string } | null>(null);
  const [scanBanner, setScanBanner] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Add / Edit APAR Modal state
  const [unitModalMode, setUnitModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingUnit, setEditingUnit] = useState<AparUnit | null>(null);
  const [unitForm, setUnitForm] = useState<AparUnitFormState>(() => createEmptyAparForm('BASEMENT'));
  const [savingUnit, setSavingUnit] = useState(false);
  const [unitFormError, setUnitFormError] = useState<string | null>(null);

  // Excel import state
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isDark = theme === 'dark';
  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';
  const logoSrc = customLogoUrl || (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);

  const sortedUnits = useMemo(() => {
    const floorRank = new Map(APAR_FLOORS_ORDER.map((f, i) => [f, i]));
    return [...aparUnits].sort((a, b) => {
      const fa = floorRank.get(a.lantai) ?? 99;
      const fb = floorRank.get(b.lantai) ?? 99;
      if (fa !== fb) return fa - fb;
      return a.no - b.no;
    });
  }, [aparUnits]);

  // Keep selectedUnitId valid
  useEffect(() => {
    if (!selectedUnitId && sortedUnits.length > 0) {
      setSelectedUnitId(sortedUnits[0].id);
    } else if (selectedUnitId && !sortedUnits.some((u) => u.id === selectedUnitId) && sortedUnits.length > 0) {
      setSelectedUnitId(sortedUnits[0].id);
    }
  }, [selectedUnitId, sortedUnits]);

  const activeCardUnit = useMemo(
    () => sortedUnits.find((u) => u.id === selectedUnitId) ?? sortedUnits[0] ?? null,
    [sortedUnits, selectedUnitId]
  );

  // Unit checklist per tahun: tahun tanpa salinan unit tampil kosong
  // (data 2027+ tidak menampilkan isian 2026).
  const yearCardUnit = useMemo(() => {
    if (!activeCardUnit) return null;
    if (activeCardUnit.year === selectedYear) return activeCardUnit;
    return (
      aparUnits.find((u) => u.nomor === activeCardUnit.nomor && u.year === selectedYear) ?? null
    );
  }, [activeCardUnit, aparUnits, selectedYear]);

  // ===== Draf otomatis ceklis APAR =====
  const draftFingerprint = useMemo(
    () => (monthForm ? JSON.stringify(monthForm) : ''),
    [monthForm]
  );
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<AparDraftData>({
    key: loadedDraftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: Boolean(activeCardUnit && monthForm) && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: () => ({
      monthForm: monthForm as Omit<AparMonthlyInspection, 'updatedAt'>,
      wizardStep: aparWizardStep,
    }),
    slim: slimAparDraft,
    onSaved: (savedAt, photosDropped) => {
      const data = draftFlushRef.current.data;
      if (data) setSavedDraft({ savedAt, photosDropped, data });
    },
  });
  // Konteks draf yang sedang dimuat di formulir; dipakai untuk flush saat
  // berpindah unit/periode atau komponen ditutup sebelum jeda autosave.
  const draftFlushRef = useRef<{
    key: string;
    data: AparDraftData | null;
    fingerprint: string;
    initialFingerprint: string;
  }>({ key: loadedDraftKey, data: null, fingerprint: '', initialFingerprint: '' });
  if (monthForm) {
    draftFlushRef.current = {
      key: loadedDraftKey,
      data: { monthForm, wizardStep: aparWizardStep },
      fingerprint: draftFingerprint,
      initialFingerprint,
    };
  }
  const flushCurrentDraft = () => {
    const ctx = draftFlushRef.current;
    if (ctx.data && ctx.fingerprint !== ctx.initialFingerprint) {
      writeFormDraft(ctx.key, ctx.data, slimAparDraft);
    }
  };

  const resumeDraft = () => {
    if (!savedDraft) return;
    setMonthForm(savedDraft.data.monthForm);
    setAparWizardStep(savedDraft.data.wizardStep);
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

  // Sync monthly inspection editor whenever unit or month changes
  useEffect(() => {
    if (activeCardUnit) {
      const key = aparDraftKey(activeCardUnit.id, selectedYear, selectedMonth);
      const nextForm = createDefaultMonthForm(
        yearCardUnit ?? { ...activeCardUnit, inspections: {} },
        selectedMonth,
        user.name
      );
      setMonthForm(nextForm);
      setInspectionError(null);
      setAparWizardStep(1);
      setLoadedDraftKey(key);
      const fp = JSON.stringify(nextForm);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existingDraft = readFormDraft<AparDraftData>(key);
      if (existingDraft && JSON.stringify(existingDraft.data.monthForm) !== fp) {
        setSavedDraft(existingDraft);
        setDraftBannerVisible(true);
      } else {
        if (existingDraft) clearFormDraft(key);
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
    }
    return () => {
      flushCurrentDraft();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCardUnit, yearCardUnit, selectedMonth, user.name]);

  // Kunci ceklis bulanan: pengisian hanya aktif pada tanggal 1 untuk bulan berjalan.
  // Jalur koreksi Admin HSE membuka periode terkunci (selain masa depan) dalam
  // sesi ini setelah alasan tertulis diisi; penyimpanan mencatat jejak koreksi.
  const monthlyMonthIndex = aparMonthKeyToIndex(selectedMonth);
  const monthlyLock = getMonthlyPeriodLockState(selectedYear, monthlyMonthIndex);
  const monthlyFilled = isMonthlyEntryFilled(yearCardUnit?.inspections?.[selectedMonth]);
  const monthlyPeriodKey = monthlyCorrectionKey('apar', selectedYear, monthlyMonthIndex);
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
    'apar',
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
      'apar',
      selectedYear,
      monthlyMonthIndex,
      correctionSession.reason
    );
    setMonthlyCorrectionsMap(result.monthlyChecklistCorrections);
    return true;
  };


  const currentMonthKey = getCurrentMonthKey();

  const aparStats = useMemo(() => {
    const total = sortedUnits.length;
    const powder = sortedUnits.filter((u) => u.jenis === 'POWDER').length;
    const co2 = sortedUnits.filter((u) => u.jenis === 'CO2').length;
    const waterSpray = sortedUnits.filter((u) => u.jenis === 'WATER SPRAY').length;
    const inspectedThisMonth = sortedUnits.filter((u) => Boolean(u.inspections?.[currentMonthKey])).length;
    const inspectedAny = sortedUnits.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
    const damaged = sortedUnits.filter((u) => getUnitCondition(u) === 'DAMAGED').length;
    const exp2027 = sortedUnits.filter((u) => u.expDate.includes('2027') || u.expDate.includes('-27')).length;
    return { total, powder, co2, waterSpray, inspectedThisMonth, inspectedAny, damaged, exp2027 };
  }, [sortedUnits, currentMonthKey]);

  const expirySummary = useMemo(() => buildExpiryHorizonSummary(sortedUnits), [sortedUnits]);

  const activeNotifSummary = useMemo(() => {
    let twoMonths = 0;
    let monthlyWeekly = 0;
    let dailyWeek = 0;
    let expired = 0;
    for (const u of sortedUnits) {
      const ev = evaluateAparExpiryNotification(u);
      if (!ev) continue;
      if (ev.stage === 'TWO_MONTHS_BEFORE') twoMonths++;
      else if (ev.stage === 'EXPIRY_MONTH_WEEKLY') monthlyWeekly++;
      else if (ev.stage === 'EXPIRY_WEEK_DAILY') dailyWeek++;
      else if (ev.stage === 'EXPIRED_DAILY') expired++;
    }
    return {
      total: twoMonths + monthlyWeekly + dailyWeek + expired,
      twoMonths,
      monthlyWeekly,
      dailyWeek,
      expired,
    };
  }, [sortedUnits]);

  const expiryByUnitId = useMemo(() => {
    const map = new Map<string, AparExpiryEvaluation>();
    for (const ev of expirySummary.evaluations) {
      map.set(ev.unit.id, ev);
    }
    return map;
  }, [expirySummary]);

  const horizonEvaluations = useMemo(() => {
    if (expiryHorizon === '3m') return expirySummary.within3MonthsItems;
    if (expiryHorizon === '6m') return expirySummary.within6MonthsItems;
    if (expiryHorizon === '12m') return expirySummary.within12MonthsItems;
    return expirySummary.evaluations;
  }, [expiryHorizon, expirySummary]);

  const floorCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of APAR_FLOORS_ORDER) map[f] = 0;
    for (const u of sortedUnits) map[u.lantai] = (map[u.lantai] ?? 0) + 1;
    return map;
  }, [sortedUnits]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedUnits.filter((u) => {
      if (selectedFloor !== 'ALL' && u.lantai !== selectedFloor) return false;
      if (selectedMedia !== 'ALL' && u.jenis !== selectedMedia) return false;
      if (conditionFilter !== 'ALL' && getUnitCondition(u) !== conditionFilter) return false;
      if (expiryFilter !== 'ALL') {
        const ev = expiryByUnitId.get(u.id);
        if (!ev) return false;
        if (expiryFilter === 'WITHIN_3M' && !ev.isWithin3Months) return false;
        if (expiryFilter === 'WITHIN_6M' && !ev.isWithin6Months) return false;
        if (expiryFilter === 'WITHIN_12M' && !ev.isWithin12Months) return false;
        if (expiryFilter === 'SAFE' && ev.tier !== 'SAFE') return false;
      }
      if (q) {
        const hay = `${u.nomor} ${u.posisi} ${u.lantai} ${u.jenis} ${u.expDate} ${u.keterangan ?? ''} ${u.pic}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedUnits, selectedFloor, selectedMedia, conditionFilter, expiryFilter, expiryByUnitId, searchQuery]);

  // Bulan pada tabel APAR berarti unit mempunyai inspeksi terisi pada
  // bulan itu (pada salinan tahun terpilih bila tahun tertentu dipilih).
  // Tahun saja tidak menyembunyikan inventaris master, seperti sebelumnya;
  // ekspor laporan APAR tetap memakai filteredUnits.
  const aparVisibleUnits = useMemo(
    () =>
      monthFilter === 'SEMUA'
        ? filteredUnits
        : filteredUnits.filter(
            (u) =>
              (yearFilter === 'SEMUA' || u.year === Number(yearFilter)) &&
              aparHasFilledInspectionInMonth(u, monthFilter)
          ),
    [filteredUnits, monthFilter, yearFilter]
  );

  const rekapRows = useMemo(() => {
    return APAR_FLOORS_ORDER.map((floor) => {
      const items = sortedUnits.filter((u) => u.lantai === floor);
      const powder = items.filter((u) => u.jenis === 'POWDER').length;
      const co2 = items.filter((u) => u.jenis === 'CO2').length;
      const waterSpray = items.filter((u) => u.jenis === 'WATER SPRAY').length;
      const inspected = items.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
      const damaged = items.filter((u) => getUnitCondition(u) === 'DAMAGED').length;
      const pct = items.length > 0 ? Math.round((inspected / items.length) * 100) : 0;
      return {
        floor,
        shortLabel: SHORT_FLOOR_LABELS[floor],
        total: items.length,
        powder,
        co2,
        waterSpray,
        inspected,
        damaged,
        pct,
      };
    });
  }, [sortedUnits]);

  const fireRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'k3_proteksi_kebakaran'),
    [records]
  );

  const hydrantTestCount = useMemo(
    () => moduleAllRecords.filter(matchesHydrantTestRecord).length,
    [moduleAllRecords]
  );

  const pillarCounts = useMemo(() => {
    const fsra = fsraItemCount;
    const pelatihan = fireRecords.filter(
      (r) =>
        r.subCategory === FIRE_TRAINING_SUBCATEGORY || /pelatihan/i.test(r.subCategory || '')
    ).length;
    const mcfa = fireRecords.filter(isPengujianMcfaRecord).length;
    const mcfaBeritaAcara = fireRecords.filter((r) => Boolean(r.mcfaBeritaAcaraData)).length;
    const siamese = fireRecords.filter(isPengujianSiameseRecord).length;
    const tanggaDarurat = fireRecords.filter((r) =>
      matchesFireChecklistCategory(r, 'tangga_darurat')
    ).length;
    const emergencyCallLift = fireRecords.filter((r) =>
      matchesFireChecklistCategory(r, 'emergency_call_lift')
    ).length;
    const kotakK3Check = fireRecords.filter((r) =>
      matchesFireChecklistCategory(r, 'kotak_k3_check')
    ).length;
    const mkkg = fireRecords.filter((r) => matchesFireChecklistCategory(r, 'mkkg_audit')).length;

    return {
      fsra,
      pelatihan,
      simulasi: fireDrillReports.length,
      mcfa,
      mcfaBeritaAcara,
      aktifTotal: aparStats.total + hydrantUnits.length + sumatoUnits.length + mcfa,
      siamese,
      tanggaDarurat,
      pasifTotal: tanggaDarurat,
      emergencyCallLift,
      kotakK3Check,
      ujiTotal:
        mcfaBeritaAcara +
        emergencyCallLift +
        kotakK3Units.length +
        kotakK3Check +
        tanggaDarurat +
        siamese +
        hydrantTestCount,
      mkkg,
    };
  }, [
    fsraItemCount,
    fireRecords,
    fireDrillReports.length,
    aparStats.total,
    hydrantUnits.length,
    sumatoUnits.length,
    kotakK3Units.length,
    hydrantTestCount,
  ]);

  const isAparVisible =
    (pillar === 'aktif' && aktifTab === 'apar') ||
    (pillar === 'uji_pemeliharaan' && ujiTab === 'apar_check');
  const isHydrantVisible =
    (pillar === 'aktif' && aktifTab === 'hydrant') ||
    (pillar === 'uji_pemeliharaan' && ujiTab === 'hydrant_check');
  const isSumatoVisible = pillar === 'aktif' && aktifTab === 'sumato';
  const isKotakK3InventoryVisible = pillar === 'uji_pemeliharaan' && ujiTab === 'kotak_k3';
  const isHydrantTestVisible = pillar === 'uji_pemeliharaan' && ujiTab === 'hydrant_test';
  const isChecklistPanelVisible =
    pillar === 'mkkg' ||
    (pillar === 'uji_pemeliharaan' &&
      (ujiTab === 'emergency_call_lift' || ujiTab === 'tangga_darurat'));

  const openInspectionCard = (unit: AparUnit) => {
    setSelectedUnitId(unit.id);
    setAparTab('card');
  };

  const openCreateAparModal = () => {
    setEditingUnit(null);
    setUnitForm(createEmptyAparForm(selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor));
    setUnitFormError(null);
    setUnitModalMode('create');
  };

  const openEditAparModal = (unit: AparUnit) => {
    setEditingUnit(unit);
    setUnitForm({
      nomor: unit.nomor,
      lantai: unit.lantai,
      posisi: unit.posisi,
      jenis: unit.jenis,
      kapasitasKg: String(unit.kapasitasKg),
      refillDate: unit.refillDate,
      expDate: unit.expDate,
      pic: unit.pic,
      keterangan: unit.keterangan ?? '',
    });
    setUnitFormError(null);
    setUnitModalMode('edit');
  };

  useEffect(() => {
    if (!initialEditAparId) return;
    const target = aparUnits.find((u) => u.id === initialEditAparId);
    if (target) {
      setPillar('aktif');
      setAktifTab('apar');
      openEditAparModal(target);
      onClearInitialEditApar?.();
    }
  }, [initialEditAparId, aparUnits, onClearInitialEditApar]);

  useEffect(() => {
    if (!initialCardAparId) return;
    const target = aparUnits.find((u) => u.id === initialCardAparId);
    if (target) {
      setPillar('aktif');
      setAktifTab('apar');
      setSelectedUnitId(target.id);
      setAparTab('card');
      setScanPriorityMode('apar');
      setScanBanner(
        `Barcode ${getAparBarcodeValue(target)} berhasil dipindai — Kartu Pemeriksaan APAR ${target.nomor} (${target.posisi}) dibuka.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onClearInitialCardApar?.();
    }
  }, [initialCardAparId, aparUnits, onClearInitialCardApar]);

  useEffect(() => {
    if (!initialCardHydrantId) return;
    const target = hydrantUnits.find((u) => u.id === initialCardHydrantId);
    if (target) {
      setPillar('aktif');
      setAktifTab('hydrant');
      setScanPriorityMode('hydrant');
      setPendingHydrantCardId(target.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onClearInitialCardHydrant?.();
    }
  }, [initialCardHydrantId, hydrantUnits, onClearInitialCardHydrant]);

  useEffect(() => {
    if (!pendingHydrantCardId) return;
    if (pillar !== 'aktif' || aktifTab !== 'hydrant') return;
    let rafId = 0;
    let attempts = 0;
    const tryOpen = () => {
      if (hydrantRef.current) {
        hydrantRef.current.openCardByUnitId(pendingHydrantCardId, true);
        setPendingHydrantCardId(null);
        return;
      }
      if (attempts < 10) {
        attempts += 1;
        rafId = window.requestAnimationFrame(tryOpen);
      }
    };
    rafId = window.requestAnimationFrame(tryOpen);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pendingHydrantCardId, pillar, aktifTab]);

  // Pindaian barcode/QR label Tangga Darurat membuka sub-bagian
  // Tangga Darurat; form pemantauan unitnya dibuka oleh section.
  useEffect(() => {
    if (!initialTanggaDaruratUnitId) return;
    setPillar('pasif');
    setPasifTab('tangga_darurat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialTanggaDaruratUnitId]);

  // Pindaian barcode/QR label Emergency Call Lift membuka sub-bagian
  // Emergency Call Lift; form ceklis unitnya dibuka oleh section.
  useEffect(() => {
    if (!initialEmergencyCallLiftUnitId) return;
    setPillar('uji_pemeliharaan');
    setUjiTab('emergency_call_lift');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialEmergencyCallLiftUnitId]);

  useEffect(() => {
    if (!initialCardKotakK3Id) return;
    setPillar('kotak_emergency');
    setEmergencySubTab('boxes');
    setScanPriorityMode('kotak_emergency');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialCardKotakK3Id]);

  const handleSaveUnitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitFormError(null);
    if (!unitForm.nomor.trim() || !unitForm.posisi.trim()) {
      setUnitFormError('Nomor APAR dan Posisi wajib diisi.');
      return;
    }
    const kap = Number(unitForm.kapasitasKg.replace(',', '.'));
    if (!Number.isFinite(kap) || kap <= 0) {
      setUnitFormError('Kapasitas (kg) harus berupa angka lebih dari 0.');
      return;
    }

    setSavingUnit(true);
    try {
      const payload: Partial<AparUnit> = {
        nomor: unitForm.nomor.trim().toUpperCase(),
        lantai: unitForm.lantai,
        posisi: unitForm.posisi.trim().toUpperCase(),
        jenis: unitForm.jenis,
        kapasitasKg: kap,
        refillDate: unitForm.refillDate.trim() || '27/02/2026',
        expDate: unitForm.expDate.trim() || '27-Feb-28',
        pic: unitForm.pic.trim() || 'Dedi Handoko',
        keterangan: unitForm.keterangan.trim(),
      };
      if (unitModalMode === 'create') {
        await onCreateApar(payload);
      } else if (editingUnit) {
        await onUpdateApar(editingUnit.id, payload);
      }
      setUnitModalMode('closed');
      setEditingUnit(null);
    } catch (err) {
      setUnitFormError(err instanceof Error ? err.message : 'Gagal menyimpan data APAR.');
    } finally {
      setSavingUnit(false);
    }
  };

  const [confirmDeleteApar, setConfirmDeleteApar] = useState(false);

  const handleDeleteCurrentUnit = async () => {
    if (!editingUnit) return;
    setSavingUnit(true);
    setUnitFormError(null);
    try {
      await onDeleteApar(editingUnit.id);
      setConfirmDeleteApar(false);
      setUnitModalMode('closed');
      setEditingUnit(null);
    } catch (err) {
      setUnitFormError(err instanceof Error ? err.message : 'Gagal menghapus unit APAR.');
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
      setAparWizardStep(2);
      setInspectionError('Foto bukti pemeriksaan APAR wajib diunggah agar inspeksi tervalidasi.');
      return;
    }
    if (fullName.length < 3) {
      setAparWizardStep(3);
      setInspectionError('Nama lengkap petugas pemeriksa wajib diisi (minimal 3 karakter, bukan inisial).');
      return;
    }
    if (!monthForm.signatureDataUrl) {
      setAparWizardStep(3);
      setInspectionError('Coretan paraf / tanda tangan digital petugas wajib diisi sebelum menyimpan.');
      return;
    }

    setSavingInspection(true);
    try {
      await onSaveAparInspection(activeCardUnit.id, selectedMonth, {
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
      setAparWizardStep(1);
      setInspectionToast(
        `Inspeksi ${selectedMonth} ${selectedYear} oleh ${fullName} untuk ${activeCardUnit.nomor} tersimpan lengkap dengan bukti foto & TTD digital.${correctionRecorded ? ' Tercatat sebagai koreksi Admin HSE.' : ''}`
      );
      window.setTimeout(() => setInspectionToast(null), 5000);
    } catch (err) {
      setInspectionError(err instanceof Error ? err.message : 'Gagal menyimpan inspeksi.');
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
      pinPengaman: 'B',
      valve: 'B',
      handle: 'B',
      pressure: 'B',
      tabung: 'B',
      hose: 'B',
      nozzle: 'B',
      roda: activeCardUnit.kapasitasKg <= 6 ? 'T/A' : 'B',
      paraf: fullName,
      inspectorName: fullName,
    });
  };

  const handleExportCurrent = () => {
    if (isHydrantVisible) {
      hydrantRef.current?.exportCurrent();
      return;
    }

    if (isSumatoVisible) {
      sumatoRef.current?.exportCurrent();
      return;
    }

    if (pillar === 'kotak_emergency') {
      emergencyHubRef.current?.exportCurrent();
      return;
    }

    if (isKotakK3InventoryVisible) {
      kotakK3Ref.current?.exportCurrent();
      return;
    }

    if (isHydrantTestVisible) {
      hydrantTestRef.current?.openExportReport();
      return;
    }

    if (pillar === 'simulasi') {
      fireDrillRef.current?.openExportReport();
      return;
    }

    if (pillar === 'pelatihan') {
      fireTrainingRef.current?.openExportReport();
      return;
    }

    if (pillar === 'fsra') {
      fsraRef.current?.openExportReport();
      return;
    }

    if (pillar === 'aktif' && aktifTab === 'mcfa') {
      pengujianMcfaRef.current?.openExportReport();
      return;
    }

    if (pillar === 'uji_pemeliharaan' && ujiTab === 'mcfa') {
      mcfaRef.current?.openExportReport();
      return;
    }

    if (pillar === 'uji_pemeliharaan' && ujiTab === 'siamese_test') {
      siameseRef.current?.openExportReport();
      return;
    }

    if (
      (pillar === 'pasif' && pasifTab === 'tangga_darurat') ||
      (pillar === 'uji_pemeliharaan' && ujiTab === 'tangga_darurat')
    ) {
      tanggaDaruratRef.current?.openExportReport();
      return;
    }

    if (pillar === 'mkkg') {
      mkkgRef.current?.openExportReport();
      return;
    }

    if (isChecklistPanelVisible) {
      checklistRef.current?.openExportReport();
      return;
    }

    if (aparTab === 'cadangan') {
      onOpenPrintReport(buildAparSpareInventoryReport(aparSpareUnits, user.name));
      return;
    }

    if (aparTab === 'card' && activeCardUnit) {
      onOpenPrintReport(buildAparInspectionCardReport(activeCardUnit, user.name));
      return;
    }

    if (aparTab === 'rekap') {
      onOpenPrintReport(buildAparRekapReport(sortedUnits, user.name));
      return;
    }

    onOpenPrintReport(
      buildAparInventoryReport(filteredUnits, {
        floorLabel: selectedFloor === 'ALL' ? 'Semua Lantai' : selectedFloor,
        preparedBy: user.name,
      })
    );
  };

  const handleSelectPillar = (next: FirePillar) => {
    setPillar(next);
    if (next === 'aktif' && aktifTab === 'apar') {
      setAparTab('inventory');
    } else if (next === 'uji_pemeliharaan' && ujiTab === 'apar_check') {
      setAparTab('card');
    }
  };

  const handleSelectAktifTab = (next: AktifSubTab) => {
    setAktifTab(next);
    if (next === 'apar') {
      setAparTab('inventory');
    }
  };

  const handleSelectUjiTab = (next: UjiSubTab) => {
    setUjiTab(next);
    if (next === 'apar_check') {
      setAparTab('card');
    }
  };

  const primaryActionLabel = useMemo(() => {
    if (pillar === 'fsra') return 'Input Checklist FSRA';
    if (pillar === 'pelatihan') return 'Input Pelatihan';
    if (pillar === 'simulasi') return 'Isi Laporan Simulasi Kebakaran';
    if (pillar === 'mkkg') return 'Isi Audit MKKG 1–11';
    if (isAparVisible) return 'Tambah APAR';
    if (isHydrantVisible) return 'Tambah Hydrant';
    if (isSumatoVisible) return 'Tambah Sumato';
    if (pillar === 'kotak_emergency') {
      return emergencySubTab === 'boxes' ? 'Tambah Kotak Emergency' : 'Tambah Stok Cadangan';
    }
    if (isKotakK3InventoryVisible) return 'Tambah Kotak Emergency';
    if (pillar === 'aktif' && aktifTab === 'mcfa') return 'Input Pengujian MCFA';
    if (pillar === 'pasif') {
      return 'Input Pemantauan Tangga Darurat';
    }
    if (pillar === 'uji_pemeliharaan') {
      if (ujiTab === 'mcfa') return 'Input Berita Acara MCFA';
      if (ujiTab === 'emergency_call_lift') return 'Isi Ceklis Emergency Call Lift';
      if (ujiTab === 'hydrant_test') return 'Input Pengujian Hydrant';
      if (ujiTab === 'siamese_test') return 'Input Dokumen DAMKAR';
      return 'Input Pemantauan Tangga Darurat';
    }
    return 'Input Data';
  }, [
    pillar,
    aktifTab,
    pasifTab,
    ujiTab,
    emergencySubTab,
    isAparVisible,
    isHydrantVisible,
    isSumatoVisible,
    isKotakK3InventoryVisible,
  ]);

  const handlePrimaryAction = () => {
    if (pillar === 'kotak_emergency') {
      emergencyHubRef.current?.openCreateModal();
      return;
    }
    if (isAparVisible) {
      openCreateAparModal();
      return;
    }
    if (isHydrantVisible) {
      hydrantRef.current?.openCreateModal();
      return;
    }
    if (isSumatoVisible) {
      sumatoRef.current?.openCreateModal();
      return;
    }
    if (isKotakK3InventoryVisible) {
      kotakK3Ref.current?.openCreateModal();
      return;
    }
    if (isHydrantTestVisible) {
      hydrantTestRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'simulasi') {
      fireDrillRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'fsra') {
      fsraRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'pelatihan') {
      fireTrainingRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'aktif' && aktifTab === 'mcfa') {
      pengujianMcfaRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'uji_pemeliharaan' && ujiTab === 'mcfa') {
      mcfaRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'uji_pemeliharaan' && ujiTab === 'emergency_call_lift') {
      emergencyCallLiftRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'uji_pemeliharaan' && ujiTab === 'siamese_test') {
      siameseRef.current?.openCreateModal();
      return;
    }
    if (pillar === 'mkkg') {
      mkkgRef.current?.openCreateModal();
      return;
    }
    if (
      (pillar === 'pasif' && pasifTab === 'tangga_darurat') ||
      (pillar === 'uji_pemeliharaan' && ujiTab === 'tangga_darurat')
    ) {
      tanggaDaruratRef.current?.openCreateModal();
      return;
    }
    checklistRef.current?.openCreateModal();
  };

  const spareTotalCount = useMemo(
    () => aparSpareUnits.reduce((sum, e) => sum + e.jumlah, 0),
    [aparSpareUnits]
  );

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
      const fallbackFloor: AparFloorGroup = selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor;
      const allUnits: Partial<AparUnit>[] = [];
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        allUnits.push(...parseExcelToAparUnits(rows, fallbackFloor));
      }
      if (allUnits.length === 0) {
        throw new Error(
          'Tidak ditemukan kolom inventaris APAR yang sesuai (POSISI, JENIS, KAP, EXP, NOMOR) pada file Excel.'
        );
      }
      const importedCount = await onImportApar(allUnits);
      setImportFeedback({
        type: 'ok',
        text: `Berhasil meng-import ${importedCount} unit APAR baru dari ${file.name}.`,
      });
    } catch (err) {
      setImportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal meng-import file Excel APAR.',
      });
    } finally {
      setImporting(false);
    }
  };

  const activeUnitIndex = activeCardUnit ? sortedUnits.findIndex((u) => u.id === activeCardUnit.id) : -1;

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {(scanPriorityMode === 'apar' || scanPriorityMode === 'hydrant') && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            <ClipboardCheck className="w-4 h-4 text-[#00A651] shrink-0" />
            <span>
              Tampilan Scan Barcode · Form Ceklis {scanPriorityMode === 'apar' ? 'APAR' : 'Hydrant'} &amp; Data Inventaris
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onOpenBarcodeScanner && (
              <button
                type="button"
                onClick={onOpenBarcodeScanner}
                className="min-h-[34px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Barcode className="w-3.5 h-3.5" />
                <span>Scan Unit Lain</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setScanPriorityMode(null)}
              className="min-h-[34px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Tampilkan Menu Lengkap Proteksi Kebakaran
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      {scanPriorityMode === null && (
      <>
            <ModuleHeaderCard
        icon={Flame}
        tone="red"
        groupLabel="HSE · MHKN"
        title="Proteksi Kebakaran"
        stripLayout="block"
        actions={
          <>
            {(isAparVisible || isHydrantVisible) && (
              <button
                type="button"
                disabled={isHydrantVisible ? hydrantUnits.length === 0 : aparUnits.length === 0}
                onClick={() => setBatchBarcodeCategory(isHydrantVisible ? 'hydrant' : 'apar')}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <QrCode className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                <span>
                  {isHydrantVisible
                    ? `Export Semua Barcode (${hydrantUnits.length})`
                    : `Export Semua Barcode (${aparUnits.length})`}
                </span>
              </button>
            )}

            {(isAparVisible || isHydrantVisible) && onOpenBarcodeScanner && (
              <button
                type="button"
                onClick={onOpenBarcodeScanner}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Barcode className="w-4 h-4" />
                <span>{isHydrantVisible ? 'Scan Barcode Hydrant' : 'Scan Barcode APAR'}</span>
              </button>
            )}

            {isAparVisible && (
              <>
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleExcelImport}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => excelInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5 text-[#00A651]" />
                  <span>{importing ? 'Meng-import...' : 'Import Excel (.XLSX)'}</span>
                </button>
              </>
            )}

            {isHydrantVisible && (
              <button
                type="button"
                onClick={() => hydrantRef.current?.triggerExcelImport()}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#00A651]" />
                <span>Import Excel (.XLSX)</span>
              </button>
            )}

            {isSumatoVisible && (
              <button
                type="button"
                onClick={() => sumatoRef.current?.triggerExcelImport()}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#00A651]" />
                <span>Import Excel (.XLSX)</span>
              </button>
            )}

            <YearSelect id="proteksi-kebakaran-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} label="Tahun Data:" />
            <MonthSelect id="proteksi-kebakaran-month-filter" value={monthFilter} onChange={setMonthFilter} />
            <span className="text-xs font-semibold opacity-80 whitespace-nowrap">
              Menampilkan {visibleRecords.length} dari {records.length} data
            </span>
            <ExportAllButton onExport={handleExportAllData} />
            <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
            <button
              type="button"
              onClick={handleExportCurrent}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Pratinjau &amp; Export</span>
            </button>

            <button
              type="button"
              onClick={handlePrimaryAction}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{primaryActionLabel}</span>
            </button>

          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'fsra' as const,
              num: '1',
              label: 'Pengkajian Risiko Kebakaran (FSRA)',
              count: pillarCounts.fsra,
              Icon: ClipboardCheck,
            },
            {
              id: 'pelatihan' as const,
              num: '2',
              label: 'Pelatihan Penanggulangan Kebakaran',
              count: pillarCounts.pelatihan,
              Icon: GraduationCap,
            },
            {
              id: 'simulasi' as const,
              num: '3',
              label: 'Simulasi Kebakaran & Evakuasi',
              count: pillarCounts.simulasi,
              Icon: FileText,
            },
            {
              id: 'aktif' as const,
              num: '4',
              label: 'Proteksi Kebakaran Aktif',
              count: pillarCounts.aktifTotal,
              Icon: Flame,
            },
            {
              id: 'pasif' as const,
              num: '5',
              label: 'Proteksi Kebakaran Pasif',
              count: pillarCounts.pasifTotal,
              Icon: Route,
            },
            {
              id: 'uji_pemeliharaan' as const,
              num: '6',
              label: 'Pemeriksaan Uji Coba & Pemeliharaan',
              count: pillarCounts.ujiTotal,
              Icon: Wrench,
            },
            {
              id: 'mkkg' as const,
              num: '7',
              label: 'MKKG',
              count: pillarCounts.mkkg,
              Icon: Award,
            },
            {
              id: 'kotak_emergency' as const,
              num: '8',
              label: 'Kotak Emergency',
              count: kotakK3Units.length,
              Icon: BriefcaseMedical,
            },
          ].map(({ id, num, label, count, Icon }) => {
            const active = pillar === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPillar(id)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white border-red-600 shadow-xs'
                    : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-300'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-red-50 dark:bg-slate-800 text-red-600 dark:text-red-300'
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
        </div>

        {/* Level 2 Sub-Navigation for Pillar 4: Proteksi Kebakaran Aktif */}
        {pillar === 'aktif' && (
          <div className="rounded-xl bg-[#F4F9FD] dark:bg-[#0C1A2E] border border-[#DCE7F3] dark:border-slate-800 p-2 flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[#0054A6] dark:text-sky-300 px-2">
              Sub-Bagian Proteksi Aktif:
            </span>
            {[
              { id: 'apar' as const, label: 'APAR (Inventaris & Checklist)', count: aparStats.total, Icon: Flame },
              { id: 'hydrant' as const, label: 'Hydrant (Inventaris & Checklist)', count: hydrantUnits.length, Icon: Droplets },
              { id: 'sumato' as const, label: 'APAR Sumato / SM-05 (Inventaris)', count: sumatoUnits.length, Icon: ShieldCheck },
              { id: 'mcfa' as const, label: 'Pengujian MCFA', count: pillarCounts.mcfa, Icon: Radio },
            ].map(({ id, label, count, Icon }) => {
              const active = aktifTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectAktifTab(id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-700 hover:border-red-500/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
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
          </div>
        )}

        {/* Level 2 Sub-Navigation for Pillar 5: Proteksi Kebakaran Pasif */}
        {pillar === 'pasif' && (
          <div className="rounded-xl bg-[#F4F9FD] dark:bg-[#0C1A2E] border border-[#DCE7F3] dark:border-slate-800 p-2 flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[#0054A6] dark:text-sky-300 px-2">
              Sub-Bagian Proteksi Pasif:
            </span>
            {[
              { id: 'tangga_darurat' as const, label: 'Tangga Darurat', count: pillarCounts.tanggaDarurat, Icon: Building2 },
            ].map(({ id, label, count, Icon }) => {
              const active = pasifTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPasifTab(id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-700 hover:border-red-500/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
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
          </div>
        )}

        {/* Level 2 Sub-Navigation for Pillar 6: Pemeriksaan Uji Coba & Pemeliharaan */}
        {pillar === 'uji_pemeliharaan' && (
          <div className="rounded-xl bg-[#F4F9FD] dark:bg-[#0C1A2E] border border-[#DCE7F3] dark:border-slate-800 p-2 flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[#0054A6] dark:text-sky-300 px-2">
              Sub-Bagian Uji Coba &amp; Pemeliharaan:
            </span>
            {[
              { id: 'apar_check' as const, label: 'Checklist APAR', count: aparStats.total, Icon: Flame },
              { id: 'hydrant_check' as const, label: 'Checklist Hydrant', count: hydrantUnits.length, Icon: Droplets },
              { id: 'hydrant_test' as const, label: 'Pengujian Hydrant', count: hydrantTestCount, Icon: Gauge },
              { id: 'siamese_test' as const, label: 'Pengujian Siamese', count: pillarCounts.siamese, Icon: Droplets },
              {
                id: 'mcfa' as const,
                label: 'Berita Acara MCFA',
                count: pillarCounts.mcfaBeritaAcara,
                Icon: Radio,
              },
              {
                id: 'emergency_call_lift' as const,
                label: 'Emergency Call Lift',
                count: pillarCounts.emergencyCallLift,
                Icon: Radio,
              },
              {
                id: 'kotak_k3' as const,
                label: 'Checklist Kotak Emergency',
                count: kotakK3Units.length,
                Icon: BriefcaseMedical,
              },
              { id: 'tangga_darurat' as const, label: 'Check Tangga Darurat', count: pillarCounts.tanggaDarurat, Icon: Building2 },
            ].map(({ id, label, count, Icon }) => {
              const active = ujiTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectUjiTab(id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-700 hover:border-red-500/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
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
          </div>
        )}

      </ModuleHeaderCard>
      </>
      )}

      {/* Import Feedback Banner */}
      {importFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
            importFeedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {importFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
            )}
            <span>{importFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            aria-label="Tutup pesan"
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isAparVisible ? (
        <div className="flex flex-col gap-5">
          {/* 4-Column APAR Executive KPI Strip */}
          {scanPriorityMode !== 'apar' && (
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Unit APAR</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {aparStats.total}
                </p>
                <span className="text-xs font-medium text-[#0054A6] dark:text-sky-400">
                  +{spareTotalCount} Cadangan
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                13 Area / Lantai · PIC: Dedi Handoko (Unit Head HSE)
              </p>
            </div>

            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Komposisi Media APAR</p>
              <div className="mt-1.5 flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-xl sm:text-2xl font-bold text-[#0054A6] dark:text-sky-400">
                  {aparStats.powder}
                  <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Powder</span>
                </span>
                <span className="text-xl sm:text-2xl font-bold text-[#00A651] dark:text-emerald-400">
                  {aparStats.co2}
                  <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">CO2</span>
                </span>
              </div>
              <p className="text-[11px] text-[#0054A6] dark:text-sky-300 mt-1 font-medium">
                +{aparStats.waterSpray} Water Spray 6 kg (MRI Lantai 2)
              </p>
            </div>

            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Inspeksi Bulan {currentMonthKey} 2026
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                  {aparStats.inspectedThisMonth}
                  <span className="text-sm font-normal text-slate-400">/{aparStats.total}</span>
                </p>
                <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {aparStats.total > 0 ? Math.round((aparStats.inspectedThisMonth / aparStats.total) * 100) : 0}%
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {aparStats.damaged > 0
                  ? `${aparStats.damaged} unit ditemukan Rusak (R)`
                  : 'Belum ada temuan rusak (R)'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setExpiryHorizon('3m');
                expiryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }}
              className="text-left bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 hover:border-[#0054A6] dark:hover:border-sky-500 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Kedaluwarsa ≤ 3 Bulan
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p
                  className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                    expirySummary.within3MonthsCount > 0
                      ? 'text-[#0054A6] dark:text-sky-300'
                      : 'text-[#00A651] dark:text-emerald-400'
                  }`}
                >
                  {expirySummary.within3MonthsCount}
                </p>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    expirySummary.within3MonthsCount > 0
                      ? 'text-[#0054A6] dark:text-sky-300'
                      : 'text-[#00A651] dark:text-emerald-400'
                  }`}
                >
                  {expirySummary.within3MonthsCount > 0 ? 'Perlu Refill Awal' : 'Aman 90 Hari'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                {expirySummary.within3MonthsCount > 0
                  ? `${expirySummary.expiredCount + expirySummary.critical30Count} kritis ≤30 hr · ${expirySummary.warning90Count} dalam 31–90 hr`
                  : expirySummary.nearestUpcomingWave
                    ? `Terdekat: ${expirySummary.nearestUpcomingWave.count} unit · ${expirySummary.nearestUpcomingWave.formattedDate}`
                    : 'Semua unit masa berlaku panjang'}
              </p>
            </button>
          </div>
          )}

          {/* VISUAL EARLY-WARNING RADAR: APAR KEDALUWARSA DALAM 3 BULAN KE DEPAN */}
          {scanPriorityMode !== 'apar' && (
          <div
            ref={expiryPanelRef}
            className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white text-balance">
                    Pemantauan Kedaluwarsa APAR — 3 Bulan Ke Depan
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Peringatan dini pengisian ulang hingga{' '}
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {formatIndoDateShort(expirySummary.cutoff3Months)}
                  </span>{' '}
                  (90 hari ke depan) · Klik unit untuk cek kartu atau catat refill
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg"
                  role="tablist"
                  aria-label="Rentang pantau kedaluwarsa APAR"
                >
                  {(
                    [
                      { id: '3m', label: '≤ 3 Bulan', count: expirySummary.within3MonthsCount },
                      { id: '6m', label: '≤ 6 Bulan', count: expirySummary.within6MonthsCount },
                      { id: '12m', label: '≤ 12 Bulan', count: expirySummary.within12MonthsItems.length },
                      { id: 'all', label: 'Semua Jadwal', count: expirySummary.total },
                    ] as const
                  ).map((tab) => {
                    const active = expiryHorizon === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setExpiryHorizon(tab.id)}
                        className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">{tab.count}</span>
                      </button>
                    );
                  })}
                </div>

                {horizonEvaluations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const labelMap: Record<ExpiryHorizonView, string> = {
                        '3m': 'Kedaluwarsa ≤ 3 Bulan (90 Hari)',
                        '6m': 'Kedaluwarsa ≤ 6 Bulan',
                        '12m': 'Kedaluwarsa ≤ 12 Bulan',
                        all: 'Seluruh Jadwal Masa Berlaku',
                      };
                      onOpenPrintReport(
                        buildAparExpiryReport(horizonEvaluations, {
                          horizonLabel: labelMap[expiryHorizon],
                          preparedBy: user.name,
                        })
                      );
                    }}
                    className="min-h-[36px] px-3 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Export Daftar Refill</span>
                  </button>
                )}
              </div>
            </div>

            {/* Automated Admin APAR Expiry Notification Schedule Strip */}
            <div className="rounded-lg border border-sky-200/80 dark:border-sky-900/70 bg-sky-50/70 dark:bg-sky-950/30 px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700 dark:text-slate-200">
                <span className="font-semibold text-[#0054A6] dark:text-sky-300">
                  Jadwal Notifikasi Otomatis Admin:
                </span>
                <span>2 bulan sebelum (H-60)</span>
                <span aria-hidden="true" className="text-slate-400">
                  →
                </span>
                <span>1 bulan &amp; mingguan di bulan kadaluarsa (H-30..8)</span>
                <span aria-hidden="true" className="text-slate-400">
                  →
                </span>
                <span>harian di minggu kadaluarsa (H-7..0)</span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap shrink-0 tabular-nums">
                {activeNotifSummary.total > 0
                  ? `${activeNotifSummary.total} unit aktif ternotifikasi`
                  : '0 notifikasi aktif · Semua APAR aman > 2 bulan'}
              </span>
            </div>

            {/* Proportional Fleet Expiry Horizon Visual Meter (Zero Red: Deep Purple -> Violet -> Mayapada Blue -> Mayapada Green) */}
            <div className="space-y-2.5">
              <div
                className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex"
                role="img"
                aria-label={`Distribusi masa berlaku ${expirySummary.total} unit APAR`}
              >
                {(() => {
                  const total = Math.max(expirySummary.total, 1);
                  const segs = [
                    {
                      key: 'critical',
                      count: expirySummary.expiredCount + expirySummary.critical30Count,
                      color: 'bg-[#003B73]',
                      title: 'Lewat / ≤ 30 Hari',
                    },
                    {
                      key: 'warn90',
                      count: expirySummary.warning90Count,
                      color: 'bg-[#38BDF8]',
                      title: '31–90 Hari (1–3 Bulan)',
                    },
                    {
                      key: 'up12m',
                      count: expirySummary.upcoming12mCount,
                      color: 'bg-[#0054A6]',
                      title: '3–12 Bulan',
                    },
                    {
                      key: 'safe',
                      count: expirySummary.safeCount,
                      color: 'bg-[#00A651]',
                      title: '> 12 Bulan (Aman)',
                    },
                  ];
                  return segs
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <div
                        key={s.key}
                        title={`${s.title}: ${s.count} unit (${Math.round((s.count / total) * 100)}%)`}
                        className={`${s.color} h-full transition-all`}
                        style={{ width: `${Math.max((s.count / total) * 100, 1.5)}%` }}
                      />
                    ));
                })()}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-0.5">
                {[
                  {
                    label: 'Lewat / ≤ 30 Hari',
                    sub: 'Refill segera',
                    count: expirySummary.expiredCount + expirySummary.critical30Count,
                    swatch: 'bg-[#003B73]',
                    text: 'text-[#0054A6] dark:text-sky-300',
                    onClick: () => setExpiryHorizon('3m'),
                  },
                  {
                    label: '31–90 Hari (1–3 Bln)',
                    sub: 'Jadwalkan pengisian ulang',
                    count: expirySummary.warning90Count,
                    swatch: 'bg-[#38BDF8]',
                    text: 'text-[#0054A6] dark:text-sky-300',
                    onClick: () => setExpiryHorizon('3m'),
                  },
                  {
                    label: '3–12 Bulan',
                    sub: 'Gelombang berikutnya',
                    count: expirySummary.upcoming12mCount,
                    swatch: 'bg-[#0054A6]',
                    text: 'text-[#0054A6] dark:text-sky-400',
                    onClick: () => setExpiryHorizon('12m'),
                  },
                  {
                    label: '> 12 Bulan (Aman)',
                    sub: 'Masa berlaku panjang',
                    count: expirySummary.safeCount,
                    swatch: 'bg-[#00A651]',
                    text: 'text-[#00A651] dark:text-emerald-400',
                    onClick: () => setExpiryHorizon('all'),
                  },
                ].map((item) => {
                  const pct = expirySummary.total > 0 ? Math.round((item.count / expirySummary.total) * 100) : 0;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="text-left py-1.5 px-2.5 -mx-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 truncate">
                          <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${item.swatch}`} aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className={`font-mono font-bold tabular-nums shrink-0 ${item.text}`}>
                          {item.count}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 pl-4.5 font-mono tabular-nums">
                        {pct}% · <span className="font-sans">{item.sub}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actionable Unit Timeline List or Clean All-Clear + Next Refill Wave Preview */}
            {horizonEvaluations.length === 0 ? (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00A651] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Tidak ada unit APAR yang kedaluwarsa dalam{' '}
                      {expiryHorizon === '3m' ? '3 bulan' : expiryHorizon === '6m' ? '6 bulan' : '12 bulan'} ke depan.
                    </p>
                    {expirySummary.nearestUpcomingWave && (
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                        Gelombang refill terdekat:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {expirySummary.nearestUpcomingWave.count} unit
                        </span>{' '}
                        ({expirySummary.nearestUpcomingWave.floors.join(', ')}) kedaluwarsa{' '}
                        <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
                          {expirySummary.nearestUpcomingWave.formattedDate}
                        </span>{' '}
                        · {formatDaysCountdown(expirySummary.nearestUpcomingWave.daysRemaining)}.
                      </p>
                    )}
                  </div>
                </div>

                {expirySummary.nearestUpcomingWave && (
                  <button
                    type="button"
                    onClick={() => setExpiryHorizon('12m')}
                    className="min-h-[36px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] bg-white dark:bg-slate-900 text-[#0054A6] dark:text-sky-300 text-xs font-semibold whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer"
                  >
                    Lihat Gelombang Refill Terdekat →
                  </button>
                )}
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {horizonEvaluations.slice(0, 8).map((ev) => {
                    const days = ev.daysRemaining ?? 999;
                    // For <= 90 days, bar fills proportionally to urgency (closer to 0 = fuller urgency bar)
                    const urgencyPct =
                      days <= 0
                        ? 100
                        : days <= 90
                          ? Math.min(100, Math.max(12, Math.round(((90 - days) / 90) * 100)))
                          : days <= 365
                            ? Math.min(100, Math.max(10, Math.round(((365 - days) / 365) * 100)))
                            : 12;

                    const barColor =
                      ev.tier === 'EXPIRED' || ev.tier === 'CRITICAL_30'
                        ? 'bg-[#003B73]'
                        : ev.tier === 'WARNING_90'
                          ? 'bg-[#38BDF8]'
                          : ev.tier === 'UPCOMING_12M'
                            ? 'bg-[#0054A6]'
                            : 'bg-[#00A651]';

                    const labelColor =
                      ev.tier === 'EXPIRED' || ev.tier === 'CRITICAL_30'
                        ? 'text-[#0054A6] dark:text-sky-300'
                        : ev.tier === 'WARNING_90'
                          ? 'text-[#0054A6] dark:text-sky-300'
                          : ev.tier === 'UPCOMING_12M'
                            ? 'text-[#0054A6] dark:text-sky-300'
                            : 'text-[#00A651] dark:text-emerald-400';

                    return (
                      <div
                        key={ev.unit.id}
                        className="py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-mono font-bold text-[#0054A6] dark:text-sky-300">
                              {ev.unit.nomor}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {ev.unit.posisi}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                              ·
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">{ev.unit.lantai}</span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {ev.unit.jenis} {String(ev.unit.kapasitasKg).replace('.', ',')} kg
                            </span>
                          </div>
                          <p className={`text-[11px] font-medium mt-0.5 ${labelColor}`}>
                            {ev.actionLabel}
                          </p>
                        </div>

                        {/* Visual Countdown Meter */}
                        <div className="w-full md:w-56 shrink-0 space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-slate-500 dark:text-slate-400">
                              Exp {ev.formattedExp}
                            </span>
                            <span className={`font-bold ${labelColor}`}>{ev.countdownLabel}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${urgencyPct}%` }}
                            />
                          </div>
                        </div>

                        {/* 1-Click HSE Actions */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openInspectionCard(ev.unit)}
                            className="h-8 px-2.5 rounded-md bg-[#00A651]/10 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Cek Kartu</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditAparModal(ev.unit)}
                            className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] hover:bg-sky-50/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3 text-[#0054A6] dark:text-sky-400" />
                            <span>Catat Refill</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {horizonEvaluations.length > 8 && (
                  <div className="pt-2.5 mt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Menampilkan 8 tercepat dari {horizonEvaluations.length} unit
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setExpiryFilter(
                          expiryHorizon === '3m'
                            ? 'WITHIN_3M'
                            : expiryHorizon === '6m'
                              ? 'WITHIN_6M'
                              : expiryHorizon === '12m'
                                ? 'WITHIN_12M'
                                : 'ALL'
                        );
                        setSelectedFloor('ALL');
                        setAparTab('inventory');
                      }}
                      className="font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Tampilkan semua di Tabel Inventaris →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {/* APAR Sub-Tab Switcher & Floor Filter Bar */}
          <div
            className={`bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 ${
              scanPriorityMode === 'apar' ? 'order-2' : ''
            }`}
          >
            {scanPriorityMode === 'apar' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Data Inventaris APAR ({aparStats.total} Unit)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Klik &ldquo;Kartu 2026&rdquo; pada unit lain untuk berpindah ceklis
                </span>
              </div>
            ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start flex-wrap">
                <button
                  type="button"
                  onClick={() => setAparTab('inventory')}
                  className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    aparTab === 'inventory'
                      ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Data Inventaris APAR ({aparStats.total})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAparTab('cadangan')}
                  className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    aparTab === 'cadangan'
                      ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>APAR Cadangan ({spareTotalCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAparTab('card')}
                  className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    aparTab === 'card'
                      ? 'bg-white dark:bg-[#16243A] text-[#00A651] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Kartu Pemeriksaan 2026</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAparTab('rekap')}
                  className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    aparTab === 'rekap'
                      ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Rekapitulasi &amp; Analitik</span>
                </button>
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <CalendarClock className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                <span>Refill massal: 27/02/2026 · Exp utama: 27/02/2028</span>
              </div>
            </div>
            )}

            {aparTab === 'cadangan' && scanPriorityMode !== 'apar' && (
              <AparSpareSection
                user={user}
                entries={aparSpareUnits}
                onCreateEntry={onCreateAparSpare}
                onUpdateEntry={onUpdateAparSpare}
                onDeleteEntry={onDeleteAparSpare}
                onOpenPrintReport={onOpenPrintReport}
              />
            )}

            {(aparTab === 'inventory' || scanPriorityMode === 'apar') && (
              <>
                {/* 13 Floor Filter Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedFloor('ALL')}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selectedFloor === 'ALL'
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                    }`}
                  >
                    Semua Lantai ({aparStats.total})
                  </button>
                  {APAR_FLOORS_ORDER.map((floor) => {
                    const active = selectedFloor === floor;
                    return (
                      <button
                        key={floor}
                        type="button"
                        onClick={() => setSelectedFloor(floor)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                        }`}
                      >
                        <span>{SHORT_FLOOR_LABELS[floor]}</span>
                        <span
                          className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                            active ? 'text-sky-100' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {floorCounts[floor] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search + Media + Condition + Expiry Filters */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <div className="md:col-span-4 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nomor APAR (AB-01, A.L2-52), posisi, atau lantai..."
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0054A6]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <select
                      aria-label="Filter jenis media APAR"
                      value={selectedMedia}
                      onChange={(e) => setSelectedMedia(e.target.value as 'ALL' | AparMediaType)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                    >
                      <option value="ALL">Semua Jenis</option>
                      {APAR_MEDIA_TYPES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <select
                      aria-label="Filter status kondisi APAR"
                      value={conditionFilter}
                      onChange={(e) => setConditionFilter(e.target.value as ConditionFilter)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                    >
                      <option value="ALL">Semua Status Inspeksi</option>
                      <option value="GOOD">Baik (B) — Terinspeksi</option>
                      <option value="DAMAGED">Ada Temuan Rusak (R)</option>
                      <option value="UNINSPECTED">Belum Diinspeksi 2026</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <select
                      aria-label="Filter masa berlaku kedaluwarsa APAR"
                      value={expiryFilter}
                      onChange={(e) => setExpiryFilter(e.target.value as ExpiryFilter)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                    >
                      <option value="ALL">Semua Masa Berlaku (EXP)</option>
                      <option value="WITHIN_3M">Kedaluwarsa ≤ 3 Bulan ({expirySummary.within3MonthsCount})</option>
                      <option value="WITHIN_6M">Kedaluwarsa ≤ 6 Bulan ({expirySummary.within6MonthsCount})</option>
                      <option value="WITHIN_12M">Kedaluwarsa ≤ 12 Bulan ({expirySummary.within12MonthsItems.length})</option>
                      <option value="SAFE">Aman &gt; 12 Bulan ({expirySummary.safeCount})</option>
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* SUB-TAB 1: DATA INVENTARIS APAR TABLE */}
          {(aparTab === 'inventory' || scanPriorityMode === 'apar') && (
            <div
              className={`bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden ${
                scanPriorityMode === 'apar' ? 'order-3' : ''
              }`}
            >
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                  Data Inventaris APAR — {selectedFloor === 'ALL' ? 'Seluruh Lantai & Area' : selectedFloor}
                </h3>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Menampilkan {aparVisibleUnits.length} dari {filteredUnits.length} unit · Mayapada Hospital Kuningan (MHKN)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[940px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-3 w-12 text-center">No</th>
                      <th className="py-3 px-3 w-28">Nomor</th>
                      <th className="py-3 px-3 w-40">Lantai / Area</th>
                      <th className="py-3 px-3">Posisi</th>
                      <th className="py-3 px-3 w-32">Jenis</th>
                      <th className="py-3 px-3 w-24 text-center">Kap (kg)</th>
                      <th className="py-3 px-3 w-28 text-center">Exp</th>
                      <th className="py-3 px-3 w-36">Status 2026</th>
                      <th className="py-3 px-3 w-40">Keterangan</th>
                      <th className="py-3 px-3 w-36 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {aparVisibleUnits.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 px-4 text-center text-slate-500 dark:text-slate-400">
                          Tidak ada unit APAR yang cocok dengan pencarian atau filter saat ini.
                        </td>
                      </tr>
                    ) : (
                      aparVisibleUnits.map((unit) => {
                        const latest = getLatestInspection(unit);
                        const cond = getUnitCondition(unit);
                        const expEval = expiryByUnitId.get(unit.id);
                        const isWithin3M = expEval?.isWithin3Months ?? false;
                        const isUpcoming12M = expEval?.tier === 'UPCOMING_12M';
                        return (
                          <tr
                            key={unit.id}
                            className={`transition-colors ${
                              isWithin3M
                                ? 'bg-[#EFF6FC]/40 dark:bg-sky-950/20 hover:bg-[#EFF6FC]/75 dark:hover:bg-sky-950/35'
                                : 'hover:bg-sky-50/40 dark:hover:bg-slate-800/45'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              {unit.no}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                              {unit.nomor}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {unit.lantai}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                              {unit.posisi}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${getMediaBadgeClass(unit.jenis)}`}
                              >
                                {unit.jenis}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                              {String(unit.kapasitasKg).replace('.', ',')}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div
                                className={`font-mono tabular-nums ${
                                  isWithin3M
                                    ? 'font-bold text-[#0054A6] dark:text-sky-300'
                                    : isUpcoming12M
                                      ? 'font-semibold text-[#0054A6] dark:text-sky-300'
                                      : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {unit.expDate}
                              </div>
                              {isWithin3M && expEval && (
                                <div className="text-[10px] font-semibold text-[#0054A6] dark:text-sky-300 font-mono tabular-nums">
                                  {expEval.countdownLabel}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {cond === 'GOOD' && latest ? (
                                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                                  Baik · {latest.month} ({latest.data.inspectorName || latest.data.paraf})
                                </span>
                              ) : cond === 'DAMAGED' && latest ? (
                                <span className="text-[#0054A6] dark:text-sky-300 font-semibold">
                                  Temuan Rusak · {latest.month}
                                </span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">Belum diinspeksi</span>
                              )}
                              <div className="mt-1">
                                <DataVerificationControl dataKind="apar-unit" dataId={unit.id} user={user} compact />
                              </div>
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
                                    if (scanPriorityMode === 'apar') {
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }
                                  }}
                                  className="h-8 px-2.5 rounded-md bg-[#00A651]/10 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ClipboardCheck className="w-3.5 h-3.5" />
                                  <span>Kartu 2026</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBarcodeLabelUnit(unit)}
                                  title={`Lihat & cetak Barcode ${getAparBarcodeValue(unit)}`}
                                  aria-label={`Lihat Barcode unit ${unit.nomor}`}
                                  className="h-8 px-2 rounded-md border border-[#0054A6]/25 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Barcode className="w-3.5 h-3.5" />
                                  <span className="hidden xl:inline">Barcode</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditAparModal(unit)}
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

          {/* SUB-TAB 2: KARTU PEMERIKSAAN APAR 2026 (INTERACTIVE DIGITAL REPLICA) */}
          {(aparTab === 'card' || scanPriorityMode === 'apar') && activeCardUnit && monthForm && (
            <div className={`space-y-4 ${scanPriorityMode === 'apar' ? 'order-1' : ''}`}>
              {/* Unit Navigator Bar */}
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <button
                    type="button"
                    disabled={activeUnitIndex <= 0}
                    onClick={() => {
                      if (activeUnitIndex > 0) setSelectedUnitId(sortedUnits[activeUnitIndex - 1].id);
                    }}
                    aria-label="APAR sebelumnya"
                    className="h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <select
                    aria-label="Pilih unit APAR"
                    value={activeCardUnit.id}
                    onChange={(e) => setSelectedUnitId(e.target.value)}
                    className="flex-1 min-w-[260px] max-w-lg h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {APAR_FLOORS_ORDER.map((floor) => {
                      const group = sortedUnits.filter((u) => u.lantai === floor);
                      if (group.length === 0) return null;
                      return (
                        <optgroup key={floor} label={`${floor} (${group.length} APAR)`}>
                          {group.map((u) => (
                            <option key={u.id} value={u.id}>
                              #{u.no} · {u.nomor} — {u.posisi} ({u.jenis} {u.kapasitasKg} kg)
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
                    aria-label="APAR berikutnya"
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
                    onClick={() => openEditAparModal(activeCardUnit)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Info Unit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPrintReport(buildAparInspectionCardReport(activeCardUnit, user.name))}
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
                {/* Left 7 Columns: Official Kartu Pemeriksaan APAR 2026 Sheet */}
                <div
                  className={`xl:col-span-7 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs ${
                    scanPriorityMode === 'apar' ? 'order-2 xl:order-2' : 'order-2 xl:order-1'
                  }`}
                >
                  {/* Brand Mayapada Blue Header Bar (Zero Red!) */}
                  <div className="bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#007D57] px-5 py-3 flex items-center justify-between gap-3">
                    <h3 className="font-display font-bold text-base text-white tracking-wide">
                      Kartu Pemeriksaan APAR {activeCardUnit.year}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setBarcodeLabelUnit(activeCardUnit)}
                      className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Barcode className="w-3.5 h-3.5" />
                      <span>{getAparBarcodeValue(activeCardUnit)}</span>
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Official Logo + Unit Metadata */}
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
                          <span className="text-slate-500 dark:text-slate-400">Jenis APAR</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {activeCardUnit.jenis} ({activeCardUnit.kapasitasKg} kg)
                          </span>
                        </div>
                        <div className="col-span-2 flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400">Lokasi</span>
                          <span className="font-semibold text-slate-900 dark:text-white text-right">
                            {activeCardUnit.posisi} - {activeCardUnit.lantai}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400">PIC</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">{activeCardUnit.pic}</span>
                        </div>
                        <div className="col-span-2 flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-0.5">
                          <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Refill / Exp</span>
                          <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 text-right tabular-nums">
                            {activeCardUnit.refillDate} → {activeCardUnit.expDate}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 12-Month Matrix Grid (Click any month header to edit that month) */}
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                      <table className="w-full border-collapse text-xs min-w-[880px]">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                            <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-900 py-2.5 px-3 text-left font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 min-w-[136px] whitespace-nowrap">
                              ITEM CHECK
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
                                  } ${
                                    selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/60' : ''
                                  }`}
                                >
                                  {dt || '—'}
                                </td>
                              );
                            })}
                          </tr>

                          {/* 8 Official Check Items */}
                          {APAR_CHECK_ITEMS.map((item) => (
                            <tr key={item.key}>
                              <td className="sticky left-0 z-10 py-2 px-3 font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                                {item.label}
                              </td>
                              {APAR_MONTHS.map((m) => {
                                const val = activeCardUnit.inspections?.[m]?.[item.key] ?? '';
                                return (
                                  <td
                                    key={m}
                                    onClick={() => setSelectedMonth(m)}
                                    className={`py-2 px-2 text-center font-mono border-r border-slate-200 dark:border-slate-700 last:border-r-0 cursor-pointer ${getCheckCellStyle(val)} ${
                                      selectedMonth === m ? 'ring-1 ring-inset ring-[#0054A6]/50' : ''
                                    }`}
                                  >
                                    {val || '·'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}

                          {/* Paraf / TTD Digital Row */}
                          <tr>
                            <td className="sticky left-0 z-10 py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                              TTD / Paraf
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
                        </tbody>
                      </table>
                    </div>

                    {/* Keterangan Tanda Cek Legend (Brand Green, Purple, Slate — Zero Red!) */}
                    <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-center text-xs font-semibold">
                      <div className="py-1.5 bg-[#00A651] text-white">B = Baik</div>
                      <div className="py-1.5 bg-[#003B73] text-white">R = Rusak</div>
                      <div className="py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        T/A = Tidak Ada
                      </div>
                    </div>

                    {/* Bukti Pemeriksaan & Tanda Tangan Digital Bulan Terpilih */}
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
                            {/* Saved Digital Signature Box */}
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

                            {/* Saved Evidence Photo Box */}
                            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-2.5 flex flex-col justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Foto Bukti Pemeriksaan APAR
                              </span>
                              {savedMonth?.evidencePhotoUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomedPhoto({
                                      url: savedMonth.evidencePhotoUrl!,
                                      caption: `${activeCardUnit.nomor} (${activeCardUnit.posisi}) · ${selectedMonth} ${activeCardUnit.year} — Pemeriksa: ${inspectorDisplay || 'Petugas HSE'}`,
                                    })
                                  }
                                  className="relative group rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 h-24 w-full bg-slate-100 dark:bg-slate-900 cursor-pointer"
                                >
                                  <img
                                    src={savedMonth.evidencePhotoUrl}
                                    alt={`Bukti foto pemeriksaan ${activeCardUnit.nomor} bulan ${selectedMonth}`}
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
                                    (savedMonth?.evidencePhotoUrl ? 'Klik foto untuk perbesar' : 'Wajib unggah saat inspeksi')}
                                </p>
                              </div>
                            </div>
                          </div>

                          {savedMonth?.catatan && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-[#111C2E] rounded-lg px-3 py-2 border border-slate-200/80 dark:border-slate-800">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">Catatan:</span>{' '}
                              {savedMonth.catatan}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Clean APAR Anatomy Diagram */}
                    <AparAnatomySchematic />
                  </div>
                </div>

                {/* Right 5 Columns: Interactive Monthly Inspection Entry Form */}
                <form
                  onSubmit={handleSaveMonthlyInspection}
                  className={`xl:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 self-start ${
                    scanPriorityMode === 'apar' ? 'order-1 xl:order-1' : 'order-1 xl:order-2'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                        Input Inspeksi Bulanan · {activeCardUnit.nomor}
                      </p>
                      <h4 className="font-display font-bold text-base text-slate-900 dark:text-white mt-0.5">
                        Pemeriksaan Bulan {selectedMonth} {selectedYear}
                      </h4>
                    </div>
                    {aparWizardStep === 1 && (
                      <button
                        type="button"
                        onClick={handleSetAllGood}
                        disabled={monthlyLocked}
                        className="min-h-[34px] px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Set Semua Baik (B)
                      </button>
                    )}
                  </div>

                  <ChecklistWizardStepHeader
                    step={aparWizardStep}
                    onSelectStep={(nextStep) => {
                      setInspectionError(null);
                      setAparWizardStep(nextStep);
                    }}
                  />

                  {draftBannerVisible && savedDraft && (
                    <DraftResumeBanner
                      title="Draf Ceklis APAR Belum Selesai"
                      savedAt={savedDraft.savedAt}
                      photosDropped={savedDraft.photosDropped}
                      detail={`APAR ${activeCardUnit.nomor} · Bulan ${selectedMonth} ${selectedYear}.`}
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
                    formId="apar"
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
                    formId="apar"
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

                  {aparWizardStep === 1 && (
                    <div className="space-y-4">
                      {/* Year Dropdown Selector */}
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="apar-inspection-year"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Tahun Pemeriksaan:
                        </label>
                        <select
                          id="apar-inspection-year"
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
                              const key = aparDraftKey(activeCardUnit.id, yr, selectedMonth);
                              setLoadedDraftKey(key);
                              const fp = JSON.stringify(carried);
                              setInitialFingerprint(fp);
                              resetDraftTouched();
                              const existingDraft = readFormDraft<AparDraftData>(key);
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
                                setAparWizardStep(1);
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
                          placeholder="DD/MM/YY (contoh: 02/12/26)"
                          className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums tracking-wide text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                        />
                      </div>

                      {/* 8 Check Items with 3-State Toggle Buttons (B / R / T/A) */}
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        {APAR_CHECK_ITEMS.map((item) => {
                          const currentVal = monthlyEmptyLocked ? '' : monthForm[item.key];
                          return (
                            <div
                              key={item.key}
                              className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#111C2E]"
                            >
                              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                              <div className="inline-flex items-center gap-1">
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
                                      onClick={() => setMonthForm({ ...monthForm, [item.key]: opt })}
                                      className={`h-7 min-w-[36px] px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                                        selected
                                          ? activeStyle
                                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      {opt}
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

                  {aparWizardStep === 2 && (
                    <div className="space-y-4">
                      {/* Upload Foto Bukti Pemeriksaan APAR */}
                      <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                            Foto Bukti Pemeriksaan APAR <span className="text-[#0054A6] dark:text-sky-400">*</span>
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
                                  caption: `Pratinjau Bukti Pemeriksaan ${activeCardUnit.nomor} — ${selectedMonth} ${activeCardUnit.year}`,
                                })
                              }
                              className="relative group block w-full h-44 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900/5 cursor-pointer"
                            >
                              <img
                                src={monthForm.evidencePhotoUrl}
                                alt="Pratinjau foto bukti pemeriksaan APAR"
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
                          Lampirkan foto unit APAR di lokasi sebagai bukti fisik pemeriksaan telah dilakukan.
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
                          Catatan / Keterangan Tindak Lanjut (opsional)
                        </label>
                        <input
                          type="text"
                          disabled={monthlyLocked}
                          value={monthlyEmptyLocked ? '' : monthForm.catatan ?? ''}
                          onChange={(e) => setMonthForm({ ...monthForm, catatan: e.target.value })}
                          placeholder="Contoh: Segel utuh, tekanan di zona hijau, akses bebas hambatan"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                        />
                      </div>
                    </div>
                  )}

                  {aparWizardStep === 3 && (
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
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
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
                            setMonthForm((prev) => (prev ? { ...prev, signatureDataUrl: dataUrl } : prev));
                          }}
                          disabled={savingInspection || monthlyLocked}
                        />
                      </div>
                    </div>
                  )}

                  <ChecklistWizardFooter
                    step={aparWizardStep}
                    onPrev={() => {
                      setInspectionError(null);
                      setAparWizardStep((prev) => (prev === 3 ? 2 : 1));
                    }}
                    onNext={() => {
                      setInspectionError(null);
                      setAparWizardStep((prev) => (prev === 1 ? 2 : 3));
                    }}
                    saving={savingInspection}
                    saveDisabled={uploadingPhoto || monthlyLocked}
                    saveLabel={`Simpan Pemeriksaan ${selectedMonth} ${activeCardUnit.year}`}
                  />
                </form>
              </div>
            </div>
          )}

          {/* SUB-TAB 3: REKAPITULASI PER LANTAI & ANALITIK */}
          {aparTab === 'rekap' && scanPriorityMode !== 'apar' && (
            <div className="space-y-5">
              {/* Stacked Bar Chart per Floor */}
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    Sebaran Unit APAR per Lantai &amp; Area ({aparStats.total} Unit)
                  </h3>
                </div>

                <div className="h-[260px] w-full">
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
                      <Bar dataKey="powder" name="POWDER" stackId="a" fill="#0054A6" maxBarSize={32} isAnimationActive={false} />
                      <Bar dataKey="co2" name="CO2" stackId="a" fill="#00A651" maxBarSize={32} isAnimationActive={false} />
                      <Bar
                        dataKey="waterSpray"
                        name="WATER SPRAY"
                        stackId="a"
                        fill="#003B73"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={32}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Refill Wave Forecast Chart (Expiry Schedule by Month) */}
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                      Proyeksi Gelombang Kedaluwarsa &amp; Jadwal Pengisian Ulang (EXP)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Ungu: prioritas ≤ 3 bulan · Biru Mayapada: gelombang 3–12 bulan · Hijau Mayapada: aman &gt; 12 bulan
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                    <span>{expirySummary.waveChartData.length} gelombang terjadwal</span>
                  </div>
                </div>

                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={expirySummary.waveChartData}
                      margin={{ top: 8, right: 16, left: -14, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                      <XAxis
                        dataKey="waveLabel"
                        tick={{ fontSize: 11, fill: chartTickColor }}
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
                        formatter={(value: unknown) => [`${value} unit APAR`, 'Jumlah Jatuh Tempo']}
                        contentStyle={{
                          borderRadius: 8,
                          borderColor: isDark ? '#334155' : '#CBD5E1',
                          backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                          color: isDark ? '#F8FAFC' : '#0F172A',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" name="Unit Jatuh Tempo" radius={[6, 6, 0, 0]} maxBarSize={52} isAnimationActive={false}>
                        {expirySummary.waveChartData.map((wave) => (
                          <Cell
                            key={wave.waveKey}
                            fill={
                              wave.isExpired || wave.isWithin3Months
                                ? '#003B73'
                                : wave.earliestDays <= 365
                                  ? '#0054A6'
                                  : '#00A651'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Official Rekapitulasi Table matching Page 4 of Uploaded PDF */}
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      Rekapitulasi Inventaris APAR per Lantai
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Klik baris lantai mana pun untuk langsung memfilter daftar unit APAR di lantai tersebut.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPrintReport(buildAparRekapReport(sortedUnits, user.name))}
                    className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Export Rekap</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        <th className="py-3 px-4">Lantai / Area</th>
                        <th className="py-3 px-3 text-center">Jumlah APAR</th>
                        <th className="py-3 px-3 text-center">Powder</th>
                        <th className="py-3 px-3 text-center">CO2</th>
                        <th className="py-3 px-3 text-center">Water Spray</th>
                        <th className="py-3 px-4 w-48">Progres Inspeksi 2026</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rekapRows.map((row) => (
                        <tr
                          key={row.floor}
                          onClick={() => {
                            setSelectedFloor(row.floor);
                            setAparTab('inventory');
                          }}
                          className="hover:bg-sky-50/50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{row.floor}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                            {row.total}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                            {row.powder}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[#00A651] dark:text-emerald-300 tabular-nums">
                            {row.co2}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                            {row.waterSpray}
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
                        <td className="py-3 px-3 text-center font-mono text-slate-900 dark:text-white tabular-nums">
                          {aparStats.total}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {aparStats.powder}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-[#00A651] dark:text-emerald-300 tabular-nums">
                          {aparStats.co2}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {aparStats.waterSpray}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 tabular-nums">
                          {aparStats.inspectedAny}/{aparStats.total} unit terinspeksi
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : pillar === 'fsra' ? (
        <FsraAssessmentSection
          ref={fsraRef}
          user={user}
          theme={theme}
          onOpenPrintReport={onOpenPrintReport}
          onCountChange={setFsraItemCount}
        />
      ) : pillar === 'pelatihan' ? (
        <div className="space-y-4">
          {/* Diagram cakupan + peserta satu per satu tampil juga di
              tab ini (koreksi 2026-12-29), di atas sesi APAR/Hydrant.
              records WAJIB allRecords (bukan visibleRecords yang
              tersaring filter bulan, bukan moduleAllRecords yang
              hanya moduleId proteksi kebakaran): record peserta dan
              pengaturan jumlah karyawan ber-moduleId 'pelatihan',
              jadi angka diagram identik dengan modul Pelatihan dan
              tidak berubah mengikuti filter bulan. Render lama di
              modul Pelatihan (Tata Kelola HSE) dipertahankan. */}
          <PelatihanCoverageSection
            user={user}
            theme={theme}
            records={allRecords}
            onCreateRecord={onCreateRecord}
            onUpdateRecord={onUpdateRecord}
            onDeleteRecord={onDeleteRecord}
          />
          <FireTrainingSection
            ref={fireTrainingRef}
            user={user}
            theme={theme}
            records={visibleRecords}
            onCreateRecord={onCreateRecord}
            onDeleteRecord={onDeleteRecord}
            onVerifyRecord={onVerifyRecord}
            onOpenPrintReport={onOpenPrintReport}
          />
        </div>
      ) : pillar === 'simulasi' ? (
        <FireDrillSection
          ref={fireDrillRef}
          token={token}
          user={user}
          reports={visibleFireDrillReports}
          onCreateReport={onCreateFireDrill}
          onUpdateReport={onUpdateFireDrill}
          onDeleteReport={onDeleteFireDrill}
          onOpenPrintReport={onOpenPrintReport}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
      ) : isHydrantVisible ? (
        <HydrantSection
          ref={hydrantRef}
          user={user}
          theme={theme}
          customLogoUrl={customLogoUrl}
          hydrantUnits={hydrantUnits}
          records={moduleAllRecords}
          initialTab={pillar === 'uji_pemeliharaan' ? 'card' : 'inventory'}
          scanPriorityMode={scanPriorityMode === 'hydrant'}
          onExitScanPriority={() => setScanPriorityMode(null)}
          onCreateHydrant={onCreateHydrant}
          onUpdateHydrant={onUpdateHydrant}
          onSaveHydrantInspection={onSaveHydrantInspection}
          onDeleteHydrant={onDeleteHydrant}
          onImportHydrant={onImportHydrant}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : isSumatoVisible ? (
        <SumatoSection
          ref={sumatoRef}
          user={user}
          theme={theme}
          sumatoUnits={sumatoUnits}
          onCreateSumato={onCreateSumato}
          onUpdateSumato={onUpdateSumato}
          onDeleteSumato={onDeleteSumato}
          onImportSumato={onImportSumato}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'aktif' && aktifTab === 'mcfa' ? (
        <PengujianMcfaSection
          key="aktif-pengujian-mcfa"
          ref={pengujianMcfaRef}
          user={user}
          theme={theme}
          records={moduleAllRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
      ) : pillar === 'pasif' && pasifTab === 'tangga_darurat' ? (
        <TanggaDaruratSection
          key="pasif-tangga-darurat"
          ref={tanggaDaruratRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          initialUnitId={initialTanggaDaruratUnitId}
          onClearInitialUnit={onClearInitialTanggaDarurat}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'mcfa' ? (
        <McfaBeritaAcaraSection
          key="uji-mcfa"
          ref={mcfaRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'emergency_call_lift' ? (
        <EmergencyCallLiftSection
          key="uji-emergency-call-lift"
          ref={emergencyCallLiftRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          initialUnitId={initialEmergencyCallLiftUnitId}
          onClearInitialUnit={onClearInitialEmergencyCallLift}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'hydrant_test' ? (
        <HydrantTestSection
          ref={hydrantTestRef}
          user={user}
          theme={theme}
          records={moduleAllRecords}
          hydrantUnits={hydrantUnits}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'siamese_test' ? (
        <PengujianSiameseSection
          key="uji-siamese"
          ref={siameseRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'kotak_k3' ? (
        <KotakK3Section
          ref={kotakK3Ref}
          user={user}
          theme={theme}
          kotakK3Units={kotakK3Units}
          onCreateKotakK3={onCreateKotakK3}
          onUpdateKotakK3={onUpdateKotakK3}
          onSaveKotakK3Inspection={onSaveKotakK3Inspection}
          onDeleteKotakK3={onDeleteKotakK3}
          onOpenScanner={onOpenBarcodeScanner}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'uji_pemeliharaan' && ujiTab === 'tangga_darurat' ? (
        <TanggaDaruratSection
          key="uji-tangga-darurat"
          ref={tanggaDaruratRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          initialUnitId={initialTanggaDaruratUnitId}
          onClearInitialUnit={onClearInitialTanggaDarurat}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : pillar === 'kotak_emergency' ? (
        <KotakEmergencyHubSection
          ref={emergencyHubRef}
          user={user}
          theme={theme}
          kotakK3Units={kotakK3Units}
          apdInventory={apdInventory}
          initialInspectUnitId={initialCardKotakK3Id}
          onClearInitialInspect={onClearInitialCardKotakK3}
          scanPriorityMode={scanPriorityMode === 'kotak_emergency'}
          onExitScanPriority={() => setScanPriorityMode(null)}
          onSubTabChange={setEmergencySubTab}
          onCreateKotakK3={onCreateKotakK3}
          onUpdateKotakK3={onUpdateKotakK3}
          onSaveKotakK3Inspection={onSaveKotakK3Inspection}
          onDeleteKotakK3={onDeleteKotakK3}
          onCreateApdItem={onCreateApdItem}
          onUpdateApdItem={onUpdateApdItem}
          onDeleteApdItem={onDeleteApdItem}
          onOpenScanner={onOpenBarcodeScanner}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <MkkgAuditSection
          key="pillar-mkkg"
          ref={mkkgRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {/* CREATE / EDIT APAR UNIT MODAL */}
      {unitModalMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={unitModalMode === 'create' ? 'Tambah Unit APAR Baru' : 'Edit Data Unit APAR'}
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Inventaris APAR · Mayapada Hospital Kuningan (MHKN)
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {unitModalMode === 'create' ? 'Tambah Unit APAR Baru' : `Edit Unit ${editingUnit?.nomor}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUnitModalMode('closed')}
                aria-label="Tutup modal"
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
                    Nomor APAR *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitForm.nomor}
                    onChange={(e) => setUnitForm((f) => ({ ...f, nomor: e.target.value }))}
                    placeholder="Contoh: A.L1-44"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lantai / Area *
                  </label>
                  <select
                    value={unitForm.lantai}
                    onChange={(e) => setUnitForm((f) => ({ ...f, lantai: e.target.value as AparFloorGroup }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {APAR_FLOORS_ORDER.map((fl) => (
                      <option key={fl} value={fl}>
                        {fl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Posisi / Ruangan *
                </label>
                <input
                  type="text"
                  required
                  value={unitForm.posisi}
                  onChange={(e) => setUnitForm((f) => ({ ...f, posisi: e.target.value }))}
                  placeholder="Contoh: KORIDOR IGD / SUBSERVER / MRI"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Media APAR
                  </label>
                  <select
                    value={unitForm.jenis}
                    onChange={(e) => setUnitForm((f) => ({ ...f, jenis: e.target.value as AparMediaType }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {APAR_MEDIA_TYPES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kapasitas (kg)
                  </label>
                  <input
                    type="text"
                    value={unitForm.kapasitasKg}
                    onChange={(e) => setUnitForm((f) => ({ ...f, kapasitasKg: e.target.value }))}
                    placeholder="3 / 3.5 / 5 / 6"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Jadwal Pengisian Ulang &amp; Masa Berlaku (format: DD/MM/YYYY &amp; DD-MMM-YY)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = formatTodayRefillDates();
                      setUnitForm((f) => ({
                        ...f,
                        refillDate: next.refillDate,
                        expDate: next.expDate,
                      }));
                    }}
                    className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Refill Hari Ini (+2 Thn)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Refill Date
                    </label>
                    <input
                      type="text"
                      value={unitForm.refillDate}
                      onChange={(e) => setUnitForm((f) => ({ ...f, refillDate: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Exp Date
                    </label>
                    <input
                      type="text"
                      value={unitForm.expDate}
                      onChange={(e) => setUnitForm((f) => ({ ...f, expDate: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">PIC</label>
                    <input
                      type="text"
                      value={unitForm.pic}
                      onChange={(e) => setUnitForm((f) => ({ ...f, pic: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#007A3D] dark:text-emerald-400 leading-relaxed">
                  Setelah Admin memperbarui tanggal refill / Exp Date (&gt; 2 bulan ke depan), notifikasi kadaluarsa
                  untuk unit APAR ini akan otomatis berhenti.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={unitForm.keterangan}
                  onChange={(e) => setUnitForm((f) => ({ ...f, keterangan: e.target.value }))}
                  placeholder="Catatan tambahan kondisi atau penempatan APAR"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  {unitModalMode === 'edit' && user.role === 'ADMIN' && (
                    <button
                      type="button"
                      disabled={savingUnit}
                      onClick={() => setConfirmDeleteApar(true)}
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
                    {savingUnit ? 'Menyimpan...' : unitModalMode === 'create' ? 'Simpan APAR' : 'Perbarui Unit'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable / Downloadable APAR Barcode & QR Sticker Modal */}
      <AparBarcodeLabelModal
        unit={barcodeLabelUnit}
        onClose={() => setBarcodeLabelUnit(null)}
        onOpenInspectionCard={(unit) => {
          setBarcodeLabelUnit(null);
          openInspectionCard(unit);
        }}
      />

      {/* Batch 4-Per-Page Barcode PDF/Print Export for APAR & Hydrant */}
      <BatchBarcodeExportModal
        open={batchBarcodeCategory === 'apar'}
        themeKey="apar"
        categoryLabel="APAR"
        fileSlug="apar"
        items={aparUnits.map<BatchBarcodeCardItem>((u) => ({
          id: u.id,
          equipmentCategoryTitle: 'APAR',
          headerBadge: `${u.jenis} ${u.kapasitasKg} kg`,
          unitCode: u.nomor,
          unitPrimaryLocation: u.posisi,
          unitSubLocation: u.lantai,
          barcodeValue: getAparBarcodeValue(u),
          metadataItems: [
            { label: 'Area / Lantai', value: u.lantai },
            { label: 'Media & Kapasitas', value: `${u.jenis} (${u.kapasitasKg} kg)` },
            { label: 'Tanggal Refill', value: u.refillDate || '-' },
            { label: 'Exp Date', value: u.expDate || '-' },
          ],
        }))}
        onClose={() => setBatchBarcodeCategory(null)}
      />

      <BatchBarcodeExportModal
        open={batchBarcodeCategory === 'hydrant'}
        themeKey="hydrant"
        categoryLabel="Hydrant"
        fileSlug="hydrant"
        items={hydrantUnits.map<BatchBarcodeCardItem>((u) => ({
          id: u.id,
          equipmentCategoryTitle: 'HYDRANT',
          headerBadge: u.tipeBox,
          unitCode: u.nomor,
          unitPrimaryLocation: u.lokasi,
          unitSubLocation: u.lantai,
          barcodeValue: getHydrantBarcodeValue(u),
          metadataItems: [
            { label: 'Area / Lantai', value: u.lantai },
            { label: 'Tipe Hydrant', value: u.tipeBox },
            { label: 'Departemen', value: u.departemen || HYDRANT_DEFAULT_DEPARTMENT },
            { label: 'Kode Dokumen', value: u.documentCode || HYDRANT_DOCUMENT_CODE },
          ],
        }))}
        onClose={() => setBatchBarcodeCategory(null)}
      />

      {/* Full-Size Evidence Photo Lightbox */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Foto Bukti Pemeriksaan APAR"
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
        itemName="Draf ceklis APAR yang belum selesai"
        itemDetail={
          activeCardUnit
            ? `APAR ${activeCardUnit.nomor} · Bulan ${selectedMonth} ${selectedYear}`
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />

      <ConfirmDeleteModal
        open={confirmDeleteApar && Boolean(editingUnit)}
        itemName={editingUnit ? `APAR ${editingUnit.nomor} — ${editingUnit.posisi}` : ''}
        itemDetail={editingUnit ? editingUnit.lantai : undefined}
        deleting={savingUnit}
        onCancel={() => setConfirmDeleteApar(false)}
        onConfirm={handleDeleteCurrentUnit}
      />
    </div>
  );
}
