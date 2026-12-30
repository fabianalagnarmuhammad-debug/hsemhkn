import { createInitialApdInventorySeed } from '../data/apdInventorySeed';
import { initialPengisiSigner } from './pengisiSigner';
import { createInitialAparSeed } from '../data/aparSeed';
import { createInitialAparSpareSeed } from '../data/aparSpareSeed';
import {
  createInitialDomesticWasteSeed,
  derivePeriodLabelFromIso,
  formatIsoToExcelDate,
} from '../data/domesticWasteSeed';
import {
  addDaysIso,
  createInitialB3WasteLogbookSeed,
  deriveB3PeriodLabelFromIso,
  inferDefaultStorageDays,
  kgToTon,
  normalizeB3JenisLimbah,
  roundB3Kg,
  roundTon,
  tonToKg,
} from '../data/b3WasteLogbookSeed';
import { canonicalizeB3MaterialName } from '../data/b3OfficialSeed';
import { createInitialEvacuationEquipmentSeed } from '../data/evacuationEquipmentSeed';
import { createInitialEyeWashSeed } from '../data/eyeWashSeed';
import { MODULE_MAP } from '../data/flowchartCatalog';
import { createInitialHydrantSeed, HYDRANT_DEFAULT_DEPARTMENT, HYDRANT_DOCUMENT_CODE } from '../data/hydrantConfig';
import { createInitialKotakK3Seed, createStandardKotakK3Items } from '../data/kotakK3Seed';
import { createInitialKotakP3kSeed } from '../data/kotakP3kSeed';
import { createInitialSeedPayload } from '../data/seedData';
import {
  createInitialSumatoSeed,
  SUMATO_DEFAULT_CAPACITY_KG,
  SUMATO_DEFAULT_EXP_DATE,
  SUMATO_DEFAULT_MODEL,
  SUMATO_DEFAULT_TYPE,
} from '../data/sumatoSeed';
import { createInitialTenantProfilesSeed } from '../data/tenantAuditConfig';
import { evaluateEnvReportReminder, resolveEnvReportData } from '../data/envReportConfig';
import type {
  ApdInventoryItem,
  ApdUsageRecord,
  AparFloorGroup,
  AparMediaType,
  AparMonthKey,
  AparSpareEntry,
  AparUnit,
  ArchiveDocument,
  ArchiveFolder,
  ArchiveFolderColor,
  B3WasteLogbookEntry,
  BootstrapPayload,
  DomesticWasteEntry,
  EvacuationEquipmentItem,
  EyeWashUnit,
  FireDrillReport,
  HseRecord,
  HydrantUnit,
  IncidentRecipientUnit,
  IncidentReport,
  IncidentReportType,
  InvestigationEvidenceAttachment,
  InvestigationUnitFinding,
  InvestigationUnitName,
  KotakK3Unit,
  KotakP3kUnit,
  LogbookHseParaf,
  ModuleId,
  NeedlestickBloodCheckData,
  RealtimeNotification,
  RecordStatus,
  RiskLevel,
  SessionUser,
  SumatoUnit,
  TenantProfile,
  UnitVerificationStatus,
  UserRole,
  VerifikatorUnit,
} from '../types/hse';
import {
  WORK_ACCIDENT_2026_TOTAL_WORKERS,
  WORK_ACCIDENT_2026_YEAR,
} from '../data/workAccident2026Seed';
import { syncAparExpiryNotificationList } from './aparExpiry';
import {
  averageWorkers,
  isValidWorkAccidentYear,
  isValidWorkersCount,
  normalizeWorkersByMonth,
  normalizeWorkersByYear,
} from './workAccidentWorkers';
import { allocateNextDocumentCode } from './docSequence';
import {
  allocateDocumentNumber,
  incidentDocumentPattern,
  recordDocumentPattern,
} from './documentNumber';
import { getMonthlyPeriodLockState } from './monthlyChecklistLock';
import { isKomiteK3Stage, komiteK3StageFromStatus } from './komiteK3Stage';
import {
  isMonthlyCorrectionFormId,
  monthlyCorrectionKey,
  normalizeMonthlyCorrections,
} from './monthlyCorrections';
import {
  createDefaultBloodCheckData,
  normalizeBloodCheckRounds,
  resolveIncidentType,
} from './incidentWorkflow';
import { DEFAULT_HSE_PARAF_TITLE } from './hseLogbookParaf';
import {
  isSheetsSource,
  loadStoredDataSourcesRaw,
  type DataModuleGroup,
} from './dataSource';
import {
  LOGBOOK_BACKUP_STORAGE_KEY,
  buildLogbookBackup,
  deleteLogbookEntries,
  migrateLocalLogbookToSheets,
  pullLogbookEntries,
  pushLogbookEntries,
  type LogbookEntry,
  type LogbookKind,
} from './logbookSheets';
import {
  INSIDEN_BACKUP_STORAGE_KEY,
  buildIncidentBackup,
  deleteIncidents,
  migrateLocalIncidentsToSheets,
  pullIncidents,
  pushIncidents,
} from './incidentSheets';
import {
  CEKLIS_BACKUP_STORAGE_KEY,
  CEKLIS_DATA_VERIFICATION_KINDS,
  buildCeklisBackup,
  deleteCeklisEntries,
  diffCeklisEntries,
  entriesFromSnapshot,
  extractCeklisSnapshot,
  isHydrantTestRecord,
  mergeDataVerifications,
  mergeHydrantTestRecords,
  migrateLocalCeklisToSheets,
  pullCeklis,
  pushCeklisEntries,
  type CeklisSnapshot,
} from './checklistSheets';
import {
  TENANT_BACKUP_STORAGE_KEY,
  buildTenantBackup,
  deleteTenantEntries,
  diffTenantEntries,
  entriesFromTenantSnapshot,
  extractTenantSnapshot,
  isTenantRecord,
  mergeTenantDataVerifications,
  mergeTenantRecords,
  migrateLocalTenantToSheets,
  pullTenant,
  pushTenantEntries,
  type TenantSnapshot,
} from './tenantSheets';
import {
  RONDE_BACKUP_STORAGE_KEY,
  buildRondeBackup,
  deleteRondeEntries,
  diffRondeEntries,
  entriesFromRondeSnapshot,
  extractRondeSnapshot,
  isRondeRecord,
  mergeRondeDataVerifications,
  mergeRondeRecords,
  migrateLocalRondeToSheets,
  pullRonde,
  pushRondeEntries,
  type RondeSnapshot,
} from './rondeSheets';
import {
  PENILAIAN_BACKUP_STORAGE_KEY,
  PENILAIAN_SYNCED_KEY,
  PENILAIAN_SYNC_ERROR_KEY,
  buildPenilaianBackup,
  flushPenilaianSync,
  migrateLocalPenilaianToSheets,
  pullPenilaian,
  readLocalPenilaianSnapshot,
} from './penilaianSheets';
import {
  ANTREAN_BACKUP_STORAGE_KEY,
  ANTREAN_QUEUE_STORAGE_KEY,
  ANTREAN_SYNCED_KEY,
  ANTREAN_SYNC_ERROR_KEY,
  buildAntreanBackup,
  flushAntreanSync,
  migrateLocalAntreanToSheets,
  pullAntrean,
} from './antreanSheets';
import {
  PENGATURAN_BACKUP_STORAGE_KEY,
  PENGATURAN_SYNCED_KEY,
  PENGATURAN_SYNC_ERROR_KEY,
  buildPengaturanBackup,
  deletePengaturanEntries,
  flushPengaturanSync,
  diffPengaturanEntries,
  entriesFromPengaturanSnapshot,
  extractPengaturanSnapshot,
  isSpillKitRecord,
  mergeSpillKitRecords,
  migrateLocalPengaturanToSheets,
  pullPengaturan,
  pushPengaturanEntries,
  saveSyncedPengaturanEntries,
  writeLocalPengaturanLists,
  type PengaturanSnapshot,
} from './pengaturanSheets';
import { loadExportSignatoryOptions } from './exportSignatories';
import {
  filterBootstrapForRole,
  getCurrentSession,
  isChecklistRecord,
  isFullAccess,
  isHcNoteRecord,
  isPeminjamanRecord,
  isWorkPermitRecord,
  userForSession,
  verifyAccountPassword,
  changeAccountPassword,
  mergeStoredPasswordHashes,
  type AccessRole,
} from './authAccess';
import { loadExportQueue, loadExportRecipients } from './exportSignature';
import {
  KOMITE_K3_BACKUP_STORAGE_KEY,
  buildKomiteK3Backup,
  deleteKomiteK3Entries,
  diffKomiteK3Entries,
  entriesFromKomiteK3Snapshot,
  extractKomiteK3Snapshot,
  isKomiteK3Record,
  mergeKomiteK3DataVerifications,
  mergeKomiteK3Records,
  migrateLocalKomiteK3ToSheets,
  pullKomiteK3,
  pushKomiteK3Entries,
  type KomiteK3Snapshot,
} from './komiteK3Sheets';
import {
  MODUL_LAIN_BACKUP_STORAGE_KEY,
  MODUL_LAIN_GROUPS,
  MODUL_LAIN_GROUP_LABELS,
  buildModulLainBackup,
  deleteModulLainEntries,
  diffModulLainEntries,
  entriesFromModulLainSnapshot,
  extractModulLainSnapshot,
  isModulLainRecord,
  mergeModulLainDataVerifications,
  mergeModulLainRecords,
  migrateLocalModulLainToSheets,
  pullModulLain,
  pushModulLainEntries,
  type ModulLainGroup,
  type ModulLainSnapshot,
} from './modulLainSheets';
import { flushTpsOutbox } from './tpsSubmissions';

type PersistedHseStore = BootstrapPayload & {
  docSequenceCounters?: Record<string, number>;
};

interface StoredBinaryFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
}

const STORE_STORAGE_KEY = 'mhkn_hse_portal_store_v1';
const USERS_STORAGE_KEY = 'mhkn_hse_portal_users_v1';
const FILES_STORAGE_KEY = 'mhkn_hse_portal_files_v1';
const MAX_PERSISTED_FILES_BYTES = 2_200_000; // Keep localStorage resilient under browser 5MB quota

const DEFAULT_USERS: SessionUser[] = [
  {
    id: 'admin-01',
    name: 'Fabian',
    email: 'fabianalagnarmuhammad@gmail.com',
    role: 'ADMIN',
    department: 'Unit Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN)',
    employeeCode: 'MHKN-HSE-001',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: new Date().toISOString(),
  },
  {
    id: 'verif-hc-01',
    name: 'dr. Rina Kusuma',
    email: 'hc.verifikator@mhkn.local',
    role: 'VERIFIKATOR',
    unit: 'Human Capital',
    department: 'Human Capital Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-HC-014',
    active: true,
    createdAt: '2026-01-05T00:00:00.000Z',
  },
  {
    id: 'verif-ppi-01',
    name: 'Ns. Maya Lestari',
    email: 'ppi.verifikator@mhkn.local',
    role: 'VERIFIKATOR',
    unit: 'PPI',
    department: 'Komite Pencegahan & Pengendalian Infeksi (PPI)',
    employeeCode: 'MHKN-PPI-008',
    active: true,
    createdAt: '2026-01-05T00:00:00.000Z',
  },
  {
    id: 'verif-qr-01',
    name: 'Budi Santoso, S.KM',
    email: 'qrm.verifikator@mhkn.local',
    role: 'VERIFIKATOR',
    unit: 'QR',
    department: 'Quality & Risk Management (QRM)',
    employeeCode: 'MHKN-QRM-004',
    active: true,
    createdAt: '2026-01-05T00:00:00.000Z',
  },
  {
    id: 'verif-fmsga-01',
    name: 'Dedi Handoko',
    email: 'fmsga.verifikator@mhkn.local',
    role: 'VERIFIKATOR',
    unit: 'FMSGA',
    department: 'Facility Management Services & General Affairs',
    employeeCode: 'MHKN-FMS-002',
    active: true,
    createdAt: '2026-01-05T00:00:00.000Z',
  },
];

let cachedStore: PersistedHseStore | null = null;
let cachedUsers: SessionUser[] | null = null;
const memoryBinaryFiles = new Map<string, StoredBinaryFile>();
let binaryFilesLoaded = false;

/** Batas ukuran gambar paraf HSE yang diterima (data URL PNG goresan kecil). */
const MAX_HSE_PARAF_DATA_URL_CHARS = 600_000;

/**
 * Normalisasi field paraf HSE dari body permintaan.
 * - `hseParaf` kosong (''/null) berarti paraf dihapus: seluruh field dikosongkan.
 * - `hseParaf` berisi data URL gambar: nama wajib ada (atau memakai nama
 *   penandatangan sebelumnya), jabatan kosong memakai jabatan bawaan,
 *   tanggal kosong memakai waktu sekarang.
 * - Tanpa kunci `hseParaf`, field paraf sebelumnya dipertahankan
 *   (mis. saat entri diedit tanpa menyentuh paraf).
 */
function normalizeHseParafFields(
  prev: LogbookHseParaf,
  body: Record<string, unknown>,
  now: string
): LogbookHseParaf {
  if (!('hseParaf' in body)) {
    return {
      hseParaf: prev.hseParaf,
      hseParafName: prev.hseParafName,
      hseParafTitle: prev.hseParafTitle,
      hseParafAt: prev.hseParafAt,
    };
  }
  const signature =
    typeof body.hseParaf === 'string' ? body.hseParaf.trim() : '';
  if (!signature) {
    return {
      hseParaf: undefined,
      hseParafName: undefined,
      hseParafTitle: undefined,
      hseParafAt: undefined,
    };
  }
  if (!signature.startsWith('data:image/') || signature.length > MAX_HSE_PARAF_DATA_URL_CHARS) {
    return {
      hseParaf: prev.hseParaf,
      hseParafName: prev.hseParafName,
      hseParafTitle: prev.hseParafTitle,
      hseParafAt: prev.hseParafAt,
    };
  }
  const name =
    (typeof body.hseParafName === 'string' ? body.hseParafName.trim() : '') ||
    prev.hseParafName ||
    '';
  const title =
    (typeof body.hseParafTitle === 'string' ? body.hseParafTitle.trim() : '') ||
    DEFAULT_HSE_PARAF_TITLE;
  const rawAt =
    typeof body.hseParafAt === 'string' ? body.hseParafAt.trim() : '';
  const at = rawAt && !Number.isNaN(new Date(rawAt).getTime()) ? rawAt : now;
  return {
    hseParaf: signature,
    hseParafName: name.slice(0, 200),
    hseParafTitle: title.slice(0, 200),
    hseParafAt: at,
  };
}

/** Validasi payload paraf HSE untuk endpoint khusus paraf. */
function validateHseParafBody(
  body: Record<string, unknown>
): { error: string } | null {
  const signature =
    typeof body.hseParaf === 'string' ? body.hseParaf.trim() : '';
  if (!signature.startsWith('data:image/')) {
    return { error: 'Goreskan paraf HSE pada kotak paraf terlebih dahulu.' };
  }
  if (signature.length > MAX_HSE_PARAF_DATA_URL_CHARS) {
    return { error: 'Gambar paraf HSE terlalu besar untuk disimpan.' };
  }
  const name =
    typeof body.hseParafName === 'string' ? body.hseParafName.trim() : '';
  if (!name) {
    return { error: 'Nama penandatangan HSE wajib diisi.' };
  }
  return null;
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function createFreshStore(): PersistedHseStore {
  const baseSeed = createInitialSeedPayload();
  const aparUnits = createInitialAparSeed();
  const expirySync = syncAparExpiryNotificationList(aparUnits, baseSeed.notifications);
  return {
    records: baseSeed.records,
    incidents: baseSeed.incidents,
    notifications: expirySync.notifications,
    aparUnits,
    aparSpareUnits: createInitialAparSpareSeed(),
    hydrantUnits: createInitialHydrantSeed(),
    sumatoUnits: createInitialSumatoSeed(),
    kotakK3Units: createInitialKotakK3Seed(),
    kotakP3kUnits: createInitialKotakP3kSeed(),
    eyeWashUnits: createInitialEyeWashSeed(),
    fireDrillReports: [],
    evacuationEquipment: createInitialEvacuationEquipmentSeed(),
    apdInventory: createInitialApdInventorySeed(),
    apdUsages: [],
    domesticWaste: createInitialDomesticWasteSeed(),
    b3WasteLogbook: createInitialB3WasteLogbookSeed(),
    tenants: createInitialTenantProfilesSeed(),
    archiveFolders: [],
    archiveDocuments: [],
    archiveFolderAssignments: {},
    docSequenceCounters: {},
    customLogoUrl: null,
    workAccidentWorkersByYear: {
      [String(WORK_ACCIDENT_2026_YEAR)]: Array.from(
        { length: 12 },
        () => WORK_ACCIDENT_2026_TOTAL_WORKERS
      ),
    },
    monthlyChecklistCorrections: {},
    checklistVerifications: {},
    dataVerifications: {},
  };
}

function loadStore(): PersistedHseStore {
  if (cachedStore) return cachedStore;
  try {
    const raw = window.localStorage.getItem(STORE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedHseStore>;
      if (Array.isArray(parsed.records) && Array.isArray(parsed.incidents)) {
        const fresh = createFreshStore();
        // Saat saklar ceklis = Sheets, daftar unit ceklis yang
        // kosong adalah keadaan sah dari spreadsheet (semua unit
        // dihapus), bukan data rusak: jangan hidupkan lagi data
        // contoh bawaan. Di mode Lokal perilaku lama dipertahankan.
        const ceklisSheets = isSheetsSource('ceklis');
        // Sama untuk inventaris APD/evakuasi saat saklar
        // pengaturan = Sheets: daftar kosong dari spreadsheet
        // adalah keadaan sah, jangan hidupkan lagi data contoh.
        const pengaturanSheetsHydration = isSheetsSource('pengaturan');
  const tenantSheets = isSheetsSource('tenant');
        const hydrated: PersistedHseStore = {
          ...fresh,
          ...parsed,
          records: parsed.records,
          incidents: parsed.incidents,
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fresh.notifications,
          aparUnits: Array.isArray(parsed.aparUnits) && (parsed.aparUnits.length > 0 || ceklisSheets) ? parsed.aparUnits : fresh.aparUnits,
          aparSpareUnits:
            Array.isArray(parsed.aparSpareUnits) && (parsed.aparSpareUnits.length > 0 || ceklisSheets)
              ? parsed.aparSpareUnits
              : fresh.aparSpareUnits,
          hydrantUnits:
            Array.isArray(parsed.hydrantUnits) && (parsed.hydrantUnits.length > 0 || ceklisSheets)
              ? parsed.hydrantUnits
              : fresh.hydrantUnits,
          sumatoUnits:
            Array.isArray(parsed.sumatoUnits) && (parsed.sumatoUnits.length > 0 || ceklisSheets)
              ? parsed.sumatoUnits
              : fresh.sumatoUnits,
          kotakK3Units:
            Array.isArray(parsed.kotakK3Units) && (parsed.kotakK3Units.length > 0 || ceklisSheets)
              ? parsed.kotakK3Units
              : fresh.kotakK3Units,
          kotakP3kUnits:
            Array.isArray(parsed.kotakP3kUnits) && (parsed.kotakP3kUnits.length > 0 || ceklisSheets)
              ? parsed.kotakP3kUnits
              : fresh.kotakP3kUnits,
          eyeWashUnits:
            Array.isArray(parsed.eyeWashUnits) && (parsed.eyeWashUnits.length > 0 || ceklisSheets)
              ? parsed.eyeWashUnits
              : fresh.eyeWashUnits,
          evacuationEquipment:
            Array.isArray(parsed.evacuationEquipment) && (parsed.evacuationEquipment.length > 0 || pengaturanSheetsHydration)
              ? parsed.evacuationEquipment
              : fresh.evacuationEquipment,
          apdInventory:
            Array.isArray(parsed.apdInventory) && (parsed.apdInventory.length > 0 || pengaturanSheetsHydration)
              ? parsed.apdInventory
              : fresh.apdInventory,
          apdUsages: Array.isArray(parsed.apdUsages) ? parsed.apdUsages : [],
          fireDrillReports: Array.isArray(parsed.fireDrillReports) ? parsed.fireDrillReports : [],
          domesticWaste:
            Array.isArray(parsed.domesticWaste) && parsed.domesticWaste.length > 0
              ? parsed.domesticWaste
              : fresh.domesticWaste,
          b3WasteLogbook:
            Array.isArray(parsed.b3WasteLogbook) && parsed.b3WasteLogbook.length > 0
              ? parsed.b3WasteLogbook
              : fresh.b3WasteLogbook,
          tenants: Array.isArray(parsed.tenants) && parsed.tenants.length > 0 ? parsed.tenants : fresh.tenants,
          archiveFolders: Array.isArray(parsed.archiveFolders) ? parsed.archiveFolders : [],
          archiveDocuments: Array.isArray(parsed.archiveDocuments) ? parsed.archiveDocuments : [],
          archiveFolderAssignments:
            parsed.archiveFolderAssignments && typeof parsed.archiveFolderAssignments === 'object'
              ? parsed.archiveFolderAssignments
              : {},
          docSequenceCounters:
            parsed.docSequenceCounters && typeof parsed.docSequenceCounters === 'object'
              ? parsed.docSequenceCounters
              : {},
          customLogoUrl: parsed.customLogoUrl ?? null,
          // Data lama tanpa field ini tetap terbaca: tahun yang belum
          // diatur memakai nilai bawaan saat dibaca (normalize di helper).
          workAccidentWorkersByYear: normalizeWorkersByYear(
            parsed.workAccidentWorkersByYear
          ),
          // Data lama tanpa field ini tetap terbaca sebagai peta kosong.
          monthlyChecklistCorrections: normalizeMonthlyCorrections(
            parsed.monthlyChecklistCorrections
          ),
          checklistVerifications:
            parsed.checklistVerifications && typeof parsed.checklistVerifications === 'object'
              ? parsed.checklistVerifications
              : {},
          // Data lama tanpa field ini tetap terbaca sebagai peta kosong.
          dataVerifications:
            parsed.dataVerifications && typeof parsed.dataVerifications === 'object'
              ? parsed.dataVerifications
              : {},
        };
        // Migrasi satu kali: kosongkan data bawaan (seed) tahun 2027 ke atas.
        // Hanya unit seed berpola id bawaan dan record seed bertanggal 2027+
        // yang dihapus; data yang dimasukkan pengguna tidak disentuh.
        try {
          if (!window.localStorage.getItem('mhkn_hse_clear2027_v1')) {
            const seedUnitId = /^(apar|hyd|p3k|ew)-\d+$/;
            const dropSeedUnits = <T extends { id: string; year: number }>(list: T[]): T[] =>
              list.filter((u) => !(u.year >= 2027 && seedUnitId.test(u.id)));
            hydrated.aparUnits = dropSeedUnits(hydrated.aparUnits);
            hydrated.hydrantUnits = dropSeedUnits(hydrated.hydrantUnits);
            hydrated.kotakP3kUnits = dropSeedUnits(hydrated.kotakP3kUnits);
            hydrated.eyeWashUnits = dropSeedUnits(hydrated.eyeWashUnits);
            hydrated.records = hydrated.records.filter(
              (r) => !(r.id.startsWith('rec-') && (r.date || '').slice(0, 4) >= '2027')
            );
            hydrated.incidents = hydrated.incidents.filter(
              (i) => !(i.id.startsWith('inc-') && (i.occurredAt || '').slice(0, 4) >= '2027')
            );
            const workers = { ...(hydrated.workAccidentWorkersByYear ?? {}) };
            for (const key of Object.keys(workers)) {
              if (Number(key) >= 2027) delete workers[key];
            }
            hydrated.workAccidentWorkersByYear = workers;
            window.localStorage.setItem('mhkn_hse_clear2027_v1', '1');
          }
        } catch {
          // Abaikan kegagalan migrasi; data lama tetap terbaca.
        }
        const cssdPcraSeed = fresh.records.find((r) => r.id === 'rec-pcra-cssd-2025');
        if (cssdPcraSeed && !hydrated.records.some((r) => r.id === 'rec-pcra-cssd-2025')) {
          hydrated.records = [cssdPcraSeed, ...hydrated.records];
        }
        // Normalize & merge duplicate B3 chemical names across persisted inventory_b3 records
        const b3DedupeIndex = new Map<string, number>();
        const normalizedRecords: HseRecord[] = [];
        for (const rec of hydrated.records) {
          if (rec.inventoryData?.kind === 'inventory_b3') {
            const canonicalName = canonicalizeB3MaterialName(
              rec.inventoryData.itemName || rec.title
            );
            const unitKey = `${(rec.location || rec.inventoryData.unitLocation || '').trim().toLowerCase()}||${canonicalName.toLowerCase()}||${(rec.inventoryData.stockUnit || rec.numericUnit || '').trim().toLowerCase()}`;
            const existingIdx = b3DedupeIndex.get(unitKey);
            if (existingIdx !== undefined) {
              const target = normalizedRecords[existingIdx];
              const mergedQty =
                (target.inventoryData?.stockQty ?? target.numericValue ?? 0) +
                (rec.inventoryData.stockQty ?? rec.numericValue ?? 0);
              normalizedRecords[existingIdx] = {
                ...target,
                numericValue: mergedQty,
                inventoryData: target.inventoryData
                  ? { ...target.inventoryData, stockQty: mergedQty }
                  : target.inventoryData,
              };
              continue;
            }
            const updatedRec: HseRecord = {
              ...rec,
              title: canonicalName,
              reportTitle: `Daftar B3 2026 (${rec.location}) — ${canonicalName}`,
              inventoryData: {
                ...rec.inventoryData,
                itemName: canonicalName,
              },
            };
            b3DedupeIndex.set(unitKey, normalizedRecords.length);
            normalizedRecords.push(updatedRec);
          } else {
            normalizedRecords.push(rec);
          }
        }
        hydrated.records = normalizedRecords;

        // One-time migration to official June 2026 Eye Washer & Body Washer (6 units) and Spill Kit (32 units)
        const JUN_2026_INV_MIGRATION_KEY = 'mhkn_hse_jun2026_eyewash_spillkit_v1';
        let needsJun2026Migration = false;
        try {
          needsJun2026Migration =
            window.localStorage.getItem(JUN_2026_INV_MIGRATION_KEY) !== 'done';
        } catch {
          needsJun2026Migration = false;
        }
        if (needsJun2026Migration) {
          hydrated.eyeWashUnits = fresh.eyeWashUnits;
          const freshSpillKits = fresh.records.filter(
            (r) => r.inventoryData?.kind === 'inventory_spill_kit'
          );
          const nonOldSpillKits = hydrated.records.filter(
            (r) => r.inventoryData?.kind !== 'inventory_spill_kit'
          );
          hydrated.records = [...nonOldSpillKits, ...freshSpillKits];
          try {
            window.localStorage.setItem(JUN_2026_INV_MIGRATION_KEY, 'done');
          } catch {
            // ignore storage quota errors
          }
          persistStore(hydrated);
        }

        // One-time migration: keep only 2026+ incident records & clear initial dummy Komite K3 reports
        const INC_2026_P2K3_CLEAN_KEY = 'mhkn_hse_incidents2026_clean_p2k3_v1';
        let needsIncP2k3Migration = false;
        try {
          needsIncP2k3Migration =
            window.localStorage.getItem(INC_2026_P2K3_CLEAN_KEY) !== 'done';
        } catch {
          needsIncP2k3Migration = false;
        }
        if (needsIncP2k3Migration) {
          hydrated.incidents = hydrated.incidents.filter((inc) => {
            const dt = new Date(inc.occurredAt || inc.createdAt || '');
            return !Number.isNaN(dt.getTime()) && dt.getFullYear() >= 2026;
          });
          hydrated.records = hydrated.records.filter(
            (r) => r.moduleId !== 'k3_laporan_p2k3'
          );
          hydrated.notifications = hydrated.notifications.filter(
            (n) => n.id !== 'notif-002' && n.moduleId !== 'k3_laporan_p2k3'
          );
          try {
            window.localStorage.setItem(INC_2026_P2K3_CLEAN_KEY, 'done');
          } catch {
            // ignore storage quota errors
          }
          persistStore(hydrated);
        }

        const expirySync = syncAparExpiryNotificationList(
          hydrated.aparUnits ?? [],
          hydrated.notifications
        );
        hydrated.notifications = expirySync.notifications;
        cachedStore = hydrated;
        return cachedStore;
      }
    }
  } catch {
    // Corrupted or unavailable localStorage falls back cleanly to fresh seed data
  }
  cachedStore = createFreshStore();
  persistStore(cachedStore);
  return cachedStore;
}

function persistStore(store: PersistedHseStore): void {
  cachedStore = store;
  try {
    window.localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Gracefully stay in-memory if browser storage quota is full (e.g. large photo uploads)
  }
}

function loadUsers(): SessionUser[] {
  if (cachedUsers) return cachedUsers;
  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SessionUser[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        let migrated = false;
        const cleaned = parsed.map((u) => {
          if (u.avatarUrl === '/assets/logo-k3-transparent.png') {
            migrated = true;
            const { avatarUrl: _removed, ...rest } = u;
            return rest;
          }
          return u;
        });
        cachedUsers = cleaned;
        if (migrated) {
          persistUsers(cleaned);
        }
        return cachedUsers;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  cachedUsers = DEFAULT_USERS.map((u) => ({ ...u }));
  persistUsers(cachedUsers);
  return cachedUsers;
}

function persistUsers(users: SessionUser[]): void {
  cachedUsers = users;
  try {
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore quota errors
  }
}

function ensureBinaryFilesLoaded(): void {
  if (binaryFilesLoaded) return;
  binaryFilesLoaded = true;
  try {
    const raw = window.localStorage.getItem(FILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, StoredBinaryFile>;
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          if (val && typeof val.base64Data === 'string') {
            memoryBinaryFiles.set(key, val);
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function saveBinaryFile(key: string, file: StoredBinaryFile): void {
  ensureBinaryFilesLoaded();
  memoryBinaryFiles.set(key, file);
  let persistedCurrentFile = false;
  let skippedAnyFile = false;
  try {
    const record: Record<string, StoredBinaryFile> = {};
    let totalBytes = 0;
    for (const [k, v] of memoryBinaryFiles.entries()) {
      const approxLen = v.base64Data.length;
      if (totalBytes + approxLen <= MAX_PERSISTED_FILES_BYTES) {
        record[k] = v;
        totalBytes += approxLen;
        if (k === key) persistedCurrentFile = true;
      } else {
        skippedAnyFile = true;
      }
    }
    window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(record));
  } catch {
    skippedAnyFile = true;
  }
  if (!persistedCurrentFile || skippedAnyFile) {
    try {
      window.dispatchEvent(
        new CustomEvent('mhkn:storage-warning', {
          detail: {
            message:
              'Sebagian foto atau berkas hanya tersimpan pada sesi ini karena batas penyimpanan lokal tercapai. Unduh cadangan data lokal agar berkas tidak hilang setelah halaman dimuat ulang.',
          },
        })
      );
    } catch {
      // Abaikan bila peristiwa peringatan tidak dapat dikirim.
    }
  }
}

function getBinaryFile(key: string): StoredBinaryFile | undefined {
  ensureBinaryFilesLoaded();
  return memoryBinaryFiles.get(key);
}

function deleteBinaryFile(key: string): void {
  ensureBinaryFilesLoaded();
  memoryBinaryFiles.delete(key);
  try {
    const record: Record<string, StoredBinaryFile> = {};
    for (const [k, v] of memoryBinaryFiles.entries()) {
      record[k] = v;
    }
    window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore
  }
}

function decodeBase64ToBytes(base64Input: string): Uint8Array {
  const cleaned = base64Input.includes(',') ? base64Input.split(',')[1] || '' : base64Input;
  const binaryString = window.atob(cleaned.replace(/\s+/g, ''));
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function getPrimaryAdminUser(): SessionUser {
  const users = loadUsers();
  return users.find((u) => u.id === 'admin-01') || users.find((u) => u.role === 'ADMIN') || users[0];
}

export function enterLocalSession(): { token: string; user: SessionUser } {
  const users = loadUsers();
  const primary = getPrimaryAdminUser();
  const now = new Date().toISOString();
  const updatedUser: SessionUser = { ...primary, lastLoginAt: now };
  const nextUsers = users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
  persistUsers(nextUsers);
  return {
    token: `local-mhkn-session-${updatedUser.id}`,
    user: updatedUser,
  };
}

export function getLocalStoreSnapshot(): BootstrapPayload {
  const store = loadStore();
  return {
    records: store.records,
    incidents: store.incidents,
    notifications: store.notifications,
    aparUnits: store.aparUnits,
    aparSpareUnits: store.aparSpareUnits,
    hydrantUnits: store.hydrantUnits,
    sumatoUnits: store.sumatoUnits,
    kotakK3Units: store.kotakK3Units,
    kotakP3kUnits: store.kotakP3kUnits,
    eyeWashUnits: store.eyeWashUnits,
    fireDrillReports: store.fireDrillReports,
    evacuationEquipment: store.evacuationEquipment,
    apdInventory: store.apdInventory,
    apdUsages: store.apdUsages,
    domesticWaste: store.domesticWaste,
    b3WasteLogbook: store.b3WasteLogbook,
    tenants: store.tenants,
    archiveFolders: store.archiveFolders,
    archiveDocuments: store.archiveDocuments,
    archiveFolderAssignments: store.archiveFolderAssignments,
    customLogoUrl: store.customLogoUrl ?? null,
    workAccidentWorkersByYear: normalizeWorkersByYear(
      store.workAccidentWorkersByYear
    ),
    monthlyChecklistCorrections: normalizeMonthlyCorrections(
      store.monthlyChecklistCorrections
    ),
    checklistVerifications: store.checklistVerifications ?? {},
    dataVerifications: store.dataVerifications ?? {},
  };
}


/**
 * Unit checklist per tahun: bila inspeksi disimpan untuk tahun berbeda dari
 * tahun unit, cari salinan unit (nomor sama) untuk tahun itu atau buat baru,
 * agar data tahun 2027+ tidak menimpa/menampilkan data 2026.
 */
function resolveYearUnitIndex<T extends { id: string; nomor: string; year: number; inspections?: unknown; updatedAt: string }>(
  list: T[],
  idx: number,
  requestedYear: number,
  idPrefix: string,
  now: string
): { list: T[]; idx: number } {
  const base = list[idx];
  if (!requestedYear || requestedYear === base.year) return { list, idx };
  const existingIdx = list.findIndex((u) => u.nomor === base.nomor && u.year === requestedYear);
  if (existingIdx >= 0) return { list, idx: existingIdx };
  const copy: T = {
    ...base,
    id: generateId(idPrefix),
    year: requestedYear,
    inspections: {},
    updatedAt: now,
  };
  return { list: [...list, copy], idx: list.length };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body) return {};
  if (typeof init.body === 'string') {
    try {
      const parsed = JSON.parse(init.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

function getNextCode(
  store: PersistedHseStore,
  counterKey: string,
  prefix: string,
  existingCodes: string[],
  padLength = 3
): string {
  const counters = store.docSequenceCounters ?? (store.docSequenceCounters = {});
  return allocateNextDocumentCode(counters, counterKey, prefix, existingCodes, padLength);
}

function buildLocalPdcaDraft(
  incident: IncidentReport,
  evidenceImages: Array<{ caption?: string; fileName?: string }>
): { plan: string; doAction: string; checkEvaluation: string; actionFollowUp: string } {
  const type = resolveIncidentType(incident);
  const typeLabel =
    type === 'tertusuk_jarum'
      ? 'Insiden Tertusuk Jarum / Benda Tajam (Needlestick Injury)'
      : type === 'tumpahan_b3'
        ? 'Insiden Tumpahan / Paparan Bahan Berbahaya & Beracun (B3)'
        : 'Insiden HSE — Keselamatan & Kesehatan Kerja';
  const evidenceCaptions = evidenceImages
    .map((e) => (e.caption || e.fileName || '').trim())
    .filter(Boolean);
  const evidenceSentence =
    evidenceCaptions.length > 0
      ? ` Hasil penelaahan ${evidenceCaptions.length} dokumentasi bukti (${evidenceCaptions.join(', ')}) menunjukkan perlunya penegakan kontrol keselamatan langsung di area kejadian.`
      : '';

  const plan =
    `Analisis Akar Masalah & Rencana Perbaikan (${typeLabel} - ${incident.code}):\n` +
    `• Lokasi & Unit: ${incident.location} (${incident.unitPelapor}), tingkat keparahan ${incident.severity}.\n` +
    `• Ringkasan temuan: ${incident.description || incident.title}.${evidenceSentence}\n` +
    `• Rencana korektif: Menyusun ulang langkah kerja aman (SOP), memastikan ketersediaan APD & sarana pengaman standar, serta menetapkan target evaluasi bersama Unit HSE, PPI, dan QRM.`;

  const doAction =
    `Tindakan Korektif & Implementasi Lapangan:\n` +
    `• Penanganan awal yang telah dilakukan: ${incident.immediateAction || 'Pengamanan area kejadian dan pemeriksaan kondisi staf terdampak'}.\n` +
    (type === 'tertusuk_jarum'
      ? '• Melakukan re-edukasi larangan recapping jarum, penempatan safety box < 3/4 penuh pada titik tindakan, serta pemantauan pemeriksaan darah berkala staf terdampak sesuai protokol PPI.\n'
      : type === 'tumpahan_b3'
        ? '• Melakukan dekontaminasi area dengan Spill Kit B3 standar, pengecekan kelengkapan SDS/MSDS serta wadah sekunder (secondary containment), dan briefing penggunaan APD kimia.\n'
        : '• Melakukan pengendalian bahaya fisik/ergonomi di lokasi kejadian, penandaan rambu peringatan bahaya, serta safety briefing kepada seluruh shift unit terkait.\n') +
    `• Koordinasi lintas unit antara Unit HSE, kepala ruangan ${incident.unitPelapor}, dan FMSGA untuk perbaikan kondisi tidak aman.`;

  const checkEvaluation =
    `Evaluasi & Verifikasi Efektivitas (Check):\n` +
    `• Melakukan inspeksi ulang (post-incident spot check) di ${incident.location} dalam 7 dan 30 hari pascakejadian untuk memastikan kepatuhan SOP & ketersediaan APD/sarana pengaman.\n` +
    `• Memantau indikator nihil kejadian berulang (zero recurrence) pada shift kerja berikutnya serta memverifikasi kelengkapan dokumentasi tindak lanjut bersama PPI & QRM.`;

  const actionFollowUp =
    `Standardisasi & Tindak Lanjut Berkelanjutan (Action):\n` +
    `• Membakukan hasil perbaikan ke dalam checklist inspeksi rutin unit ${incident.unitPelapor} dan materi sosialisasi safety moment bulanan MHKN.\n` +
    `• Melaporkan penutupan investigasi kepada Human Capital untuk arsip kepegawaian, pemantauan kesehatan kerja lanjutan, dan tinjauan P2K3 (Komite K3).`;

  return { plan, doAction, checkEvaluation, actionFollowUp };
}

function syncIncidentOverallStatus(incident: IncidentReport): IncidentReport {
  const stage = incident.workflowStage;
  let overallStatus = incident.overallStatus;
  if (stage === 'selesai_verifikasi_hc') {
    overallStatus = 'Terverifikasi Lengkap';
  } else if (stage === 'sedang_investigasi' || stage === 'laporan_investigasi_dibuat') {
    overallStatus = 'Dalam Investigasi';
  } else {
    const allVerified =
      incident.verifications.length > 0 &&
      incident.verifications.every((v) => v.status === 'Terverifikasi');
    overallStatus = allVerified ? 'Terverifikasi Lengkap' : incident.overallStatus;
  }
  return { ...incident, overallStatus };
}


/**
 * Penegakan ruang lingkup akun pada jalur data (login 2026-12-28).
 * Mengembalikan pesan penolakan bila peran sesi aktif tidak boleh
 * melakukan mutasi ini, atau null bila boleh. GET tidak dibatasi di
 * sini (data awal sudah disaring per peran pada bootstrap).
 */
function authorizeMutation(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): string | null {
  if (method === 'GET') return null;
  const session = getCurrentSession();
  const role: AccessRole | null = session?.accessRole ?? null;
  if (isFullAccess(role)) return null;
  const deny = (what: string) =>
    `Akun ${session?.name || 'tamu'} tidak berhak ${what}. Hubungi Unit HSE bila perlu.`;

  // Tamu tanpa login: hanya mengajukan tiga jalur resmi.
  if (!role || role === 'tamu') {
    const target = session?.guestTarget;
    if (pathname === '/api/incidents' && method === 'POST' && target === 'insiden') {
      const nama = String(body.reporterName || '').trim();
      const unit = String(body.unitPelapor || '').trim();
      if (!nama || nama.toLowerCase() === 'tamu' || !unit || unit === 'Tamu (tanpa login)') {
        return 'Nama pelapor dan unit wajib diisi.';
      }
      return null;
    }
    if (pathname === '/api/records' && method === 'POST') {
      const rec = body as Partial<HseRecord>;
      if (target === 'peminjaman' && isPeminjamanRecord(rec)) return null;
      if (target === 'izin_kerja' && isWorkPermitRecord(rec)) return null;
    }
    if (pathname === '/api/notifications/read') return null;
    return deny('mengubah data. Masuk dengan akun untuk mengisi data');
  }

  if (pathname === '/api/notifications/read') return null;
  // Profil sendiri hanya akun pengisi; peran lihat-saja (FMSGA/HC/
  // QR/PPI) tidak input/edit apa pun di luar pengecualiannya.
  if (pathname === '/api/profile') {
    return role === 'security' || role === 'pestcontrol' || role === 'cleaning'
      ? null
      : deny('mengedit profil/data (hanya lihat)');
  }

  // FMSGA (Kadept): lihat semua, tidak input/edit. Pengecualian
  // wajib (temuan uji interaksi 2026-12-29): tanda tangan verifikasi
  // antrean tahap Kadept (rantai checklist Security -> Unit Head ->
  // Kadept). Dokumen ekspor antrean ditandatangani di penyimpanan
  // antrean (antreanSheets), bukan jalur API ini.
  if (role === 'fmsga') {
    if (
      pathname === '/api/checklist-verifications' &&
      method === 'POST' &&
      body.signStage === 'kadept'
    ) {
      return null;
    }
    // Persetujuan tahap FMS izin kerja (2026-12-29): akun fmsga
    // (Kadept FMSGA) menyetujui/menolak tahap FMS karena akun FMS
    // belum dibuat. Hanya mutasi alur izin yang sedang menunggu
    // FMS (termasuk perpanjangan menunggu FMS); isi izin tidak
    // boleh diubah lewat jalur ini.
    const wpMatch = pathname.match(/^\/api\/records\/([^/]+)$/);
    if (wpMatch && method === 'PATCH') {
      const existing = store.records.find((r) => r.id === decodeURIComponent(wpMatch[1]));
      const keys = Object.keys(body).filter((k) => body[k] !== undefined);
      const flowOnly = keys.every((k) =>
        ['workPermitFormData', 'status', 'date', 'dueDate'].includes(k)
      );
      const flow = existing?.workPermitFormData?.flow;
      const menungguFms =
        flow?.stage === 'menunggu-fms' ||
        flow?.perpanjanganMenunggu?.stage === 'menunggu-fms';
      if (existing && isWorkPermitRecord(existing) && flowOnly && menungguFms) return null;
    }
    return deny('input/edit data (hanya lihat, kecuali tanda tangan verifikasi antrean & persetujuan tahap FMS izin kerja)');
  }

  const recordIdMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  const existingRecord = recordIdMatch
    ? store.records.find((r) => r.id === decodeURIComponent(recordIdMatch[1]))
    : undefined;
  const incidentIdMatch = pathname.match(/^\/api\/incidents\/([^/]+)(?:\/([a-z-]+))?$/);
  const existingIncident = incidentIdMatch
    ? store.incidents.find((i) => i.id === decodeURIComponent(incidentIdMatch[1]))
    : undefined;

  if (role === 'hc') {
    // Catatan pada Komite K3 / pelatihan / simulasi bencana.
    if (pathname === '/api/records' && method === 'POST') {
      return deny('menambah data (hanya catatan & verifikasi Komite K3)');
    }
    if (recordIdMatch && existingRecord && isHcNoteRecord(existingRecord)) {
      if (recordIdMatch[2] === '/verify') {
        // Verifikasi Komite K3 tahap HC (termasuk catatan perbaikan).
        if (existingRecord.moduleId === 'k3_laporan_p2k3') return null;
        return deny('memverifikasi data ini');
      }
      const keys = Object.keys(body).filter((k) => body[k] !== undefined);
      const noteOnly = keys.every((k) => k === 'notes' || k === 'verificationNote');
      if (noteOnly) return null;
      return deny('mengedit isi data (hanya catatan)');
    }
    // Catatan laporan simulasi kebakaran (fire drill).
    if (/^\/api\/fire-drill\/[^/]+$/.test(pathname) && method === 'PATCH') {
      const keys = Object.keys(body).filter((k) => body[k] !== undefined);
      if (keys.every((k) => ['evaluasi', 'rekomendasi', 'ringkasan'].includes(k))) return null;
      return deny('mengedit laporan simulasi (hanya catatan evaluasi)');
    }
    // Catatan verifikasi insiden unit HC.
    if (incidentIdMatch && incidentIdMatch[2] === 'verify' && body.unit === 'Human Capital') {
      return null;
    }
    return deny('input/edit data (hanya lihat, ekspor, catatan & verifikasi Komite K3)');
  }

  if (role === 'qr' || role === 'ppi') {
    const unitName = role === 'qr' ? 'QR' : 'PPI';
    if (pathname === '/api/incidents' && method === 'POST') {
      if (body.incidentType === 'tertusuk_jarum') return null;
      return deny('menginput insiden selain Tertusuk Jarum');
    }
    if (incidentIdMatch && existingIncident) {
      const action = incidentIdMatch[2];
      if (existingIncident.incidentType === 'tertusuk_jarum') {
        if (action === 'verify' && body.unit === unitName) return null; // catatan unit sendiri
        if (action === 'blood-check') return null; // monitoring cek darah 3 bulanan maks 3x
        if (action === 'investigation-finding') return null; // temuan unit pada tertusuk jarum
        if (!action && method !== 'DELETE') {
          if (body.incidentType && body.incidentType !== 'tertusuk_jarum') {
            return deny('mengubah jenis insiden menjadi selain Tertusuk Jarum');
          }
          return null;
        }
      }
      return deny('mengedit insiden selain Tertusuk Jarum');
    }
    // Catatan QR/PPI hanya pada Insiden Tertusuk Jarum di atas;
    // record modul lain tidak boleh diubah sama sekali.
    return deny('input/edit data selain Insiden Tertusuk Jarum & catatannya');
  }

  if (role === 'security') {
    const checklistUnitPath =
      /^\/api\/(apar|apar-spare|hydrant|kotak-k3|kotak-p3k|eye-wash|sumato|evacuation-equipment)(\/|$)/.test(
        pathname
      );
    // Mengisi checklist unit boleh; menambah/menghapus unit data
    // induk dan impor bukan hak Security.
    const unitCollectionPath =
      /^\/api\/(apar|apar-spare|hydrant|kotak-k3|kotak-p3k|eye-wash|sumato|evacuation-equipment)$/.test(
        pathname
      );
    if (unitCollectionPath && method === 'POST') {
      return deny('menambah unit data induk (hanya mengisi checklist)');
    }
    if (checklistUnitPath && method === 'DELETE') {
      return deny('menghapus unit checklist');
    }
    if (checklistUnitPath && !pathname.endsWith('/import')) return null;
    if (pathname === '/api/tenants' || pathname.startsWith('/api/tenants/')) return null;
    if (pathname === '/api/records' && method === 'POST') {
      if (isChecklistRecord(body as Partial<HseRecord> & Pick<HseRecord, 'moduleId' | 'subCategory'>)) return null;
      // Izin Kerja (2026-12-29): Security melihat pengajuan, input,
      // dan menyetujui bertanda tangan tahap Security.
      if (isWorkPermitRecord(body as Partial<HseRecord>)) return null;
      return deny('menginput data selain checklist & izin kerja');
    }
    if (recordIdMatch && existingRecord) {
      if (recordIdMatch[2] === '/verify') return deny('memverifikasi checklist (tugas Unit Head/Kadept)');
      if (isWorkPermitRecord(existingRecord)) {
        if (method === 'DELETE') return deny('menghapus izin kerja');
        return null;
      }
      if (isChecklistRecord(existingRecord)) return null;
      return deny('mengedit data selain checklist & izin kerja');
    }
    return deny('mengakses bagian selain checklist & izin kerja');
  }

  if (role === 'pestcontrol') {
    if (pathname === '/api/records' && method === 'POST') {
      if (body.moduleId === 'ling_pest_control') return null;
      return deny('menginput data selain Pest Control');
    }
    if (recordIdMatch && existingRecord) {
      if (recordIdMatch[2] === '/verify') return deny('memverifikasi data');
      if (existingRecord.moduleId === 'ling_pest_control') return null;
      return deny('mengedit data selain Pest Control');
    }
    return deny('mengakses bagian selain Pest Control');
  }

  if (role === 'cleaning') {
    if (pathname === '/api/domestic-waste' && method === 'POST') return null;
    if (pathname === '/api/b3-waste' && method === 'POST') return null;
    // Form modul Limbah B3 (Pemantauan/Checklist) dan Sampah
    // Domestik berbasis record: input cleaning pada kedua modul
    // itu adalah ruang lingkupnya (temuan uji interaksi
    // 2026-12-29: Input Limbah B3 ditolak pesan hak akses).
    if (pathname === '/api/records' && method === 'POST') {
      if (body.moduleId === 'ling_limbah_b3' || body.moduleId === 'ling_sampah_domestik') {
        return null;
      }
      return deny('menginput data selain Limbah Domestik & B3');
    }
    if (recordIdMatch && existingRecord && method === 'PATCH' && !recordIdMatch[2]) {
      // Edit hanya input sendiri pada modul domestik/B3.
      if (
        (existingRecord.moduleId === 'ling_limbah_b3' ||
          existingRecord.moduleId === 'ling_sampah_domestik') &&
        existingRecord.createdByUsername === 'cleaning'
      ) {
        return null;
      }
      return deny('mengedit input yang bukan input sendiri');
    }
    const wasteMatch = pathname.match(/^\/api\/(domestic-waste|b3-waste)\/([^/]+)$/);
    if (wasteMatch && method === 'PATCH') {
      const list =
        wasteMatch[1] === 'domestic-waste' ? store.domesticWaste ?? [] : store.b3WasteLogbook ?? [];
      const entry = list.find((e) => e.id === decodeURIComponent(wasteMatch[2]));
      if (entry && entry.createdByUsername === 'cleaning') return null;
      return deny('mengedit input yang bukan input sendiri');
    }
    return deny('mengakses bagian selain input Limbah Domestik & B3');
  }

  return deny('mengubah data');
}

async function handleLocalApiRequestInner(
  inputUrl: string,
  init?: RequestInit
): Promise<Response> {
  const urlObj = new URL(inputUrl, window.location.origin);
  const pathname = urlObj.pathname;
  const method = (init?.method || 'GET').toUpperCase();
  const body = parseBody(init);
  const store = loadStore();
  const session = getCurrentSession();
  const actor = session ? userForSession(session) : getPrimaryAdminUser();
  const now = new Date().toISOString();

  // 0. RUANG LINGKUP AKUN: mutasi di luar hak peran ditolak di jalur
  // data, bukan hanya disembunyikan tombolnya.
  const denial = authorizeMutation(pathname, method, body, store);
  if (denial) {
    return jsonResponse({ error: denial }, 403);
  }

  // 1. BOOTSTRAP (data disaring sesuai ruang lingkup peran)
  if (pathname === '/api/bootstrap' && method === 'GET') {
    return jsonResponse(
      filterBootstrapForRole(getLocalStoreSnapshot(), session?.accessRole ?? null, session?.guestTarget)
    );
  }

  // 2. AUTH: masuk wajib username + kata sandi akun resmi.
  if (pathname === '/api/auth/enter' && method === 'POST') {
    const account = await verifyAccountPassword(
      String(body.username || ''),
      String(body.password || '')
    );
    if (!account) {
      return jsonResponse({ error: 'Username atau kata sandi salah.' }, 401);
    }
    return jsonResponse({ user: userForSession({
      username: account.username,
      accessRole: account.accessRole,
      name: account.name,
      loginAt: now,
    }) });
  }
  if (pathname === '/api/auth/status' && method === 'GET') {
    return jsonResponse({ authenticated: Boolean(session), user: session ? actor : null });
  }

  // 3. PROFILE UPDATE
  if (pathname === '/api/profile' && method === 'PATCH') {
    const users = loadUsers();
    const target = users.find((u) => u.id === actor.id) || users[0];
    const updated: SessionUser = {
      ...target,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : target.name,
      department:
        typeof body.department === 'string' && body.department.trim()
          ? body.department.trim()
          : target.department,
      employeeCode:
        typeof body.employeeCode === 'string' && body.employeeCode.trim()
          ? body.employeeCode.trim()
          : target.employeeCode,
      avatarUrl:
        body.avatarUrl === null
          ? undefined
          : typeof body.avatarUrl === 'string'
            ? body.avatarUrl
            : target.avatarUrl,
    };
    persistUsers(users.map((u) => (u.id === updated.id ? updated : u)));
    return jsonResponse({ user: updated });
  }

  // 4. SETTINGS LOGO
  if (pathname === '/api/settings/logo' && method === 'POST') {
    const nextLogo =
      body.logoUrl === null || body.logoUrl === ''
        ? null
        : typeof body.logoUrl === 'string'
          ? body.logoUrl
          : store.customLogoUrl ?? null;
    store.customLogoUrl = nextLogo;
    persistStore(store);
    return jsonResponse({ customLogoUrl: store.customLogoUrl });
  }

  // 4b. WORK ACCIDENT WORKERS PER MONTH (basis statistik kecelakaan kerja)
  if (pathname === '/api/work-accident/workers' && method === 'GET') {
    const workersByYear = normalizeWorkersByYear(store.workAccidentWorkersByYear);
    const yearParam = Number(urlObj.searchParams.get('year'));
    if (isValidWorkAccidentYear(yearParam)) {
      const workersByMonth = normalizeWorkersByMonth(workersByYear[String(yearParam)]);
      return jsonResponse({
        year: yearParam,
        workersByMonth,
        totalWorkers: averageWorkers(workersByMonth),
        workersByYear,
      });
    }
    return jsonResponse({ workersByYear });
  }
  if (pathname === '/api/work-accident/workers' && method === 'DELETE') {
    const year = Number(urlObj.searchParams.get('year') ?? body.year);
    if (!isValidWorkAccidentYear(year)) {
      return jsonResponse({ error: 'Tahun tidak valid.' }, 400);
    }
    const workersByYear = normalizeWorkersByYear(store.workAccidentWorkersByYear);
    delete workersByYear[String(year)];
    store.workAccidentWorkersByYear = workersByYear;
    persistStore(store);
    return jsonResponse({
      year,
      deleted: true,
      workersByMonth: normalizeWorkersByMonth(undefined),
      workersByYear,
      notification: `Pengaturan jumlah pekerja Tahun ${year} dihapus.`,
    });
  }
  if (
    pathname === '/api/work-accident/workers/month' &&
    (method === 'PUT' || method === 'POST')
  ) {
    const year = Number(body.year);
    const monthIndex = Number(body.monthIndex);
    const workers = Number(body.workers);
    if (!isValidWorkAccidentYear(year)) {
      return jsonResponse({ error: 'Tahun tidak valid.' }, 400);
    }
    if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
      return jsonResponse({ error: 'Bulan harus bilangan bulat 0 sampai 11.' }, 400);
    }
    if (!isValidWorkersCount(workers)) {
      return jsonResponse(
        { error: 'Jumlah pekerja harus bilangan bulat minimal 1.' },
        400
      );
    }
    const workersByYear = normalizeWorkersByYear(store.workAccidentWorkersByYear);
    const workersByMonth = normalizeWorkersByMonth(workersByYear[String(year)]);
    workersByMonth[monthIndex] = workers;
    workersByYear[String(year)] = workersByMonth;
    store.workAccidentWorkersByYear = workersByYear;
    persistStore(store);
    return jsonResponse({
      year,
      monthIndex,
      workers,
      workersByMonth,
      totalWorkers: averageWorkers(workersByMonth),
      workersByYear,
    });
  }
  if (
    pathname === '/api/work-accident/workers' &&
    (method === 'PUT' || method === 'POST')
  ) {
    const year = Number(body.year);
    if (!isValidWorkAccidentYear(year)) {
      return jsonResponse({ error: 'Tahun tidak valid.' }, 400);
    }
    if (!Array.isArray(body.workersByMonth) || body.workersByMonth.length !== 12) {
      return jsonResponse(
        { error: 'Jumlah pekerja harus berisi 12 angka (Januari–Desember).' },
        400
      );
    }
    const rawMonths = body.workersByMonth as unknown[];
    if (!rawMonths.every((n) => isValidWorkersCount(Number(n)))) {
      return jsonResponse(
        { error: 'Jumlah pekerja harus bilangan bulat minimal 1.' },
        400
      );
    }
    const workersByYear = normalizeWorkersByYear(store.workAccidentWorkersByYear);
    const workersByMonth = normalizeWorkersByMonth(rawMonths.map((n) => Number(n)));
    workersByYear[String(year)] = workersByMonth;
    store.workAccidentWorkersByYear = workersByYear;
    persistStore(store);
    return jsonResponse({
      year,
      workersByMonth,
      totalWorkers: averageWorkers(workersByMonth),
      workersByYear,
    });
  }

  // 4c. MONTHLY CHECKLIST ADMIN CORRECTIONS (jejak koreksi ceklis terkunci)
  if (pathname === '/api/monthly-corrections' && method === 'GET') {
    return jsonResponse({
      monthlyChecklistCorrections: normalizeMonthlyCorrections(
        store.monthlyChecklistCorrections
      ),
    });
  }
  if (pathname === '/api/monthly-corrections' && method === 'POST') {
    const formId = body.formId;
    const year = Number(body.year);
    const monthIndex = Number(body.monthIndex);
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!isMonthlyCorrectionFormId(formId) && formId !== 'tangga-darurat') {
      return jsonResponse({ error: 'Formulir ceklis tidak dikenal.' }, 400);
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return jsonResponse({ error: 'Tahun periode tidak valid.' }, 400);
    }
    if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
      return jsonResponse({ error: 'Bulan periode harus bilangan bulat 0 sampai 11.' }, 400);
    }
    if (!reason) {
      return jsonResponse({ error: 'Alasan koreksi wajib diisi.' }, 400);
    }
    const lock = getMonthlyPeriodLockState(year, monthIndex);
    if (lock.reason === 'future') {
      return jsonResponse(
        { error: 'Periode masa depan belum terjadi dan tidak dapat dikoreksi.' },
        400
      );
    }
    if (!lock.locked) {
      return jsonResponse(
        { error: 'Periode ini tidak terkunci; koreksi Admin HSE tidak diperlukan.' },
        400
      );
    }
    const corrections = normalizeMonthlyCorrections(store.monthlyChecklistCorrections);
    const key = monthlyCorrectionKey(formId, year, monthIndex);
    const entry = { reason: reason.slice(0, 1000), correctedAt: now, correctedBy: actor.name };
    const entries = [...(corrections[key] ?? []), entry];
    corrections[key] = entries;
    store.monthlyChecklistCorrections = corrections;
    persistStore(store);
    return jsonResponse(
      { entry, entries, monthlyChecklistCorrections: corrections },
      201
    );
  }

  if (pathname === '/api/checklist-verifications' && method === 'GET') {
    return jsonResponse({ checklistVerifications: store.checklistVerifications ?? {} });
  }
  if (pathname === '/api/checklist-verifications' && method === 'POST') {
    const formId = body.formId;
    const year = Number(body.year);
    const monthIndex = Number(body.monthIndex);
    if (!isMonthlyCorrectionFormId(formId)) {
      return jsonResponse({ error: 'Formulir ceklis tidak dikenal.' }, 400);
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return jsonResponse({ error: 'Tahun periode tidak valid.' }, 400);
    }
    if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
      return jsonResponse({ error: 'Bulan periode harus bilangan bulat 0 sampai 11.' }, 400);
    }
    if (actor.role !== 'ADMIN' && actor.role !== 'VERIFIKATOR') {
      return jsonResponse(
        { error: 'Hanya HSE (Admin/Verifikator) yang dapat memverifikasi periode checklist.' },
        403
      );
    }
    // Periode harus selesai: seluruh unit (per nomor unik) tahun tersebut terisi.
    const monthKeys = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const unitsByForm: Record<string, Array<{ nomor: string; year: number; inspections?: Record<string, unknown> }>> = {
      apar: store.aparUnits ?? [],
      hydrant: store.hydrantUnits ?? [],
      'kotak-p3k': store.kotakP3kUnits ?? [],
      'kotak-k3': store.kotakK3Units ?? [],
    };
    // Emergency Call Lift (4 unit) dan Tangga Darurat (2 unit)
    // kemajuannya dari record periode, bukan daftar unit bulanan.
    if (formId === 'emergency-call-lift' || formId === 'tangga-darurat') {
      const periode = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
      const filledUnitIds = new Set(
        (store.records ?? [])
          .filter((r) =>
            formId === 'emergency-call-lift'
              ? r.emergencyCallLiftData?.periode === periode
              : r.tanggaDaruratData?.tanggalInspeksi?.startsWith(periode)
          )
          .map((r) =>
            formId === 'emergency-call-lift'
              ? r.emergencyCallLiftData?.unitId
              : r.tanggaDaruratData?.unitId
          )
      );
      const totalUnits = formId === 'emergency-call-lift' ? 4 : 2;
      if (filledUnitIds.size < totalUnits) {
        return jsonResponse(
          {
            error: `Periode belum selesai: ${filledUnitIds.size} dari ${totalUnits} unit terisi. Verifikasi tersedia setelah seluruh unit periode ini terisi.`,
          },
          400
        );
      }
    }
    const units = unitsByForm[formId] ?? [];
    const byNomor = new Map<string, typeof units>();
    for (const u of units) {
      const list = byNomor.get(u.nomor) ?? [];
      list.push(u);
      byNomor.set(u.nomor, list);
    }
    let filledCount = 0;
    for (const siblings of byNomor.values()) {
      const yearUnit = siblings.find((u) => u.year === year);
      const entry = yearUnit?.inspections?.[monthKeys[monthIndex]];
      if (entry && typeof entry === 'object' && Object.keys(entry as object).length > 0) {
        filledCount += 1;
      }
    }
    if (
      formId !== 'emergency-call-lift' &&
      formId !== 'tangga-darurat' &&
      (byNomor.size === 0 || filledCount < byNomor.size)
    ) {
      return jsonResponse(
        {
          error: `Periode belum selesai: ${filledCount} dari ${byNomor.size} unit terisi. Verifikasi tersedia setelah seluruh unit periode ini terisi.`,
        },
        400
      );
    }
    const key = monthlyCorrectionKey(formId, year, monthIndex);
    const existingVerification = store.checklistVerifications?.[key];
    // Alur penandatanganan ceklis: selesai -> Unit Head -> Kadept.
    // Tahap kadept hanya diterima sesudah Unit Head tanda tangan.
    const signStage = body.signStage === 'kadept' ? 'kadept' : 'unitHead';
    const signerName =
      typeof body.signerName === 'string' && body.signerName.trim()
        ? body.signerName.trim().slice(0, 120)
        : signStage === 'kadept'
          ? 'Suwari'
          : 'Dedi Handoko';
    const signEntry = {
      name: signerName,
      title: signStage === 'kadept' ? 'Kadept FMSGA' : 'Unit Head HSE',
      signatureDataUrl:
        typeof body.signatureDataUrl === 'string' && body.signatureDataUrl
          ? body.signatureDataUrl
          : undefined,
      signedAt: now,
    };
    if (signStage === 'kadept' && !existingVerification?.unitHead && !existingVerification?.verifiedBy) {
      return jsonResponse(
        { error: 'Ceklis harus ditandatangani Unit Head terlebih dahulu sebelum ke Kadept.' },
        400
      );
    }
    const verification = {
      ...(existingVerification ?? {}),
      verifiedBy: existingVerification?.verifiedBy ?? actor.name,
      verifiedAt: existingVerification?.verifiedAt ?? now,
      note:
        typeof body.note === 'string' && body.note.trim()
          ? body.note.trim().slice(0, 2000)
          : existingVerification?.note,
      photoDataUrl:
        typeof body.photoDataUrl === 'string'
          ? body.photoDataUrl
          : existingVerification?.photoDataUrl,
      photoName:
        typeof body.photoName === 'string'
          ? body.photoName.slice(0, 200)
          : existingVerification?.photoName,
      unitHead:
        signStage === 'unitHead'
          ? signEntry
          : existingVerification?.unitHead ??
            (existingVerification?.verifiedBy
              ? {
                  name: existingVerification.verifiedBy,
                  title: 'Unit Head HSE',
                  signedAt: existingVerification.verifiedAt,
                }
              : undefined),
      kadept: signStage === 'kadept' ? signEntry : existingVerification?.kadept,
    };
    store.checklistVerifications = { ...(store.checklistVerifications ?? {}), [key]: verification };
    persistStore(store);
    return jsonResponse({ verification, checklistVerifications: store.checklistVerifications }, 201);
  }

  // 4d. DATA VERIFICATIONS — verifikasi Unit Head HSE generik per (jenis data, id data).
  // Sesi Admin HSE lokal diperlakukan sebagai Unit Head HSE (mode lokal, tanpa
  // autentikasi nyata); verifikator lain (role VERIFIKATOR) juga diizinkan.
  if (pathname === '/api/data-verifications' && method === 'GET') {
    return jsonResponse({ dataVerifications: store.dataVerifications ?? {} });
  }
  if (pathname === '/api/data-verifications' && (method === 'POST' || method === 'DELETE')) {
    if (actor.role !== 'ADMIN' && actor.role !== 'VERIFIKATOR') {
      return jsonResponse(
        { error: 'Hanya Unit Head HSE (Admin/Verifikator) yang dapat memverifikasi data.' },
        403
      );
    }
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind.trim() : '';
    const dataId = typeof body.dataId === 'string' ? body.dataId.trim() : '';
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(dataKind)) {
      return jsonResponse({ error: 'Jenis data verifikasi tidak valid.' }, 400);
    }
    if (!dataId || dataId.length > 200) {
      return jsonResponse({ error: 'ID data verifikasi tidak valid.' }, 400);
    }
    const key = `${dataKind}:${dataId}`;
    const map = { ...(store.dataVerifications ?? {}) };
    if (method === 'DELETE') {
      delete map[key];
      store.dataVerifications = map;
      persistStore(store);
      return jsonResponse({ dataVerifications: map });
    }
    const verification = {
      dataKind,
      dataId,
      verifiedBy: actor.name,
      verifiedAt: now,
      note: typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 2000) : undefined,
    };
    map[key] = verification;
    store.dataVerifications = map;
    persistStore(store);
    return jsonResponse({ verification, dataVerifications: map }, 201);
  }

  // 4e. GANTI KATA SANDI AKUN (hanya Fabian & Unit HSE; hash saja
  // yang disimpan dan ikut tersinkron lewat kelompok Pengaturan).
  if (pathname === '/api/admin/password' && method === 'POST') {
    if (!isFullAccess(session?.accessRole)) {
      return jsonResponse(
        { error: 'Hanya Fabian & Unit HSE yang dapat mengganti kata sandi pengguna.' },
        403
      );
    }
    const result = await changeAccountPassword(
      String(body.username || ''),
      String(body.newPassword || '')
    );
    if (!result.ok) return jsonResponse({ error: result.error }, 400);
    return jsonResponse({ ok: true });
  }

  // 5. ADMIN USERS CRUD
  if (pathname === '/api/admin/users' && method === 'GET') {
    if (!isFullAccess(session?.accessRole)) {
      return jsonResponse({ error: 'Hanya Fabian & Unit HSE yang dapat mengelola akun.' }, 403);
    }
    return jsonResponse({ users: loadUsers() });
  }
  if (pathname === '/api/admin/users' && method === 'POST') {
    const users = loadUsers();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!name || !email) {
      return jsonResponse({ error: 'Nama dan email wajib diisi.' }, 400);
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return jsonResponse({ error: 'Email akun sudah terdaftar.' }, 409);
    }
    const role = (['ADMIN', 'VERIFIKATOR', 'USER'].includes(String(body.role))
      ? String(body.role)
      : 'USER') as UserRole;
    const newUser: SessionUser = {
      id: generateId('usr'),
      name,
      email,
      role,
      unit: role === 'VERIFIKATOR' ? ((body.unit as VerifikatorUnit) || 'Human Capital') : undefined,
      department: String(body.department || 'Unit Rumah Sakit MHKN').trim(),
      employeeCode: String(body.employeeCode || `MHKN-${users.length + 1}`).trim(),
      active: body.active !== false,
      createdAt: now,
    };
    persistUsers([...users, newUser]);
    return jsonResponse({ user: newUser }, 201);
  }
  const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (adminUserMatch) {
    const targetId = decodeURIComponent(adminUserMatch[1]);
    const users = loadUsers();
    const existing = users.find((u) => u.id === targetId);
    if (!existing) return jsonResponse({ error: 'Akun tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: SessionUser = {
        ...existing,
        name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
        email: typeof body.email === 'string' && body.email.trim() ? body.email.trim().toLowerCase() : existing.email,
        role: (['ADMIN', 'VERIFIKATOR', 'USER'].includes(String(body.role))
          ? String(body.role)
          : existing.role) as UserRole,
        unit:
          body.role === 'VERIFIKATOR'
            ? ((body.unit as VerifikatorUnit) || existing.unit || 'Human Capital')
            : body.role
              ? undefined
              : existing.unit,
        department:
          typeof body.department === 'string' && body.department.trim()
            ? body.department.trim()
            : existing.department,
        employeeCode:
          typeof body.employeeCode === 'string' && body.employeeCode.trim()
            ? body.employeeCode.trim()
            : existing.employeeCode,
        active: typeof body.active === 'boolean' ? body.active : existing.active,
      };
      persistUsers(users.map((u) => (u.id === targetId ? updated : u)));
      return jsonResponse({ user: updated });
    }
    if (method === 'DELETE') {
      if (targetId === actor.id) {
        return jsonResponse({ error: 'Akun aktif tidak dapat dihapus.' }, 400);
      }
      persistUsers(users.filter((u) => u.id !== targetId));
      return jsonResponse({ ok: true });
    }
  }

  // 6. AI PDCA GENERATOR (LOCAL CLIENT-SIDE ENGINE)
  if (pathname === '/api/ai/generate-pdca' && method === 'POST') {
    const incidentId = String(body.incidentId || '');
    const incident = store.incidents.find((i) => i.id === incidentId);
    if (!incident) return jsonResponse({ error: 'Laporan insiden tidak ditemukan.' }, 404);
    const evidenceImages = Array.isArray(body.evidenceImages)
      ? (body.evidenceImages as Array<{ caption?: string; fileName?: string }>)
      : [];
    const pdca = buildLocalPdcaDraft(incident, evidenceImages);
    return jsonResponse({ pdca, analyzedImagesCount: evidenceImages.length, source: 'local' });
  }

  // 7. INCIDENTS ROUTES
  if (pathname === '/api/incidents' && method === 'POST') {
    const incidentType = (body.incidentType as IncidentReportType) || 'umum';
    const year = new Date().getFullYear();
    // Nomor dokumen insiden per jenis per tahun (format lama sama).
    const incidentPattern = incidentDocumentPattern(incidentType, year);
    const counters = store.docSequenceCounters ?? (store.docSequenceCounters = {});
    // Lantai penghitung lama agar nomor tidak dipakai ulang.
    counters[incidentPattern.counterKey] = Math.max(
      counters[incidentPattern.counterKey] || 0,
      counters[`incident:${incidentType}:${year}`] || 0
    );
    const code = allocateDocumentNumber(
      counters,
      incidentPattern,
      store.incidents.map((i) => i.code)
    );
    const occurredAt = String(body.occurredAt || now);
    const defaultVerifications: UnitVerificationStatus[] = [
      { unit: 'Human Capital', status: 'Menunggu' },
      { unit: 'PPI', status: 'Menunggu' },
      { unit: 'QR', status: 'Menunggu' },
      { unit: 'Admin', status: 'Menunggu' },
    ];
    const newIncident: IncidentReport = {
      id: generateId('inc'),
      code,
      incidentType,
      workflowStage: 'belum_investigasi',
      title: String(body.title || 'Laporan Insiden HSE').trim(),
      reportTitle: typeof body.reportTitle === 'string' ? body.reportTitle : undefined,
      category: (body.category as IncidentReport['category']) || 'Kecelakaan Kerja',
      severity: (body.severity as RiskLevel) || 'Sedang',
      location: String(body.location || 'Area MHKN').trim(),
      unitPelapor: String(body.unitPelapor || actor.department).trim(),
      reporterName: String(body.reporterName || actor.name).trim(),
      reporterRole: String(body.reporterRole || actor.role).trim(),
      occurredAt,
      description: String(body.description || '').trim(),
      immediateAction: String(body.immediateAction || '').trim(),
      affectedPerson: typeof body.affectedPerson === 'string' ? body.affectedPerson : undefined,
      formData: body.formData as IncidentReport['formData'],
      b3FormData: body.b3FormData as IncidentReport['b3FormData'],
      bloodCheck:
        incidentType === 'tertusuk_jarum'
          ? (body.bloodCheck as NeedlestickBloodCheckData) || createDefaultBloodCheckData(occurredAt.slice(0, 10))
          : undefined,
      checklist: Array.isArray(body.checklist) ? (body.checklist as IncidentReport['checklist']) : [],
      verifications: defaultVerifications,
      overallStatus: 'Baru Masuk',
      sourceChannel:
        body.sourceChannel === 'Mobile Lapangan' ? 'Mobile Lapangan' : 'Web Portal',
      attachment: body.attachment as IncidentReport['attachment'],
      createdAt: now,
    };
    const notification: RealtimeNotification = {
      id: generateId('notif'),
      type: 'incident:created',
      title: `Laporan Insiden Baru (${code})`,
      message: `${newIncident.title} di ${newIncident.location} (${newIncident.severity}).`,
      severity: newIncident.severity,
      incidentId: newIncident.id,
      moduleId: 'k3_pelaporan_insiden',
      recipients: ['ADMIN', 'Human Capital', 'PPI', 'QR'],
      createdAt: now,
      readBy: [],
    };
    store.incidents = [newIncident, ...store.incidents];
    store.notifications = [notification, ...store.notifications];
    persistStore(store);
    return jsonResponse({ incident: newIncident, notification }, 201);
  }

  const incidentDeleteMatch = pathname.match(/^\/api\/incidents\/([^/]+)$/);
  if (incidentDeleteMatch && method === 'DELETE') {
    const incidentId = decodeURIComponent(incidentDeleteMatch[1]);
    const idx = store.incidents.findIndex((i) => i.id === incidentId);
    if (idx === -1) return jsonResponse({ error: 'Laporan insiden tidak ditemukan.' }, 404);
    const removed = store.incidents[idx];
    store.incidents = store.incidents.filter((i) => i.id !== incidentId);
    const notification: RealtimeNotification = {
      id: generateId('notif'),
      type: 'incident:verified',
      title: `Laporan Insiden Dihapus (${removed.code})`,
      message: `${removed.title} dihapus oleh ${actor.name}.`,
      severity: removed.severity,
      moduleId: 'k3_pelaporan_insiden',
      recipients: ['ADMIN'],
      createdAt: now,
      readBy: [actor.id],
    };
    store.notifications = [notification, ...store.notifications];
    persistStore(store);
    return jsonResponse({ ok: true, notification });
  }

  const incidentActionMatch = pathname.match(
    /^\/api\/incidents\/([^/]+)\/(verify|k3-start-investigation|investigation-deadline|investigation-finding|blood-check|investigation-report|hc-verify|signatures)$/
  );
  if (incidentActionMatch) {
    const incidentId = decodeURIComponent(incidentActionMatch[1]);
    const action = incidentActionMatch[2];
    const idx = store.incidents.findIndex((i) => i.id === incidentId);
    if (idx === -1) return jsonResponse({ error: 'Laporan insiden tidak ditemukan.' }, 404);
    let current = { ...store.incidents[idx] };

    if (action === 'verify' && method === 'PATCH') {
      const unit = body.unit as IncidentRecipientUnit;
      const status = body.status as 'Terverifikasi' | 'Perlu Revisi';
      const note = String(body.note || '').trim();
      const updatedVerifications = current.verifications.map((v) =>
        v.unit === unit
          ? { ...v, status, note, verifiedBy: actor.name, verifiedAt: now }
          : v
      );
      if (!updatedVerifications.some((v) => v.unit === unit)) {
        updatedVerifications.push({ unit, status, note, verifiedBy: actor.name, verifiedAt: now });
      }
      current = syncIncidentOverallStatus({ ...current, verifications: updatedVerifications });
      store.incidents[idx] = current;
      persistStore(store);
      return jsonResponse({ incident: current });
    }

    if (action === 'k3-start-investigation' && method === 'PATCH') {
      const note = String(body.note || '').trim();
      const deadline =
        typeof body.investigationDeadline === 'string' && body.investigationDeadline.trim()
          ? body.investigationDeadline.trim()
          : current.investigationDeadline;
      const updatedVerifications = current.verifications.map((v) =>
        v.unit === 'Admin'
          ? { ...v, status: 'Terverifikasi' as const, note: note || v.note, verifiedBy: actor.name, verifiedAt: now }
          : v
      );
      current = syncIncidentOverallStatus({
        ...current,
        workflowStage: 'sedang_investigasi',
        k3VerifiedAt: now,
        k3VerifiedBy: actor.name,
        investigationDeadline: deadline,
        investigationDeadlineSetBy: deadline ? actor.name : current.investigationDeadlineSetBy,
        investigationDeadlineSetAt: deadline ? now : current.investigationDeadlineSetAt,
        verifications: updatedVerifications,
      });
      const notification: RealtimeNotification = {
        id: generateId('notif'),
        type: 'incident:verified',
        title: `Investigasi HSE Dimulai (${current.code})`,
        message: `${actor.name} memulai tahap investigasi insiden ${current.title}.`,
        severity: current.severity,
        incidentId: current.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: ['ADMIN', 'PPI', 'QR', 'Human Capital'],
        createdAt: now,
        readBy: [actor.id],
      };
      store.incidents[idx] = current;
      store.notifications = [notification, ...store.notifications];
      persistStore(store);
      return jsonResponse({ incident: current, notification });
    }

    if (action === 'investigation-deadline' && method === 'PATCH') {
      const nextDeadline =
        typeof body.investigationDeadline === 'string' && body.investigationDeadline.trim()
          ? body.investigationDeadline.trim()
          : undefined;
      current = {
        ...current,
        investigationDeadline: nextDeadline,
        investigationDeadlineSetBy: nextDeadline ? actor.name : undefined,
        investigationDeadlineSetAt: nextDeadline ? now : undefined,
      };
      store.incidents[idx] = current;
      persistStore(store);
      return jsonResponse({ incident: current });
    }

    if (action === 'investigation-finding' && method === 'PATCH') {
      const unit = (body.unit as InvestigationUnitName) || 'K3';
      const findings = String(body.findings || '').trim();
      const recommendation = String(body.recommendation || '').trim();
      const existingReport = current.investigationReport || {
        reportNumber: `INV-${current.code}`,
        createdAt: now,
        createdBy: actor.name,
        investigatingUnits: ['K3', 'PPI', 'QRM'] as InvestigationUnitName[],
        unitFindings: [],
        rootCause: '',
        correctiveAction: '',
        conclusion: '',
        hcVerificationStatus: 'Menunggu' as const,
      };
      const nextFinding: InvestigationUnitFinding = {
        unit,
        investigatorName: actor.name,
        submittedAt: now,
        findings,
        recommendation,
      };
      const otherFindings = existingReport.unitFindings.filter((f) => f.unit !== unit);
      current = {
        ...current,
        workflowStage: current.workflowStage === 'belum_investigasi' ? 'sedang_investigasi' : current.workflowStage,
        investigationReport: {
          ...existingReport,
          unitFindings: [...otherFindings, nextFinding],
        },
      };
      store.incidents[idx] = syncIncidentOverallStatus(current);
      persistStore(store);
      return jsonResponse({ incident: store.incidents[idx] });
    }

    if (action === 'blood-check' && method === 'PATCH') {
      const incoming = body as unknown as NeedlestickBloodCheckData;
      const baseDate = incoming.initialCheckDate || current.occurredAt.slice(0, 10);
      const normalizedRounds = normalizeBloodCheckRounds({
        ...incoming,
        initialCheckDate: baseDate,
      });
      current = {
        ...current,
        bloodCheck: {
          ...incoming,
          initialCheckDate: baseDate,
          rounds: normalizedRounds,
        },
      };
      store.incidents[idx] = current;
      persistStore(store);
      return jsonResponse({ incident: current, notifications: store.notifications });
    }

    if (action === 'investigation-report' && method === 'POST') {
      const plan = String(body.plan || '').trim();
      const doAction = String(body.doAction || '').trim();
      const checkEvaluation = String(body.checkEvaluation || '').trim();
      const actionFollowUp = String(body.actionFollowUp || '').trim();
      const prevReport = current.investigationReport;
      const unitFindings = [...(prevReport?.unitFindings || [])];
      if (typeof body.k3Findings === 'string' && body.k3Findings.trim()) {
        const filtered = unitFindings.filter((f) => f.unit !== 'K3');
        filtered.push({
          unit: 'K3',
          investigatorName: actor.name,
          submittedAt: now,
          findings: body.k3Findings.trim(),
          recommendation: String(body.k3Recommendation || '').trim(),
        });
        unitFindings.length = 0;
        unitFindings.push(...filtered);
      }
      current = syncIncidentOverallStatus({
        ...current,
        workflowStage: 'laporan_investigasi_dibuat',
        investigationReport: {
          reportNumber: prevReport?.reportNumber || `INV-${current.code}`,
          createdAt: prevReport?.createdAt || now,
          createdBy: prevReport?.createdBy || actor.name,
          investigatingUnits: prevReport?.investigatingUnits || ['K3', 'PPI', 'QRM'],
          unitFindings,
          plan,
          doAction,
          checkEvaluation,
          actionFollowUp,
          rootCause: String(body.rootCause || plan).trim(),
          correctiveAction: String(body.correctiveAction || doAction).trim(),
          conclusion: String(body.conclusion || actionFollowUp).trim(),
          evidenceAttachments: Array.isArray(body.evidenceAttachments)
            ? (body.evidenceAttachments as InvestigationEvidenceAttachment[])
            : prevReport?.evidenceAttachments,
          k3SignatureDataUrl:
            typeof body.k3SignatureDataUrl === 'string'
              ? body.k3SignatureDataUrl
              : prevReport?.k3SignatureDataUrl,
          ppiSignatureDataUrl:
            typeof body.ppiSignatureDataUrl === 'string'
              ? body.ppiSignatureDataUrl
              : prevReport?.ppiSignatureDataUrl,
          ppiSignedBy:
            typeof body.ppiSignedBy === 'string' ? body.ppiSignedBy : prevReport?.ppiSignedBy,
          ppiSignedAt: body.ppiSignatureDataUrl ? now : prevReport?.ppiSignedAt,
          qrmSignatureDataUrl:
            typeof body.qrmSignatureDataUrl === 'string'
              ? body.qrmSignatureDataUrl
              : prevReport?.qrmSignatureDataUrl,
          qrmSignedBy:
            typeof body.qrmSignedBy === 'string' ? body.qrmSignedBy : prevReport?.qrmSignedBy,
          qrmSignedAt: body.qrmSignatureDataUrl ? now : prevReport?.qrmSignedAt,
          hcSignatureDataUrl: prevReport?.hcSignatureDataUrl,
          hcVerificationStatus: 'Menunggu',
        },
      });
      const notification: RealtimeNotification = {
        id: generateId('notif'),
        type: 'incident:verified',
        title: `Laporan Investigasi Diterbitkan (${current.code})`,
        message: `Laporan investigasi PDCA untuk ${current.title} menunggu verifikasi Human Capital.`,
        severity: current.severity,
        incidentId: current.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: ['ADMIN', 'Human Capital', 'PPI', 'QR'],
        createdAt: now,
        readBy: [actor.id],
      };
      store.incidents[idx] = current;
      store.notifications = [notification, ...store.notifications];
      persistStore(store);
      return jsonResponse({ incident: current, notification });
    }

    if (action === 'hc-verify' && method === 'PATCH') {
      const status = (body.status as 'Terverifikasi' | 'Perlu Revisi') || 'Terverifikasi';
      const note = String(body.note || '').trim();
      const hcSignatureDataUrl =
        typeof body.hcSignatureDataUrl === 'string' ? body.hcSignatureDataUrl : undefined;
      const updatedVerifications = current.verifications.map((v) =>
        v.unit === 'Human Capital'
          ? { ...v, status, note, verifiedBy: actor.name, verifiedAt: now }
          : v
      );
      current = syncIncidentOverallStatus({
        ...current,
        workflowStage: status === 'Terverifikasi' ? 'selesai_verifikasi_hc' : 'sedang_investigasi',
        verifications: updatedVerifications,
        investigationReport: current.investigationReport
          ? {
              ...current.investigationReport,
              hcVerificationStatus: status,
              hcVerifiedBy: actor.name,
              hcVerifiedAt: now,
              hcNote: note,
              hcSignatureDataUrl: hcSignatureDataUrl || current.investigationReport.hcSignatureDataUrl,
            }
          : undefined,
      });
      const notification: RealtimeNotification = {
        id: generateId('notif'),
        type: 'incident:verified',
        title: `Verifikasi HC ${status} (${current.code})`,
        message: `Human Capital menetapkan status ${status} untuk laporan investigasi ${current.code}.`,
        severity: 'Rendah',
        incidentId: current.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: ['ADMIN', 'Human Capital', 'PPI', 'QR'],
        createdAt: now,
        readBy: [actor.id],
      };
      store.incidents[idx] = current;
      store.notifications = [notification, ...store.notifications];
      persistStore(store);
      return jsonResponse({ incident: current, notification });
    }

    if (action === 'signatures' && method === 'PATCH') {
      // Samakan nama target pratinjau (form_*/b3_*/investigation_*)
      // dengan nama pendek lama yang dipakai handler lokal ini.
      const rawTarget = String(body.target || '');
      const target =
        (
          {
            form_pembuat: 'pembuat',
            form_penerima: 'penerima',
            form_diketahui: 'diketahui',
            form_ppi: 'ppi',
            form_qrm: 'qrm',
            b3_pembuat: 'pembuat',
            b3_atasan: 'atasan',
            b3_penerima: 'penerima',
            b3_kepala_hse: 'kepala_hse',
            b3_kepala_qrm: 'kepala_qrm',
            b3_ppi: 'ppi',
            b3_qrm: 'kepala_qrm',
            investigation_k3: 'k3_investigation',
            investigation_ppi: 'ppi_investigation',
            investigation_qrm: 'qrm_investigation',
            investigation_hc: 'hc_investigation',
          } as Record<string, string>
        )[rawTarget] || rawTarget;
      const sig = String(body.signatureDataUrl || '');
      if (target === 'k3_investigation' && current.investigationReport) {
        current = {
          ...current,
          investigationReport: { ...current.investigationReport, k3SignatureDataUrl: sig },
        };
      } else if (
        target === 'ppi_investigation' &&
        current.incidentType === 'tertusuk_jarum' &&
        current.investigationReport
      ) {
        current = {
          ...current,
          investigationReport: {
            ...current.investigationReport,
            ppiSignatureDataUrl: sig,
            ppiSignedBy: actor.name,
            ppiSignedAt: now,
          },
        };
      } else if (
        target === 'qrm_investigation' &&
        (current.incidentType === 'tertusuk_jarum' ||
          current.incidentType === 'tumpahan_b3') &&
        current.investigationReport
      ) {
        current = {
          ...current,
          investigationReport: {
            ...current.investigationReport,
            qrmSignatureDataUrl: sig,
            qrmSignedBy: actor.name,
            qrmSignedAt: now,
          },
        };
      } else if (target === 'hc_investigation' && current.investigationReport) {
        current = {
          ...current,
          investigationReport: { ...current.investigationReport, hcSignatureDataUrl: sig },
        };
      } else if (current.formData) {
        const fd = { ...current.formData };
        if (target === 'pembuat') fd.pembuatLaporanTtd = sig;
        else if (target === 'penerima') fd.penerimaLaporanTtd = sig;
        else if (target === 'diketahui') {
          fd.diketahuiOlehTtd = sig;
          fd.diketahuiOlehNama = fd.diketahuiOlehNama || actor.name;
        } else if (target === 'ppi' && current.incidentType === 'tertusuk_jarum') {
          fd.ppiTtd = sig;
          fd.ppiNama = fd.ppiNama || actor.name;
        } else if (target === 'qrm' && current.incidentType === 'tertusuk_jarum') {
          fd.qrmTtd = sig;
          fd.qrmNama = fd.qrmNama || actor.name;
        }
        current = { ...current, formData: fd };
      } else if (current.b3FormData) {
        const b3 = { ...current.b3FormData };
        if (target === 'pembuat') b3.pembuatTtd = sig;
        else if (target === 'atasan') b3.atasanTtd = sig;
        else if (target === 'penerima') b3.penerimaTtd = sig;
        else if (target === 'kepala_hse') {
          b3.kepalaUnitHseTtd = sig;
          b3.kepalaUnitHseNama = b3.kepalaUnitHseNama || actor.name;
        } else if (target === 'kepala_qrm' || target === 'qrm') {
          b3.kepalaUnitQrmTtd = sig;
          b3.kepalaUnitQrmNama = b3.kepalaUnitQrmNama || actor.name;
          b3.qrmTtd = sig;
          b3.qrmNama = b3.qrmNama || actor.name;
        } else if (target === 'ppi') {
          // Target lama: tetap field PPI lama, bukan Kepala Unit HSE.
          b3.ppiTtd = sig;
          b3.ppiNama = b3.ppiNama || actor.name;
        }
        current = { ...current, b3FormData: b3 };
      }
      store.incidents[idx] = current;
      persistStore(store);
      return jsonResponse({ incident: current });
    }
  }

  // 8. HSE RECORDS
  if (pathname === '/api/records' && method === 'POST') {
    const moduleId = (body.moduleId as ModuleId) || 'k3_keselamatan_kerja';
    const moduleMeta = MODULE_MAP[moduleId];
    const year = new Date().getFullYear();
    // Nomor dokumen otomatis per jenis per tahun (2026-12-29):
    // dibuat sekali di sini saat dokumen pertama disimpan dan tidak
    // berubah sesudahnya (PATCH tidak menerima code/nomorDokumen).
    // Kode yang dikirim klien (migrasi/impor/edit berkode tetap)
    // dipakai apa adanya selama belum dipakai record lain; bila
    // sudah dipakai, nomor baru dialokasikan agar tidak ganda.
    const docPattern = recordDocumentPattern(
      { ...(body as Partial<HseRecord>), moduleId },
      year
    );
    const suppliedCode =
      typeof body.code === 'string' && body.code.trim() ? body.code.trim() : '';
    const suppliedNomor =
      typeof body.nomorDokumen === 'string' && body.nomorDokumen.trim()
        ? body.nomorDokumen.trim()
        : '';
    const existingNumbers = store.records.flatMap((r) =>
      r.nomorDokumen && r.nomorDokumen !== r.code ? [r.code, r.nomorDokumen] : [r.code]
    );
    let code: string;
    if (suppliedCode && !existingNumbers.includes(suppliedCode)) {
      code = suppliedCode;
    } else {
      const counters = store.docSequenceCounters ?? (store.docSequenceCounters = {});
      // Lantai penghitung lama per modul agar nomor dokumen yang
      // pernah terbit (termasuk yang sudah dihapus) tidak dipakai
      // ulang sesudah penghitung dipisah per jenis.
      counters[docPattern.counterKey] = Math.max(
        counters[docPattern.counterKey] || 0,
        counters[`record:${moduleId}:${year}`] || 0
      );
      code = allocateDocumentNumber(counters, docPattern, existingNumbers);
    }
    const nomorDokumen = suppliedNomor && suppliedCode === code ? suppliedNomor : code;
    const newRecord: HseRecord = {
      ...(body as Partial<HseRecord>),
      id: generateId('rec'),
      code,
      nomorDokumen,
      moduleId,
      branch: (body.branch as HseRecord['branch']) || moduleMeta?.branch || 'K3',
      subCategory: String(body.subCategory || moduleMeta?.subFlows?.[0]?.label || 'Umum').trim(),
      title: String(body.title || 'Catatan HSE Baru').trim(),
      location: String(body.location || 'Mayapada Hospital Kuningan').trim(),
      date: String(body.date || now.slice(0, 10)),
      status: (body.status as RecordStatus) || 'Sesuai',
      riskLevel: (body.riskLevel as RiskLevel) || 'Rendah',
      pic: String(body.pic || actor.name).trim(),
      assigneeUnit: (body.assigneeUnit as VerifikatorUnit) || moduleMeta?.defaultVerifierUnit || 'FMSGA',
      notes: String(body.notes || ''),
      createdAt: now,
      createdBy: actor.name,
      createdByUsername: session?.username,
      // Penandatangan pengisi: form yang sudah berkolom pengisi
      // mengirim nama/unit/tanda tangannya sendiri (tamu mengetik,
      // akun lain wajib tanda tangan — ditegakkan di form). Form
      // khusus lain yang belum berkolom tetap tercatat pengisinya
      // otomatis dari akun yang masuk, tanpa tanda tangan.
      pengisi:
        (body as Partial<HseRecord>).pengisi ??
        (session?.accessRole === 'tamu'
          ? undefined
          : initialPengisiSigner(actor)),
    };
    // Nomor dokumen otomatis: Berita Acara MCFA yang nomor BA-nya
    // dikosongkan memakai nomor dokumen record yang baru dialokasikan.
    if (newRecord.mcfaBeritaAcaraData && !newRecord.mcfaBeritaAcaraData.nomorBeritaAcara?.trim()) {
      newRecord.mcfaBeritaAcaraData = {
        ...newRecord.mcfaBeritaAcaraData,
        nomorBeritaAcara: code,
      };
      newRecord.documentRef = code;
    }
    if (newRecord.hydrantBeritaAcaraData && !newRecord.documentRef?.trim()) {
      newRecord.documentRef = code;
    }
    store.records = [newRecord, ...store.records];
    const notification: RealtimeNotification = {
      id: generateId('notif'),
      type: 'record:created',
      title: `Data Baru: ${moduleMeta?.shortTitle || moduleId}`,
      message: `${newRecord.title} (${newRecord.code}) berhasil dicatat oleh ${actor.name}.`,
      severity: newRecord.riskLevel || 'Rendah',
      moduleId,
      recipients: ['ADMIN', newRecord.assigneeUnit || 'FMSGA'],
      createdAt: now,
      readBy: [actor.id],
    };
    store.notifications = [notification, ...store.notifications];
    persistStore(store);
    return jsonResponse({ record: newRecord, notification }, 201);
  }

  const recordDeleteMatch = pathname.match(/^\/api\/records\/([^/]+)$/);
  if (recordDeleteMatch && method === 'DELETE') {
    const recordId = decodeURIComponent(recordDeleteMatch[1]);
    const idx = store.records.findIndex((r) => r.id === recordId);
    if (idx === -1) return jsonResponse({ error: 'Catatan HSE tidak ditemukan.' }, 404);
    const removed = store.records[idx];
    store.records = store.records.filter((r) => r.id !== recordId);
    const notification: RealtimeNotification = {
      id: generateId('notif'),
      type: 'record:created',
      title: `Data Dihapus: ${MODULE_MAP[removed.moduleId]?.shortTitle || removed.moduleId}`,
      message: `${removed.title} (${removed.code}) dihapus oleh ${actor.name}.`,
      severity: 'Sedang',
      moduleId: removed.moduleId,
      recipients: ['ADMIN'],
      createdAt: now,
      readBy: [actor.id],
    };
    store.notifications = [notification, ...store.notifications];
    persistStore(store);
    return jsonResponse({ ok: true, notification });
  }

  // Perbarui sebagian isi record (dipakai Ronde Fasilitas untuk menghapus
  // temuan dari ronde tersimpan: facilityTourData + field turunannya
  // disinkronkan ulang oleh klien). Hanya field isi yang boleh diubah;
  // id/kode/modul/pembuat tidak dapat diganti lewat jalur ini.
  const recordUpdateMatch = pathname.match(/^\/api\/records\/([^/]+)$/);
  if (recordUpdateMatch && method === 'PATCH') {
    const recordId = decodeURIComponent(recordUpdateMatch[1]);
    const idx = store.records.findIndex((r) => r.id === recordId);
    if (idx === -1) return jsonResponse({ error: 'Catatan HSE tidak ditemukan.' }, 404);
    const allowedFields = [
      'title',
      'reportTitle',
      'location',
      'date',
      'pic',
      'riskLevel',
      'status',
      'documentRef',
      'rcaSummary',
      'checklist',
      'facilityTourData',
      'tenantAuditData',
      'hydrantTestData',
      'disasterDrillReportData',
      'mcfaBeritaAcaraData',
      'mcfaPengujianData',
      'monitoringMcuData',
      'pelatihanPesertaData',
      'jadwalPelatihanData',
      'jadwalPengujianData',
      'employeeCoverageData',
      'hydrantBeritaAcaraData',
      'peminjamanApdData',
      'workPermitFormData',
      'pascaBencanaFormData',
      'pcraData',
      'emergencyCallLiftData',
      'rondeMhgData',
      'tanggaDaruratData',
      'mkkgAuditData',
      'numericValue',
      'numericTarget',
      'numericUnit',
      'secondaryValue',
      'secondaryLabel',
      'attachment',
      'documentationPhotos',
      'pengisi',
      'notes',
    ] as const;
    const patch: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in body) patch[field] = body[field];
    }
    const updated = { ...store.records[idx], ...patch } as HseRecord;
    store.records[idx] = updated;
    persistStore(store);
    return jsonResponse({ record: updated });
  }

  const recordVerifyMatch = pathname.match(/^\/api\/records\/([^/]+)\/verify$/);
  if (recordVerifyMatch && method === 'PATCH') {
    const recordId = decodeURIComponent(recordVerifyMatch[1]);
    const idx = store.records.findIndex((r) => r.id === recordId);
    if (idx === -1) return jsonResponse({ error: 'Catatan HSE tidak ditemukan.' }, 404);
    // Tanpa field tahap (mis. verifikasi dari antrean Verifikator), tahap
    // Komite K3 diturunkan dari status baru agar tidak tertinggal.
    const nextStatus = (body.status as RecordStatus) || store.records[idx].status;
    const komiteK3Stage = isKomiteK3Stage(body.komiteK3Stage)
      ? body.komiteK3Stage
      : store.records[idx].moduleId === 'k3_laporan_p2k3'
        ? komiteK3StageFromStatus(nextStatus)
        : store.records[idx].komiteK3Stage;
    // Tahap HSE (penyusunan/Disnaker/unggah) bukan tindakan verifikasi HC,
    // sehingga penanda verifiedBy hanya diisi pada tahap verifikasi/perbaikan
    // (dan pada verifikasi generik modul lain seperti sebelumnya).
    const isVerificationAction =
      !isKomiteK3Stage(body.komiteK3Stage) ||
      body.komiteK3Stage === 'terverifikasi' ||
      body.komiteK3Stage === 'perbaikan';
    const updated: HseRecord = {
      ...store.records[idx],
      status: nextStatus,
      komiteK3Stage,
      verificationNote:
        typeof body.verificationNote === 'string'
          ? body.verificationNote
          : store.records[idx].verificationNote,
      verifiedBy: isVerificationAction ? actor.name : store.records[idx].verifiedBy,
      verifiedAt: isVerificationAction ? now : store.records[idx].verifiedAt,
    };
    store.records[idx] = updated;
    persistStore(store);
    return jsonResponse({ record: updated });
  }

  // 9. ENV REPORT REMINDER & NOTIFICATIONS
  if (pathname === '/api/env-reports/remind' && method === 'POST') {
    const recordId = String(body.recordId || '');
    const record = store.records.find((r) => r.id === recordId);
    if (!record) return jsonResponse({ error: 'Dokumen pelaporan lingkungan tidak ditemukan.' }, 404);
    const envData = resolveEnvReportData(record);
    const reminder = evaluateEnvReportReminder(record);
    const notification: RealtimeNotification = {
      id: generateId('notif'),
      type: 'record:created',
      title: `Pengingat Pelaporan ${envData.platform}: ${record.code}`,
      message: `${record.title} — ${reminder.reminderState}. Mohon segera lengkapi unggahan bukti lapor.`,
      severity: reminder.reminderState === 'Terlambat Submit' ? 'Tinggi' : 'Sedang',
      moduleId: 'ling_laporan_lingkungan',
      recipients: ['ADMIN', 'FMSGA'],
      createdAt: now,
      readBy: [],
    };
    store.notifications = [notification, ...store.notifications];
    persistStore(store);
    return jsonResponse({ notification });
  }

  if (pathname === '/api/notifications/read' && method === 'PATCH') {
    store.notifications = store.notifications.map((n) =>
      n.readBy.includes(actor.id) ? n : { ...n, readBy: [...n.readBy, actor.id] }
    );
    persistStore(store);
    return jsonResponse({ ok: true });
  }

  // 10. APAR UNITS
  if (pathname === '/api/apar' && method === 'POST') {
    const units = store.aparUnits ?? [];
    const nextNo = units.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const newUnit: AparUnit = {
      id: generateId('apar'),
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `APAR-${String(nextNo).padStart(3, '0')}`).trim(),
      lantai: (body.lantai as AparFloorGroup) || 'LANTAI 1',
      posisi: String(body.posisi || 'Area Umum').trim(),
      jenis: (body.jenis as AparMediaType) || 'POWDER',
      kapasitasKg: Number(body.kapasitasKg) || 3,
      refillDate: String(body.refillDate || now.slice(0, 10)).trim(),
      expDate: String(body.expDate || 'Des 2027').trim(),
      pic: String(body.pic || actor.name).trim(),
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : undefined,
      year: Number(body.year) || 2026,
      inspections: (body.inspections as AparUnit['inspections']) || {},
      updatedAt: now,
    };
    store.aparUnits = [...units, newUnit];
    const synced = syncAparExpiryNotificationList(store.aparUnits, store.notifications);
    store.notifications = synced.notifications;
    persistStore(store);
    return jsonResponse({ unit: newUnit, notifications: store.notifications }, 201);
  }
  if (pathname === '/api/apar/import' && method === 'POST') {
    const incoming = Array.isArray(body.units) ? (body.units as Partial<AparUnit>[]) : [];
    const existing = store.aparUnits ?? [];
    let nextNo = existing.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const created: AparUnit[] = incoming.map((item) => ({
      id: generateId('apar'),
      no: Number(item.no) || nextNo++,
      nomor: String(item.nomor || `APAR-${nextNo}`).trim(),
      lantai: (item.lantai as AparFloorGroup) || 'LANTAI 1',
      posisi: String(item.posisi || 'Area Umum').trim(),
      jenis: (item.jenis as AparMediaType) || 'POWDER',
      kapasitasKg: Number(item.kapasitasKg) || 3,
      refillDate: String(item.refillDate || now.slice(0, 10)).trim(),
      expDate: String(item.expDate || 'Des 2027').trim(),
      pic: String(item.pic || actor.name).trim(),
      keterangan: typeof item.keterangan === 'string' ? item.keterangan : undefined,
      year: Number(item.year) || 2026,
      inspections: item.inspections || {},
      updatedAt: now,
    }));
    store.aparUnits = [...existing, ...created];
    const synced = syncAparExpiryNotificationList(store.aparUnits, store.notifications);
    store.notifications = synced.notifications;
    persistStore(store);
    return jsonResponse({ units: created, importedCount: created.length, notifications: store.notifications });
  }
  const aparInspMatch = pathname.match(/^\/api\/apar\/([^/]+)\/inspection$/);
  if (aparInspMatch && method === 'PATCH') {
    const id = decodeURIComponent(aparInspMatch[1]);
    let units = store.aparUnits ?? [];
    let idx = units.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit APAR tidak ditemukan.' }, 404);
    ({ list: units, idx } = resolveYearUnitIndex(units, idx, Number(body.year) || 0, 'apar', now));
    const month = String(body.month || 'Jan') as AparMonthKey;
    const { month: _m, year: _y, ...inspectionFields } = body;
    void _m;
    const updated: AparUnit = {
      ...units[idx],
      inspections: {
        ...units[idx].inspections,
        [month]: {
          ...(inspectionFields as unknown as NonNullable<AparUnit['inspections'][AparMonthKey]>),
          inspectorName: String(body.inspectorName || actor.name),
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    units[idx] = updated;
    store.aparUnits = units;
    persistStore(store);
    return jsonResponse({ unit: updated });
  }
  const aparMatch = pathname.match(/^\/api\/apar\/([^/]+)$/);
  if (aparMatch) {
    const id = decodeURIComponent(aparMatch[1]);
    const units = store.aparUnits ?? [];
    const idx = units.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit APAR tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: AparUnit = { ...units[idx], ...(body as Partial<AparUnit>), id, updatedAt: now };
      units[idx] = updated;
      store.aparUnits = units;
      const synced = syncAparExpiryNotificationList(store.aparUnits, store.notifications);
      store.notifications = synced.notifications;
      persistStore(store);
      return jsonResponse({ unit: updated, notifications: store.notifications });
    }
    if (method === 'DELETE') {
      store.aparUnits = units.filter((u) => u.id !== id);
      const synced = syncAparExpiryNotificationList(store.aparUnits, store.notifications);
      store.notifications = synced.notifications;
      persistStore(store);
      return jsonResponse({ ok: true, notifications: store.notifications });
    }
  }

  // 11. APAR SPARE
  if (pathname === '/api/apar-spare' && method === 'POST') {
    const list = store.aparSpareUnits ?? [];
    const nextNo = list.reduce((max, e) => Math.max(max, e.no || 0), 0) + 1;
    const entry: AparSpareEntry = {
      id: generateId('apar-spare'),
      no: Number(body.no) || nextNo,
      posisi: String(body.posisi || 'Gudang HSE / B1').trim(),
      jenis: (body.jenis as AparMediaType) || 'POWDER',
      kapasitasKg: Number(body.kapasitasKg) || 3,
      expDate: String(body.expDate || 'Des 2027').trim(),
      jumlah: Number(body.jumlah) || 1,
      keterangan: body.keterangan === 'RUSAK' ? 'RUSAK' : 'ISI',
      updatedAt: now,
    };
    store.aparSpareUnits = [...list, entry];
    persistStore(store);
    return jsonResponse({ entry }, 201);
  }
  const aparSpareMatch = pathname.match(/^\/api\/apar-spare\/([^/]+)$/);
  if (aparSpareMatch) {
    const id = decodeURIComponent(aparSpareMatch[1]);
    const list = store.aparSpareUnits ?? [];
    const idx = list.findIndex((e) => e.id === id);
    if (idx === -1) return jsonResponse({ error: 'APAR cadangan tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: AparSpareEntry = { ...list[idx], ...(body as Partial<AparSpareEntry>), id, updatedAt: now };
      list[idx] = updated;
      store.aparSpareUnits = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
    if (method === 'DELETE') {
      store.aparSpareUnits = list.filter((e) => e.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 12. HYDRANT
  if (pathname === '/api/hydrant' && method === 'POST') {
    const list = store.hydrantUnits ?? [];
    const nextNo = list.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const unit: HydrantUnit = {
      id: generateId('hydrant'),
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `HB-${String(nextNo).padStart(2, '0')}`).trim(),
      lantai: (body.lantai as HydrantUnit['lantai']) || 'LANTAI 1',
      lokasi: String(body.lokasi || 'Koridor Utama').trim(),
      departemen: String(body.departemen || HYDRANT_DEFAULT_DEPARTMENT),
      tipeBox: body.tipeBox === 'HYDRANT OUTDOOR' ? 'HYDRANT OUTDOOR' : 'HYDRANT INDOOR',
      pic: String(body.pic || actor.name).trim(),
      documentCode: String(body.documentCode || HYDRANT_DOCUMENT_CODE),
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : undefined,
      year: Number(body.year) || 2026,
      inspections: (body.inspections as HydrantUnit['inspections']) || {},
      updatedAt: now,
    };
    store.hydrantUnits = [...list, unit];
    persistStore(store);
    return jsonResponse({ unit }, 201);
  }
  if (pathname === '/api/hydrant/import' && method === 'POST') {
    const incoming = Array.isArray(body.units) ? (body.units as Partial<HydrantUnit>[]) : [];
    const existing = store.hydrantUnits ?? [];
    let nextNo = existing.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const created: HydrantUnit[] = incoming.map((item) => ({
      id: generateId('hydrant'),
      no: Number(item.no) || nextNo++,
      nomor: String(item.nomor || `HB-${nextNo}`).trim(),
      lantai: (item.lantai as HydrantUnit['lantai']) || 'LANTAI 1',
      lokasi: String(item.lokasi || 'Koridor Utama').trim(),
      departemen: String(item.departemen || HYDRANT_DEFAULT_DEPARTMENT),
      tipeBox: item.tipeBox === 'HYDRANT OUTDOOR' ? 'HYDRANT OUTDOOR' : 'HYDRANT INDOOR',
      pic: String(item.pic || actor.name).trim(),
      documentCode: String(item.documentCode || HYDRANT_DOCUMENT_CODE),
      keterangan: typeof item.keterangan === 'string' ? item.keterangan : undefined,
      year: Number(item.year) || 2026,
      inspections: item.inspections || {},
      updatedAt: now,
    }));
    store.hydrantUnits = [...existing, ...created];
    persistStore(store);
    return jsonResponse({ units: created, importedCount: created.length });
  }
  const hydrantInspMatch = pathname.match(/^\/api\/hydrant\/([^/]+)\/inspection$/);
  if (hydrantInspMatch && method === 'PATCH') {
    const id = decodeURIComponent(hydrantInspMatch[1]);
    let list = store.hydrantUnits ?? [];
    let idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Hydrant tidak ditemukan.' }, 404);
    ({ list, idx } = resolveYearUnitIndex(list, idx, Number(body.year) || 0, 'hydrant', now));
    const month = String(body.month || 'Jan') as AparMonthKey;
    const { month: _m, year: _y, ...inspectionFields } = body;
    void _y;
    void _m;
    const updated: HydrantUnit = {
      ...list[idx],
      inspections: {
        ...list[idx].inspections,
        [month]: {
          ...(inspectionFields as unknown as NonNullable<HydrantUnit['inspections'][AparMonthKey]>),
          inspectorName: String(body.inspectorName || actor.name),
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    list[idx] = updated;
    store.hydrantUnits = list;
    persistStore(store);
    return jsonResponse({ unit: updated });
  }
  const hydrantMatch = pathname.match(/^\/api\/hydrant\/([^/]+)$/);
  if (hydrantMatch) {
    const id = decodeURIComponent(hydrantMatch[1]);
    const list = store.hydrantUnits ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Hydrant tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: HydrantUnit = { ...list[idx], ...(body as Partial<HydrantUnit>), id, updatedAt: now };
      list[idx] = updated;
      store.hydrantUnits = list;
      persistStore(store);
      return jsonResponse({ unit: updated });
    }
    if (method === 'DELETE') {
      store.hydrantUnits = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 13. SUMATO
  if (pathname === '/api/sumato' && method === 'POST') {
    const list = store.sumatoUnits ?? [];
    const nextNo = list.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const unit: SumatoUnit = {
      id: generateId('sumato'),
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `SMT-${String(nextNo).padStart(2, '0')}`).trim(),
      lantai: (body.lantai as SumatoUnit['lantai']) || 'BASEMENT',
      posisi: String(body.posisi || 'Panel Listrik').trim(),
      namaApar: String(body.namaApar || SUMATO_DEFAULT_MODEL).trim(),
      jenis: String(body.jenis || SUMATO_DEFAULT_TYPE),
      kapasitasKg: Number(body.kapasitasKg) || SUMATO_DEFAULT_CAPACITY_KG,
      expDate: String(body.expDate || SUMATO_DEFAULT_EXP_DATE),
      pic: typeof body.pic === 'string' ? body.pic : actor.name,
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : '',
      updatedAt: now,
    };
    store.sumatoUnits = [...list, unit];
    persistStore(store);
    return jsonResponse({ unit }, 201);
  }
  if (pathname === '/api/sumato/import' && method === 'POST') {
    const incoming = Array.isArray(body.units) ? (body.units as Partial<SumatoUnit>[]) : [];
    const existing = store.sumatoUnits ?? [];
    let nextNo = existing.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const created: SumatoUnit[] = incoming.map((item) => ({
      id: generateId('sumato'),
      no: Number(item.no) || nextNo++,
      nomor: String(item.nomor || `SMT-${nextNo}`).trim(),
      lantai: (item.lantai as SumatoUnit['lantai']) || 'BASEMENT',
      posisi: String(item.posisi || 'Panel Listrik').trim(),
      namaApar: String(item.namaApar || SUMATO_DEFAULT_MODEL).trim(),
      jenis: String(item.jenis || SUMATO_DEFAULT_TYPE),
      kapasitasKg: Number(item.kapasitasKg) || SUMATO_DEFAULT_CAPACITY_KG,
      expDate: String(item.expDate || SUMATO_DEFAULT_EXP_DATE),
      pic: typeof item.pic === 'string' ? item.pic : actor.name,
      keterangan: typeof item.keterangan === 'string' ? item.keterangan : '',
      updatedAt: now,
    }));
    store.sumatoUnits = [...existing, ...created];
    persistStore(store);
    return jsonResponse({ units: created, importedCount: created.length });
  }
  const sumatoMatch = pathname.match(/^\/api\/sumato\/([^/]+)$/);
  if (sumatoMatch) {
    const id = decodeURIComponent(sumatoMatch[1]);
    const list = store.sumatoUnits ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Sumato tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: SumatoUnit = { ...list[idx], ...(body as Partial<SumatoUnit>), id, updatedAt: now };
      list[idx] = updated;
      store.sumatoUnits = list;
      persistStore(store);
      return jsonResponse({ unit: updated });
    }
    if (method === 'DELETE') {
      store.sumatoUnits = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 14. KOTAK K3
  if (pathname === '/api/kotak-k3' && method === 'POST') {
    const list = store.kotakK3Units ?? [];
    const nextNo = list.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const id = generateId('kotak-k3');
    const unit: KotakK3Unit = {
      id,
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `BOX-K3-${String(nextNo).padStart(2, '0')}`).trim(),
      lantai: (body.lantai as KotakK3Unit['lantai']) || 'LANTAI 1',
      posisi: String(body.posisi || 'Area Umum').trim(),
      jenisBox: body.jenisBox === 'BOX K3 CENTRAL' ? 'BOX K3 CENTRAL' : 'BOX K3',
      items: Array.isArray(body.items) ? (body.items as KotakK3Unit['items']) : createStandardKotakK3Items(id),
      pic: typeof body.pic === 'string' ? body.pic : actor.name,
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : undefined,
      year: Number(body.year) || 2026,
      inspections: (body.inspections as KotakK3Unit['inspections']) || {},
      updatedAt: now,
    };
    store.kotakK3Units = [...list, unit];
    persistStore(store);
    return jsonResponse({ unit }, 201);
  }
  const kotakK3InspMatch = pathname.match(/^\/api\/kotak-k3\/([^/]+)\/inspection$/);
  if (kotakK3InspMatch && method === 'PATCH') {
    const id = decodeURIComponent(kotakK3InspMatch[1]);
    let list = store.kotakK3Units ?? [];
    let idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Kotak K3 tidak ditemukan.' }, 404);
    ({ list, idx } = resolveYearUnitIndex(list, idx, Number(body.year) || 0, 'kotak-k3', now));
    const month = String(body.month || 'Jan') as AparMonthKey;
    const { month: _m, year: _y, ...inspectionFields } = body;
    void _y;
    void _m;
    const updated: KotakK3Unit = {
      ...list[idx],
      inspections: {
        ...(list[idx].inspections || {}),
        [month]: {
          ...(inspectionFields as unknown as NonNullable<NonNullable<KotakK3Unit['inspections']>[AparMonthKey]>),
          inspectorName: String(body.inspectorName || actor.name),
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    list[idx] = updated;
    store.kotakK3Units = list;
    persistStore(store);
    return jsonResponse({ unit: updated });
  }
  const kotakK3Match = pathname.match(/^\/api\/kotak-k3\/([^/]+)$/);
  if (kotakK3Match) {
    const id = decodeURIComponent(kotakK3Match[1]);
    const list = store.kotakK3Units ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Kotak K3 tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: KotakK3Unit = { ...list[idx], ...(body as Partial<KotakK3Unit>), id, updatedAt: now };
      list[idx] = updated;
      store.kotakK3Units = list;
      persistStore(store);
      return jsonResponse({ unit: updated });
    }
    if (method === 'DELETE') {
      store.kotakK3Units = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 15. KOTAK P3K
  if (pathname === '/api/kotak-p3k' && method === 'POST') {
    const list = store.kotakP3kUnits ?? [];
    const nextNo = list.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const unit: KotakP3kUnit = {
      id: generateId('kotak-p3k'),
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `P3K-A-${String(nextNo).padStart(2, '0')}`).trim(),
      tipeKotak: 'TYPE A',
      lantai: String(body.lantai || 'LANTAI 1').trim(),
      lokasi: String(body.lokasi || 'Pos Perawat / Area Kerja').trim(),
      unitRuangan: String(body.unitRuangan || 'Unit Kerja MHKN').trim(),
      pic: String(body.pic || actor.name).trim(),
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : undefined,
      year: Number(body.year) || 2026,
      inspections: (body.inspections as KotakP3kUnit['inspections']) || {},
      updatedAt: now,
    };
    store.kotakP3kUnits = [...list, unit];
    persistStore(store);
    return jsonResponse({ unit }, 201);
  }
  const kotakP3kInspMatch = pathname.match(/^\/api\/kotak-p3k\/([^/]+)\/inspection$/);
  if (kotakP3kInspMatch && method === 'PATCH') {
    const id = decodeURIComponent(kotakP3kInspMatch[1]);
    let list = store.kotakP3kUnits ?? [];
    let idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Kotak P3K tidak ditemukan.' }, 404);
    ({ list, idx } = resolveYearUnitIndex(list, idx, Number(body.year) || 0, 'kotak-p3k', now));
    const month = String(body.month || 'Jan') as AparMonthKey;
    const { month: _m, year: _y, ...inspectionFields } = body;
    void _m;
    void _y;
    const updated: KotakP3kUnit = {
      ...list[idx],
      inspections: {
        ...(list[idx].inspections || {}),
        [month]: {
          ...(inspectionFields as unknown as NonNullable<KotakP3kUnit['inspections'][AparMonthKey]>),
          pemeriksaName: String(body.pemeriksaName || actor.name),
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    list[idx] = updated;
    store.kotakP3kUnits = list;
    persistStore(store);
    return jsonResponse({ unit: updated });
  }
  const kotakP3kMatch = pathname.match(/^\/api\/kotak-p3k\/([^/]+)$/);
  if (kotakP3kMatch) {
    const id = decodeURIComponent(kotakP3kMatch[1]);
    const list = store.kotakP3kUnits ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Kotak P3K tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: KotakP3kUnit = { ...list[idx], ...(body as Partial<KotakP3kUnit>), id, updatedAt: now };
      list[idx] = updated;
      store.kotakP3kUnits = list;
      persistStore(store);
      return jsonResponse({ unit: updated });
    }
    if (method === 'DELETE') {
      store.kotakP3kUnits = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 16. EYE WASH
  if (pathname === '/api/eye-wash' && method === 'POST') {
    const list = store.eyeWashUnits ?? [];
    const nextNo = list.reduce((max, u) => Math.max(max, u.no || 0), 0) + 1;
    const unit: EyeWashUnit = {
      id: generateId('eye-wash'),
      no: Number(body.no) || nextNo,
      nomor: String(body.nomor || `EW-${String(nextNo).padStart(2, '0')}`).trim(),
      equipmentType: body.equipmentType === 'Body Washer' ? 'Body Washer' : 'Eye Wash',
      lantai: String(body.lantai || 'LANTAI 2').trim(),
      unitArea: String(body.unitArea || 'Laboratorium').trim(),
      lokasiDetail: String(body.lokasiDetail || 'Area Laboratorium / TPS B3').trim(),
      pic: String(body.pic || actor.name).trim(),
      keterangan: typeof body.keterangan === 'string' ? body.keterangan : undefined,
      year: Number(body.year) || 2026,
      inspections: (body.inspections as EyeWashUnit['inspections']) || {},
      updatedAt: now,
    };
    store.eyeWashUnits = [...list, unit];
    persistStore(store);
    return jsonResponse({ unit }, 201);
  }
  const eyeWashInspMatch = pathname.match(/^\/api\/eye-wash\/([^/]+)\/inspection$/);
  if (eyeWashInspMatch && method === 'PATCH') {
    const id = decodeURIComponent(eyeWashInspMatch[1]);
    let list = store.eyeWashUnits ?? [];
    let idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Eye Wash tidak ditemukan.' }, 404);
    ({ list, idx } = resolveYearUnitIndex(list, idx, Number(body.year) || 0, 'eye-wash', now));
    const month = String(body.month || 'Jan') as AparMonthKey;
    const { month: _m, year: _y, ...inspectionFields } = body;
    void _y;
    void _m;
    const updated: EyeWashUnit = {
      ...list[idx],

      inspections: {
        ...(list[idx].inspections || {}),
        [month]: {
          ...(inspectionFields as unknown as NonNullable<EyeWashUnit['inspections'][AparMonthKey]>),
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
    list[idx] = updated;
    store.eyeWashUnits = list;
    persistStore(store);
    return jsonResponse({ unit: updated });
  }
  const eyeWashMatch = pathname.match(/^\/api\/eye-wash\/([^/]+)$/);
  if (eyeWashMatch) {
    const id = decodeURIComponent(eyeWashMatch[1]);
    const list = store.eyeWashUnits ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Unit Eye Wash tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: EyeWashUnit = { ...list[idx], ...(body as Partial<EyeWashUnit>), id, updatedAt: now };
      list[idx] = updated;
      store.eyeWashUnits = list;
      persistStore(store);
      return jsonResponse({ unit: updated });
    }
    if (method === 'DELETE') {
      store.eyeWashUnits = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 17. EVACUATION EQUIPMENT
  if (pathname === '/api/evacuation-equipment' && method === 'POST') {
    const list = store.evacuationEquipment ?? [];
    const nextNo = list.reduce((max, i) => Math.max(max, i.no || 0), 0) + 1;
    const item: EvacuationEquipmentItem = {
      id: generateId('evac'),
      no: Number(body.no) || nextNo,
      category:
        body.category === 'BABEVAC' || body.category === 'SKI_SHEET' ? body.category : 'TANDU',
      lantai: (body.lantai as EvacuationEquipmentItem['lantai']) || 'LANTAI 1',
      posisi: String(body.posisi || 'Area Evakuasi').trim(),
      jenis: String(body.jenis || 'Tandu Evakuasi').trim(),
      jumlah: Number(body.jumlah) || 1,
      keterangan: (body.keterangan as EvacuationEquipmentItem['keterangan']) || 'LAYAK PAKAI',
      pic: typeof body.pic === 'string' ? body.pic : actor.name,
      catatan: typeof body.catatan === 'string' ? body.catatan : '',
      updatedAt: now,
    };
    store.evacuationEquipment = [...list, item];
    persistStore(store);
    return jsonResponse({ item }, 201);
  }
  const evacMatch = pathname.match(/^\/api\/evacuation-equipment\/([^/]+)$/);
  if (evacMatch) {
    const id = decodeURIComponent(evacMatch[1]);
    const list = store.evacuationEquipment ?? [];
    const idx = list.findIndex((i) => i.id === id);
    if (idx === -1) return jsonResponse({ error: 'Alat evakuasi tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: EvacuationEquipmentItem = {
        ...list[idx],
        ...(body as Partial<EvacuationEquipmentItem>),
        id,
        updatedAt: now,
      };
      list[idx] = updated;
      store.evacuationEquipment = list;
      persistStore(store);
      return jsonResponse({ item: updated });
    }
    if (method === 'DELETE') {
      store.evacuationEquipment = list.filter((i) => i.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 18. FIRE DRILL REPORTS & DOCUMENT DOWNLOAD
  if (pathname === '/api/fire-drill' && method === 'POST') {
    const list = store.fireDrillReports ?? [];
    const year = new Date().getFullYear();
    const code =
      typeof body.code === 'string' && body.code.trim()
        ? body.code.trim()
        : getNextCode(
            store,
            `fire-drill:${year}`,
            `FD-MHKN-${year}-`,
            list.map((r) => r.code)
          );
    const id = generateId('fd');
    let documentMeta: FireDrillReport['document'];
    const upload = body.documentUpload as
      | { fileName: string; mimeType: string; base64Data: string }
      | undefined;
    if (upload && upload.base64Data) {
      const storedFileName = `${id}-${upload.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const sizeBytes = Math.floor((upload.base64Data.length * 3) / 4);
      saveBinaryFile(`firedrill:${id}`, {
        fileName: upload.fileName,
        mimeType: upload.mimeType || 'application/octet-stream',
        sizeBytes,
        base64Data: upload.base64Data,
      });
      documentMeta = {
        fileName: upload.fileName,
        mimeType: upload.mimeType || 'application/octet-stream',
        sizeBytes,
        uploadedAt: now,
        storedFileName,
      };
    }
    const report: FireDrillReport = {
      id,
      code,
      judulKegiatan: String(body.judulKegiatan || 'Laporan Fire Drill').trim(),
      tanggal: String(body.tanggal || now.slice(0, 10)),
      waktu: typeof body.waktu === 'string' ? body.waktu : undefined,
      lokasi: String(body.lokasi || 'Area MHKN').trim(),
      skenario: (body.skenario as FireDrillReport['skenario']) || 'Laporan Fire Drill',
      jumlahPeserta: Number(body.jumlahPeserta) || 0,
      unitPeserta: String(body.unitPeserta || 'Seluruh Unit').trim(),
      waktuEvakuasi: typeof body.waktuEvakuasi === 'string' ? body.waktuEvakuasi : undefined,
      koordinator: String(body.koordinator || actor.name).trim(),
      ringkasan: String(body.ringkasan || '').trim(),
      evaluasi: typeof body.evaluasi === 'string' ? body.evaluasi : undefined,
      rekomendasi: typeof body.rekomendasi === 'string' ? body.rekomendasi : undefined,
      status: (body.status as FireDrillReport['status']) || 'Terverifikasi',
      verifiedBy: body.status === 'Terverifikasi' ? actor.name : undefined,
      verifiedAt: body.status === 'Terverifikasi' ? now : undefined,
      document: documentMeta,
      photoDataUrl: typeof body.photoDataUrl === 'string' ? body.photoDataUrl : undefined,
      photoName: typeof body.photoName === 'string' ? body.photoName : undefined,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
    };
    store.fireDrillReports = [report, ...list];
    persistStore(store);
    return jsonResponse({ report }, 201);
  }
  const fireDrillDocMatch = pathname.match(/^\/api\/fire-drill\/([^/]+)\/document$/);
  if (fireDrillDocMatch && method === 'GET') {
    const id = decodeURIComponent(fireDrillDocMatch[1]);
    const stored = getBinaryFile(`firedrill:${id}`);
    if (!stored) {
      return jsonResponse({ error: 'Berkas laporan Fire Drill tidak ditemukan di penyimpanan browser.' }, 404);
    }
    const bytes = decodeBase64ToBytes(stored.base64Data);
    return new Response(bytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': stored.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${stored.fileName}"`,
      },
    });
  }
  const fireDrillMatch = pathname.match(/^\/api\/fire-drill\/([^/]+)$/);
  if (fireDrillMatch) {
    const id = decodeURIComponent(fireDrillMatch[1]);
    const list = store.fireDrillReports ?? [];
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return jsonResponse({ error: 'Laporan Fire Drill tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      let nextDoc = list[idx].document;
      if (body.removeDocument) {
        deleteBinaryFile(`firedrill:${id}`);
        nextDoc = undefined;
      }
      const upload = body.documentUpload as
        | { fileName: string; mimeType: string; base64Data: string }
        | undefined;
      if (upload && upload.base64Data) {
        const storedFileName = `${id}-${upload.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const sizeBytes = Math.floor((upload.base64Data.length * 3) / 4);
        saveBinaryFile(`firedrill:${id}`, {
          fileName: upload.fileName,
          mimeType: upload.mimeType || 'application/octet-stream',
          sizeBytes,
          base64Data: upload.base64Data,
        });
        nextDoc = {
          fileName: upload.fileName,
          mimeType: upload.mimeType || 'application/octet-stream',
          sizeBytes,
          uploadedAt: now,
          storedFileName,
        };
      }
      const { documentUpload: _du, removeDocument: _rd, ...rest } = body;
      void _du;
      void _rd;
      const updated: FireDrillReport = {
        ...list[idx],
        ...(rest as Partial<FireDrillReport>),
        id,
        code: list[idx].code,
        document: nextDoc,
        updatedAt: now,
      };
      list[idx] = updated;
      store.fireDrillReports = list;
      persistStore(store);
      return jsonResponse({ report: updated });
    }
    if (method === 'DELETE') {
      deleteBinaryFile(`firedrill:${id}`);
      store.fireDrillReports = list.filter((r) => r.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 19. APD INVENTORY & APD USAGE
  if (pathname === '/api/apd-inventory' && method === 'POST') {
    const list = store.apdInventory ?? [];
    const nextNo = list.reduce((max, i) => Math.max(max, i.no || 0), 0) + 1;
    const item: ApdInventoryItem = {
      id: generateId('apd'),
      no: Number(body.no) || nextNo,
      displayNo: String(body.displayNo || nextNo),
      posisi: String(body.posisi || 'Ruang HSE').trim(),
      jenis: String(body.jenis || 'Helm / Sarung Tangan').trim(),
      jumlah: Number(body.jumlah) || 1,
      satuan: (body.satuan as ApdInventoryItem['satuan']) || 'PCS',
      jumlahText:
        typeof body.jumlahText === 'string' && body.jumlahText.trim()
          ? body.jumlahText.trim()
          : undefined,
      kondisi: (body.kondisi as ApdInventoryItem['kondisi']) || 'LAYAK PAKAI',
      keterangan:
        typeof body.keterangan === 'string' ? body.keterangan.trim() : 'LAYAK PAKAI',
      pic: typeof body.pic === 'string' ? body.pic : actor.name,
      updatedAt: now,
    };
    store.apdInventory = [...list, item];
    persistStore(store);
    return jsonResponse({ item }, 201);
  }
  const apdInvMatch = pathname.match(/^\/api\/apd-inventory\/([^/]+)$/);
  if (apdInvMatch) {
    const id = decodeURIComponent(apdInvMatch[1]);
    const list = store.apdInventory ?? [];
    const idx = list.findIndex((i) => i.id === id);
    if (idx === -1) return jsonResponse({ error: 'Item APD tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: ApdInventoryItem = { ...list[idx], ...(body as Partial<ApdInventoryItem>), id, updatedAt: now };
      list[idx] = updated;
      store.apdInventory = list;
      persistStore(store);
      return jsonResponse({ item: updated });
    }
    if (method === 'DELETE') {
      store.apdInventory = list.filter((i) => i.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  if (pathname === '/api/apd-usage' && method === 'POST') {
    const list = store.apdUsages ?? [];
    const year = new Date().getFullYear();
    const code = getNextCode(
      store,
      `apd-usage:${year}`,
      `APD-USE-${year}-`,
      list.map((u) => u.code)
    );
    const usage: ApdUsageRecord = {
      id: generateId('apd-use'),
      code,
      apdItemId: String(body.apdItemId || ''),
      apdJenis: String(body.apdJenis || 'APD').trim(),
      apdPosisi: String(body.apdPosisi || 'Ruang HSE').trim(),
      jumlah: Number(body.jumlah) || 1,
      satuan: (body.satuan as ApdUsageRecord['satuan']) || 'PCS',
      usageType: (body.usageType as ApdUsageRecord['usageType']) || 'Dipinjam / Pakai Ulang',
      pemakaiNama: String(body.pemakaiNama || actor.name).trim(),
      pemakaiUnit: String(body.pemakaiUnit || 'Unit Kerja').trim(),
      tanggalPakai: String(body.tanggalPakai || now.slice(0, 10)),
      waktuPakai: typeof body.waktuPakai === 'string' ? body.waktuPakai : undefined,
      lokasiPekerjaan: String(body.lokasiPekerjaan || 'Area MHKN').trim(),
      keperluan: String(body.keperluan || '').trim(),
      kondisiAwal: (body.kondisiAwal as ApdUsageRecord['kondisiAwal']) || 'Baik & Layak Pakai',
      status:
        (body.status as ApdUsageRecord['status']) ||
        (body.usageType === 'Habis Pakai' ? 'Habis Pakai' : 'Sedang Dipakai'),
      catatan: typeof body.catatan === 'string' ? body.catatan : undefined,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
    };
    store.apdUsages = [usage, ...list];
    persistStore(store);
    return jsonResponse({ usage }, 201);
  }
  const apdUsageMatch = pathname.match(/^\/api\/apd-usage\/([^/]+)$/);
  if (apdUsageMatch) {
    const id = decodeURIComponent(apdUsageMatch[1]);
    const list = store.apdUsages ?? [];
    const idx = list.findIndex((u) => u.id === id);
    if (idx === -1) return jsonResponse({ error: 'Catatan pemakaian APD tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: ApdUsageRecord = { ...list[idx], ...(body as Partial<ApdUsageRecord>), id, code: list[idx].code, updatedAt: now };
      list[idx] = updated;
      store.apdUsages = list;
      persistStore(store);
      return jsonResponse({ usage: updated });
    }
    if (method === 'DELETE') {
      store.apdUsages = list.filter((u) => u.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 20. TENANTS
  if (pathname === '/api/tenants' && method === 'POST') {
    const list = store.tenants ?? [];
    const tenant: TenantProfile = {
      id: generateId('tenant'),
      code: getNextCode(store, `tenant:${new Date().getFullYear()}`, `TENANT-${new Date().getFullYear()}-`, list.map((t) => t.code || '')),
      name: String(body.name || 'Tenant Baru').trim(),
      location: String(body.location || 'Lantai 1').trim(),
      picName: String(body.picName || '-').trim(),
      category: String(body.category || 'Food & Beverage').trim(),
      status: body.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      createdAt: now,
      createdBy: actor.name,
    };
    store.tenants = [...list, tenant];
    persistStore(store);
    return jsonResponse({ tenant }, 201);
  }
  const tenantMatch = pathname.match(/^\/api\/tenants\/([^/]+)$/);
  if (tenantMatch) {
    const id = decodeURIComponent(tenantMatch[1]);
    const list = store.tenants ?? [];
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) return jsonResponse({ error: 'Tenant tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: TenantProfile = { ...list[idx], ...(body as Partial<TenantProfile>), id, code: list[idx].code };
      list[idx] = updated;
      store.tenants = list;
      persistStore(store);
      return jsonResponse({ tenant: updated });
    }
    if (method === 'DELETE') {
      store.tenants = list.filter((t) => t.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 21. DOMESTIC WASTE
  if (pathname === '/api/domestic-waste' && method === 'GET') {
    const entries = store.domesticWaste ?? [];
    return jsonResponse({
      entries:
        session?.accessRole === 'cleaning'
          ? entries.filter((e) => e.createdByUsername === 'cleaning')
          : entries,
    });
  }
  if (pathname === '/api/domestic-waste' && method === 'POST') {
    const list = store.domesticWaste ?? [];
    const nextNo = list.reduce((max, w) => Math.max(max, w.no || 0), 0) + 1;
    const dateIso = String(body.date || now.slice(0, 10));
    const toNullableNum = (v: unknown): number | null =>
      v === null || v === undefined || v === '' ? null : Number(v);
    const entry: DomesticWasteEntry = {
      id: generateId('waste'),
      code: getNextCode(store, `sampah-domestik:${new Date().getFullYear()}`, `SD-MHKN-${new Date().getFullYear()}-`, list.map((w) => w.code || '')),
      no: Number(body.no) || nextNo,
      date: dateIso,
      dateLabel: String(body.dateLabel || formatIsoToExcelDate(dateIso)),
      periodLabel: String(body.periodLabel || derivePeriodLabelFromIso(dateIso)),
      sumberSampah: String(body.sumberSampah || 'All Area').trim(),
      kardusKg: toNullableNum(body.kardusKg),
      botolKg: toNullableNum(body.botolKg),
      kertasKg: toNullableNum(body.kertasKg),
      daurUlangLainnyaKg: toNullableNum(body.daurUlangLainnyaKg),
      residuKg: toNullableNum(body.residuKg),
      mudahTeruraiKg: toNullableNum(body.mudahTeruraiKg),
      petugas: String(body.petugas || actor.name).trim(),
      petugasParaf:
        typeof body.petugasParaf === 'string' && body.petugasParaf.trim()
          ? body.petugasParaf.trim()
          : undefined,
      olahDaurUlangKg: toNullableNum(body.olahDaurUlangKg),
      olahResiduKg: toNullableNum(body.olahResiduKg),
      olahMudahTeruraiKg: toNullableNum(body.olahMudahTeruraiKg),
      namaPerusahaan:
        typeof body.namaPerusahaan === 'string' ? body.namaPerusahaan : undefined,
      penanggungJawabTps:
        typeof body.penanggungJawabTps === 'string' ? body.penanggungJawabTps : undefined,
      ...normalizeHseParafFields({}, body, now),
      createdByUsername: session?.username,
      updatedAt: now,
    };
    store.domesticWaste = [...list, entry];
    persistStore(store);
    return jsonResponse({ entry }, 201);
  }
  if (pathname === '/api/domestic-waste/import' && method === 'POST') {
    const incoming = Array.isArray(body.entries) ? (body.entries as Partial<DomesticWasteEntry>[]) : [];
    const existing = store.domesticWaste ?? [];
    let nextNo = existing.reduce((max, w) => Math.max(max, w.no || 0), 0) + 1;
    const toNullableNum = (v: unknown): number | null =>
      v === null || v === undefined || v === '' ? null : Number(v);
    const created: DomesticWasteEntry[] = incoming.map((item) => {
      const dateIso = String(item.date || now.slice(0, 10));
      return {
        id: generateId('waste'),
        code: item.code?.trim() ? item.code.trim() : getNextCode(store, `sampah-domestik:${new Date().getFullYear()}`, `SD-MHKN-${new Date().getFullYear()}-`, existing.map((w) => w.code || '')),
        no: Number(item.no) || nextNo++,
        date: dateIso,
        dateLabel: String(item.dateLabel || formatIsoToExcelDate(dateIso)),
        periodLabel: String(item.periodLabel || derivePeriodLabelFromIso(dateIso)),
        sumberSampah: String(item.sumberSampah || 'All Area').trim(),
        kardusKg: toNullableNum(item.kardusKg),
        botolKg: toNullableNum(item.botolKg),
        kertasKg: toNullableNum(item.kertasKg),
        daurUlangLainnyaKg: toNullableNum(item.daurUlangLainnyaKg),
        residuKg: toNullableNum(item.residuKg),
        mudahTeruraiKg: toNullableNum(item.mudahTeruraiKg),
        petugas: String(item.petugas || actor.name).trim(),
        petugasParaf:
          typeof item.petugasParaf === 'string' && item.petugasParaf.trim()
            ? item.petugasParaf.trim()
            : undefined,
        olahDaurUlangKg: toNullableNum(item.olahDaurUlangKg),
        olahResiduKg: toNullableNum(item.olahResiduKg),
        olahMudahTeruraiKg: toNullableNum(item.olahMudahTeruraiKg),
        namaPerusahaan:
          typeof item.namaPerusahaan === 'string' ? item.namaPerusahaan : undefined,
        penanggungJawabTps:
          typeof item.penanggungJawabTps === 'string' ? item.penanggungJawabTps : undefined,
        ...normalizeHseParafFields(
          {},
          item as unknown as Record<string, unknown>,
          now
        ),
        updatedAt: now,
      };
    });
    store.domesticWaste = [...existing, ...created];
    persistStore(store);
    return jsonResponse({ entries: created, importedCount: created.length });
  }
  const wasteParafMatch = pathname.match(/^\/api\/domestic-waste\/([^/]+)\/hse-paraf$/);
  if (wasteParafMatch) {
    const id = decodeURIComponent(wasteParafMatch[1]);
    const list = store.domesticWaste ?? [];
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return jsonResponse({ error: 'Data sampah domestik tidak ditemukan.' }, 404);
    if (actor.role !== 'ADMIN' && actor.role !== 'VERIFIKATOR') {
      return jsonResponse(
        { error: 'Hanya HSE (Admin/Verifikator) yang dapat memaraf entri logbook.' },
        403
      );
    }
    if (method === 'POST') {
      const invalid = validateHseParafBody(body);
      if (invalid) return jsonResponse(invalid, 400);
      const updated: DomesticWasteEntry = {
        ...list[idx],
        ...normalizeHseParafFields(list[idx], body, now),
        updatedAt: now,
      };
      list[idx] = updated;
      store.domesticWaste = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
    if (method === 'DELETE') {
      const updated: DomesticWasteEntry = {
        ...list[idx],
        hseParaf: undefined,
        hseParafName: undefined,
        hseParafTitle: undefined,
        hseParafAt: undefined,
        updatedAt: now,
      };
      list[idx] = updated;
      store.domesticWaste = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
  }

  const wasteMatch = pathname.match(/^\/api\/domestic-waste\/([^/]+)$/);
  if (wasteMatch) {
    const id = decodeURIComponent(wasteMatch[1]);
    const list = store.domesticWaste ?? [];
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return jsonResponse({ error: 'Data sampah domestik tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const dateIso = String(body.date || list[idx].date);
      const updated: DomesticWasteEntry = {
        ...list[idx],
        ...(body as Partial<DomesticWasteEntry>),
        ...normalizeHseParafFields(list[idx], body, now),
        createdByUsername: list[idx].createdByUsername,
        id,
        date: dateIso,
        dateLabel: String(body.dateLabel || formatIsoToExcelDate(dateIso)),
        periodLabel: String(body.periodLabel || derivePeriodLabelFromIso(dateIso)),
        updatedAt: now,
      };
      list[idx] = updated;
      store.domesticWaste = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
    if (method === 'DELETE') {
      store.domesticWaste = list.filter((w) => w.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 21B. LIMBAH B3 LOGBOOK NERACA (PAPERLESS DAILY INPUT + TRANSPORTER PICKUP)
  if (pathname === '/api/b3-waste' && method === 'GET') {
    const entries = store.b3WasteLogbook ?? [];
    return jsonResponse({
      entries:
        session?.accessRole === 'cleaning'
          ? entries.filter((e) => e.createdByUsername === 'cleaning')
          : entries,
    });
  }
  if (pathname === '/api/b3-waste' && method === 'POST') {
    const list = store.b3WasteLogbook ?? [];
    const nextNo = list.reduce((max, w) => Math.max(max, w.no || 0), 0) + 1;
    const tanggalMasuk = String(body.tanggalMasuk || now.slice(0, 10));
    const jenisLimbah = normalizeB3JenisLimbah(String(body.jenisLimbah || 'Medis Padat'));
    const maksSimpanHari =
      Number(body.maksSimpanHari) > 0
        ? Math.round(Number(body.maksSimpanHari))
        : inferDefaultStorageDays(jenisLimbah);
    const hasKg = body.jumlahKg !== undefined && body.jumlahKg !== null && body.jumlahKg !== '';
    const hasTon = body.jumlahTon !== undefined && body.jumlahTon !== null && body.jumlahTon !== '';
    const jumlahKg = hasKg
      ? roundB3Kg(Number(body.jumlahKg) || 0)
      : hasTon
        ? tonToKg(Number(body.jumlahTon) || 0)
        : 0;
    const jumlahTon = hasTon ? roundTon(Number(body.jumlahTon) || 0) : kgToTon(jumlahKg);
    const tanggalKeluar =
      typeof body.tanggalKeluar === 'string' && body.tanggalKeluar.trim()
        ? body.tanggalKeluar.trim()
        : undefined;
    const entry: B3WasteLogbookEntry = {
      id: generateId('b3log'),
      code: getNextCode(store, `limbah-b3:${new Date().getFullYear()}`, `B3LOG-MHKN-${new Date().getFullYear()}-`, list.map((w) => w.code || '')),
      no: Number(body.no) || nextNo,
      periodLabel: String(body.periodLabel || deriveB3PeriodLabelFromIso(tanggalMasuk)),
      jenisLimbah,
      tanggalMasuk,
      sumberLimbah: String(body.sumberLimbah || 'All Area').trim(),
      jumlahKg,
      jumlahTon,
      maksSimpanHari,
      maksSimpanTanggal: String(body.maksSimpanTanggal || addDaysIso(tanggalMasuk, maksSimpanHari)),
      pickupBatchId:
        typeof body.pickupBatchId === 'string' && body.pickupBatchId.trim()
          ? body.pickupBatchId.trim()
          : tanggalKeluar
            ? `pickup-${tanggalKeluar}`
            : undefined,
      tanggalKeluar,
      jumlahKeluarTon:
        body.jumlahKeluarTon !== undefined && body.jumlahKeluarTon !== null && body.jumlahKeluarTon !== ''
          ? roundTon(Number(body.jumlahKeluarTon) || 0)
          : tanggalKeluar
            ? jumlahTon
            : null,
      tujuanPenyerahan:
        typeof body.tujuanPenyerahan === 'string' && body.tujuanPenyerahan.trim()
          ? body.tujuanPenyerahan.trim()
          : undefined,
      nomorManifest:
        typeof body.nomorManifest === 'string' && body.nomorManifest.trim()
          ? body.nomorManifest.trim()
          : undefined,
      sisaTpsKg:
        body.sisaTpsKg !== undefined && body.sisaTpsKg !== null && body.sisaTpsKg !== ''
          ? roundB3Kg(Number(body.sisaTpsKg) || 0)
          : tanggalKeluar
            ? 0
            : jumlahKg,
      keterangan:
        typeof body.keterangan === 'string' && body.keterangan.trim()
          ? body.keterangan.trim()
          : undefined,
      petugas: String(body.petugas || actor.name).trim(),
      petugasParaf:
        typeof body.petugasParaf === 'string' && body.petugasParaf.trim()
          ? body.petugasParaf.trim()
          : undefined,
      ...normalizeHseParafFields({}, body, now),
      createdByUsername: session?.username,
      updatedAt: now,
    };
    store.b3WasteLogbook = [...list, entry];
    persistStore(store);
    return jsonResponse({ entry }, 201);
  }
  if (pathname === '/api/b3-waste/import' && method === 'POST') {
    const incoming = Array.isArray(body.entries)
      ? (body.entries as Partial<B3WasteLogbookEntry>[])
      : [];
    const existing = store.b3WasteLogbook ?? [];
    let nextNo = existing.reduce((max, w) => Math.max(max, w.no || 0), 0) + 1;
    const created: B3WasteLogbookEntry[] = incoming.map((item) => {
      const tanggalMasuk = String(item.tanggalMasuk || now.slice(0, 10));
      const jenisLimbah = normalizeB3JenisLimbah(String(item.jenisLimbah || 'Medis Padat'));
      const maksSimpanHari =
        Number(item.maksSimpanHari) > 0
          ? Math.round(Number(item.maksSimpanHari))
          : inferDefaultStorageDays(jenisLimbah);
      const hasKg = item.jumlahKg !== undefined && item.jumlahKg !== null;
      const hasTon = item.jumlahTon !== undefined && item.jumlahTon !== null;
      const jumlahKg = hasKg
        ? roundB3Kg(Number(item.jumlahKg) || 0)
        : hasTon
          ? tonToKg(Number(item.jumlahTon) || 0)
          : 0;
      const jumlahTon = hasTon ? roundTon(Number(item.jumlahTon) || 0) : kgToTon(jumlahKg);
      const tanggalKeluar =
        typeof item.tanggalKeluar === 'string' && item.tanggalKeluar.trim()
          ? item.tanggalKeluar.trim()
          : undefined;
      return {
        id: generateId('b3log'),
        code: item.code?.trim() ? item.code.trim() : getNextCode(store, `limbah-b3:${new Date().getFullYear()}`, `B3LOG-MHKN-${new Date().getFullYear()}-`, existing.map((w) => w.code || '')),
        no: Number(item.no) || nextNo++,
        periodLabel: String(item.periodLabel || deriveB3PeriodLabelFromIso(tanggalMasuk)),
        jenisLimbah,
        tanggalMasuk,
        sumberLimbah: String(item.sumberLimbah || 'All Area').trim(),
        jumlahKg,
        jumlahTon,
        maksSimpanHari,
        maksSimpanTanggal: String(item.maksSimpanTanggal || addDaysIso(tanggalMasuk, maksSimpanHari)),
        pickupBatchId:
          typeof item.pickupBatchId === 'string' && item.pickupBatchId.trim()
            ? item.pickupBatchId.trim()
            : tanggalKeluar
              ? `pickup-${tanggalKeluar}`
              : undefined,
        tanggalKeluar,
        jumlahKeluarTon:
          item.jumlahKeluarTon !== undefined && item.jumlahKeluarTon !== null
            ? roundTon(Number(item.jumlahKeluarTon) || 0)
            : tanggalKeluar
              ? jumlahTon
              : null,
        tujuanPenyerahan:
          typeof item.tujuanPenyerahan === 'string' && item.tujuanPenyerahan.trim()
            ? item.tujuanPenyerahan.trim()
            : undefined,
        nomorManifest:
          typeof item.nomorManifest === 'string' && item.nomorManifest.trim()
            ? item.nomorManifest.trim()
            : undefined,
        sisaTpsKg:
          item.sisaTpsKg !== undefined && item.sisaTpsKg !== null
            ? roundB3Kg(Number(item.sisaTpsKg) || 0)
            : tanggalKeluar
              ? 0
              : jumlahKg,
        keterangan:
          typeof item.keterangan === 'string' && item.keterangan.trim()
            ? item.keterangan.trim()
            : undefined,
        petugas: String(item.petugas || actor.name).trim(),
        petugasParaf:
          typeof item.petugasParaf === 'string' && item.petugasParaf.trim()
            ? item.petugasParaf.trim()
            : undefined,
        ...normalizeHseParafFields(
          {},
          item as unknown as Record<string, unknown>,
          now
        ),
        updatedAt: now,
      };
    });
    store.b3WasteLogbook = [...existing, ...created];
    persistStore(store);
    return jsonResponse({ entries: created, importedCount: created.length });
  }
  if (pathname === '/api/b3-waste/pickup' && method === 'POST') {
    const entryIds = Array.isArray(body.entryIds)
      ? body.entryIds.map((id) => String(id))
      : [];
    const tanggalKeluar = String(body.tanggalKeluar || now.slice(0, 10)).trim();
    const tujuanPenyerahan = String(body.tujuanPenyerahan || 'PT Wastec International').trim();
    const nomorManifest = String(body.nomorManifest || '').trim();
    const sisaTpsKg =
      body.sisaTpsKg !== undefined && body.sisaTpsKg !== null && body.sisaTpsKg !== ''
        ? roundB3Kg(Number(body.sisaTpsKg) || 0)
        : 0;
    const keterangan =
      typeof body.keterangan === 'string' && body.keterangan.trim()
        ? body.keterangan.trim()
        : undefined;
    if (entryIds.length === 0) {
      return jsonResponse({ error: 'Pilih minimal satu baris limbah B3 untuk diangkut.' }, 400);
    }
    const idSet = new Set(entryIds);
    const list = store.b3WasteLogbook ?? [];
    const targetRows = list.filter((e) => idSet.has(e.id));
    if (targetRows.length === 0) {
      return jsonResponse({ error: 'Baris limbah B3 yang dipilih tidak ditemukan.' }, 404);
    }
    const batchId = generateId(`pickup-${tanggalKeluar}`);
    const totalKeluarTon = roundTon(targetRows.reduce((s, r) => s + (r.jumlahTon || 0), 0));
    const updatedList = list.map((e) =>
      idSet.has(e.id)
        ? {
            ...e,
            pickupBatchId: batchId,
            tanggalKeluar,
            jumlahKeluarTon: totalKeluarTon,
            tujuanPenyerahan,
            nomorManifest: nomorManifest || undefined,
            sisaTpsKg,
            keterangan: keterangan ?? e.keterangan,
            updatedAt: now,
          }
        : e
    );
    store.b3WasteLogbook = updatedList;
    persistStore(store);
    return jsonResponse({
      entries: updatedList,
      updatedCount: targetRows.length,
      pickupBatchId: batchId,
      totalKeluarTon,
    });
  }
  const b3WasteParafMatch = pathname.match(/^\/api\/b3-waste\/([^/]+)\/hse-paraf$/);
  if (b3WasteParafMatch) {
    const id = decodeURIComponent(b3WasteParafMatch[1]);
    const list = store.b3WasteLogbook ?? [];
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return jsonResponse({ error: 'Data logbook limbah B3 tidak ditemukan.' }, 404);
    if (actor.role !== 'ADMIN' && actor.role !== 'VERIFIKATOR') {
      return jsonResponse(
        { error: 'Hanya HSE (Admin/Verifikator) yang dapat memaraf entri logbook.' },
        403
      );
    }
    if (method === 'POST') {
      const invalid = validateHseParafBody(body);
      if (invalid) return jsonResponse(invalid, 400);
      const updated: B3WasteLogbookEntry = {
        ...list[idx],
        ...normalizeHseParafFields(list[idx], body, now),
        updatedAt: now,
      };
      list[idx] = updated;
      store.b3WasteLogbook = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
    if (method === 'DELETE') {
      const updated: B3WasteLogbookEntry = {
        ...list[idx],
        hseParaf: undefined,
        hseParafName: undefined,
        hseParafTitle: undefined,
        hseParafAt: undefined,
        updatedAt: now,
      };
      list[idx] = updated;
      store.b3WasteLogbook = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
  }

  const b3WasteMatch = pathname.match(/^\/api\/b3-waste\/([^/]+)$/);
  if (b3WasteMatch) {
    const id = decodeURIComponent(b3WasteMatch[1]);
    const list = store.b3WasteLogbook ?? [];
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return jsonResponse({ error: 'Data logbook limbah B3 tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const prev = list[idx];
      const tanggalMasuk = String(body.tanggalMasuk || prev.tanggalMasuk);
      const jenisLimbah = body.jenisLimbah
        ? normalizeB3JenisLimbah(String(body.jenisLimbah))
        : prev.jenisLimbah;
      const maksSimpanHari =
        body.maksSimpanHari !== undefined && Number(body.maksSimpanHari) > 0
          ? Math.round(Number(body.maksSimpanHari))
          : prev.maksSimpanHari;
      const hasKg = body.jumlahKg !== undefined && body.jumlahKg !== null && body.jumlahKg !== '';
      const hasTon = body.jumlahTon !== undefined && body.jumlahTon !== null && body.jumlahTon !== '';
      const jumlahKg = hasKg
        ? roundB3Kg(Number(body.jumlahKg) || 0)
        : hasTon
          ? tonToKg(Number(body.jumlahTon) || 0)
          : prev.jumlahKg;
      const jumlahTon = hasTon
        ? roundTon(Number(body.jumlahTon) || 0)
        : hasKg
          ? kgToTon(jumlahKg)
          : prev.jumlahTon;
      const updated: B3WasteLogbookEntry = {
        ...prev,
        ...(body as Partial<B3WasteLogbookEntry>),
        ...normalizeHseParafFields(prev, body, now),
        createdByUsername: prev.createdByUsername,
        id,
        jenisLimbah,
        tanggalMasuk,
        periodLabel: String(body.periodLabel || deriveB3PeriodLabelFromIso(tanggalMasuk)),
        jumlahKg,
        jumlahTon,
        maksSimpanHari,
        maksSimpanTanggal: String(
          body.maksSimpanTanggal || addDaysIso(tanggalMasuk, maksSimpanHari)
        ),
        updatedAt: now,
      };
      list[idx] = updated;
      store.b3WasteLogbook = list;
      persistStore(store);
      return jsonResponse({ entry: updated });
    }
    if (method === 'DELETE') {
      store.b3WasteLogbook = list.filter((w) => w.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 22. ARCHIVE FOLDERS, DOCUMENTS & ASSIGNMENTS
  if (pathname === '/api/archive/folders' && method === 'POST') {
    const list = store.archiveFolders ?? [];
    const name = String(body.name || '').trim();
    if (!name) return jsonResponse({ error: 'Nama folder wajib diisi.' }, 400);
    const folder: ArchiveFolder = {
      id: generateId('fld'),
      name,
      description: typeof body.description === 'string' ? body.description.trim() : undefined,
      color: (body.color as ArchiveFolderColor) || 'blue',
      parentId: typeof body.parentId === 'string' ? body.parentId : null,
      createdBy: actor.name,
      createdById: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    store.archiveFolders = [...list, folder];
    persistStore(store);
    return jsonResponse({ folder }, 201);
  }
  const archiveFolderMatch = pathname.match(/^\/api\/archive\/folders\/([^/]+)$/);
  if (archiveFolderMatch) {
    const id = decodeURIComponent(archiveFolderMatch[1]);
    const list = store.archiveFolders ?? [];
    const idx = list.findIndex((f) => f.id === id);
    if (idx === -1) return jsonResponse({ error: 'Folder tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: ArchiveFolder = {
        ...list[idx],
        ...(body as Partial<ArchiveFolder>),
        id,
        updatedAt: now,
      };
      list[idx] = updated;
      store.archiveFolders = list;
      persistStore(store);
      return jsonResponse({ folder: updated });
    }
    if (method === 'DELETE') {
      const fallbackParentId = list[idx].parentId ?? null;
      store.archiveFolders = list
        .filter((f) => f.id !== id)
        .map((f) => (f.parentId === id ? { ...f, parentId: fallbackParentId } : f));
      store.archiveDocuments = (store.archiveDocuments ?? []).map((d) =>
        d.folderId === id ? { ...d, folderId: fallbackParentId } : d
      );
      const nextAssignments = { ...(store.archiveFolderAssignments ?? {}) };
      for (const k of Object.keys(nextAssignments)) {
        if (nextAssignments[k] === id) {
          if (fallbackParentId) nextAssignments[k] = fallbackParentId;
          else delete nextAssignments[k];
        }
      }
      store.archiveFolderAssignments = nextAssignments;
      persistStore(store);
      return jsonResponse({ ok: true, fallbackParentId });
    }
  }

  if (pathname === '/api/archive/documents' && method === 'POST') {
    const list = store.archiveDocuments ?? [];
    const file = body.file as { fileName?: string; mimeType?: string; base64Data?: string } | undefined;
    if (!file || !file.fileName || !file.base64Data) {
      return jsonResponse({ error: 'Berkas dokumen wajib dilampirkan.' }, 400);
    }
    const id = generateId('doc');
    const year = new Date().getFullYear();
    const docNumber = getNextCode(
      store,
      `archive-doc:${year}`,
      `ARS-MHKN-${year}-`,
      list.map((d) => d.docNumber || '')
    );
    const sizeBytes = Math.floor((file.base64Data.length * 3) / 4);
    const storedFileName = `${id}-${file.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    saveBinaryFile(`archive:${id}`, {
      fileName: file.fileName,
      mimeType: file.mimeType || 'application/octet-stream',
      sizeBytes,
      base64Data: file.base64Data,
    });
    const document: ArchiveDocument = {
      id,
      docNumber,
      folderId: typeof body.folderId === 'string' ? body.folderId : null,
      title: String(body.title || file.fileName).trim(),
      description: typeof body.description === 'string' ? body.description.trim() : undefined,
      category: typeof body.category === 'string' ? body.category.trim() : 'Dokumen Umum',
      fileName: file.fileName,
      mimeType: file.mimeType || 'application/octet-stream',
      sizeBytes,
      storedFileName,
      uploadedBy: actor.name,
      uploadedById: actor.id,
      uploadedAt: now,
      updatedAt: now,
    };
    store.archiveDocuments = [document, ...list];
    persistStore(store);
    return jsonResponse({ document }, 201);
  }
  const archiveDocFileMatch = pathname.match(/^\/api\/archive\/documents\/([^/]+)\/file$/);
  if (archiveDocFileMatch && method === 'GET') {
    const id = decodeURIComponent(archiveDocFileMatch[1]);
    const stored = getBinaryFile(`archive:${id}`);
    if (!stored) {
      return jsonResponse(
        { error: 'Berkas dokumen tidak ditemukan di penyimpanan browser. Silakan unggah ulang jika diperlukan.' },
        404
      );
    }
    const bytes = decodeBase64ToBytes(stored.base64Data);
    return new Response(bytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': stored.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${stored.fileName}"`,
      },
    });
  }
  const archiveDocMatch = pathname.match(/^\/api\/archive\/documents\/([^/]+)$/);
  if (archiveDocMatch) {
    const id = decodeURIComponent(archiveDocMatch[1]);
    const list = store.archiveDocuments ?? [];
    const idx = list.findIndex((d) => d.id === id);
    if (idx === -1) return jsonResponse({ error: 'Dokumen arsip tidak ditemukan.' }, 404);
    if (method === 'PATCH') {
      const updated: ArchiveDocument = {
        ...list[idx],
        ...(body as Partial<ArchiveDocument>),
        id,
        // Nomor dokumen arsip tidak berubah sesudah pertama disimpan.
        docNumber: list[idx].docNumber,
        updatedAt: now,
      };
      list[idx] = updated;
      store.archiveDocuments = list;
      persistStore(store);
      return jsonResponse({ document: updated });
    }
    if (method === 'DELETE') {
      deleteBinaryFile(`archive:${id}`);
      store.archiveDocuments = list.filter((d) => d.id !== id);
      persistStore(store);
      return jsonResponse({ ok: true });
    }
  }

  if (pathname === '/api/archive/assignments' && method === 'PATCH') {
    const docKey = String(body.docKey || '');
    const folderId = typeof body.folderId === 'string' ? body.folderId : null;
    if (!docKey) return jsonResponse({ error: 'docKey tidak valid.' }, 400);
    const next = { ...(store.archiveFolderAssignments ?? {}) };
    if (folderId) next[docKey] = folderId;
    else delete next[docKey];
    store.archiveFolderAssignments = next;
    persistStore(store);
    return jsonResponse({ ok: true, archiveFolderAssignments: next });
  }

  return jsonResponse({ error: `Endpoint lokal tidak ditemukan: ${method} ${pathname}` }, 404);
}

/**
 * Pembungkus sinkronisasi modul ke Google Sheets + Drive —
 * program migrasi database bertahap per modul (logbook,
 * insiden, ceklis, tenant, ronde, penilaian HSI/HVA/FSRA,
 * komiteK3, antrean, pengaturan, dan modul lain (peminjaman,
 * izinKerja, proteksiLain, kedaruratan, arsip, recordLain)
 * selesai).
 * Workbook penilaian dan antrean verifikator tidak lewat jalur
 * API ini: tarikannya berjalan saat bootstrap ke localStorage
 * masing-masing dan dorongannya dari fungsi save workbook
 * (penilaianSheets) / saveExportQueue (antreanSheets). Daftar
 * penandatangan export dan penerima verifikator (modul
 * pengaturan) sama: tarikan bootstrap ke localStorage daftar
 * itu, dorongan dari fungsi save daftarnya
 * (pengaturanSheets).
 *
 * Saat saklar modul = Sheets (Kontrol Pengguna):
 * - Bootstrap dan GET modul menarik isi Sheets lebih dulu
 *   (termasuk migrasi unggah data lokal pada peralihan pertama
 *   dan cadangan entri lokal yang tidak ada di Sheets).
 * - Mutasi modul (tambah/edit/hapus/import/pickup/paraf untuk
 *   logbook; buat/hapus/verifikasi/investigasi/PDCA/tanda
 *   tangan untuk insiden; tambah/edit/hapus unit, inspeksi
 *   bulanan, Pengujian Hydrant, koreksi Admin, dan verifikasi
 *   untuk ceklis; profil tenant, hasil inspeksi tenant
 *   termasuk Edit Hasil Inspeksi Tenant berkode tetap, dan
 *   verifikasi untuk tenant; simpan/Edit Ronde berkode tetap,
 *   hapus temuan/ronde, dan verifikasi untuk ronde; buat/edit/
 *   hapus laporan, tahap alur Disnaker/Unggah/HC Verifikasi, dan
 *   verifikasi untuk Komite K3; jumlah pekerja, inventaris
 *   APD/evakuasi/pemakaian APD/spill kit, dan folder arsip
 *   untuk pengaturan; record peminjaman/izin kerja/proteksi
 *   kebakaran lain/kedaruratan/catatan lain, laporan Fire Drill
 *   (proteksiLain), dan berkas dokumen arsip (arsip) untuk modul
 *   lain) dijalankan
 *   logika lokal yang sama, lalu
 *   selisih entrinya didorong ke Sheets lewat pintu server.
 *   Bila dorongan gagal, cache dikembalikan ke keadaan
 *   sebelumnya dan pemanggil menerima galat — tidak ada
 *   keberhasilan palsu.
 * Saat saklar modul = Lokal, pembungkus ini tidak mengubah
 * apa pun untuk modul itu. Modul yang saklarnya berbeda
 * (mis. logbook Sheets, insiden Lokal) berjalan sendiri-sendiri.
 */

const LOGBOOK_ROUTE_KINDS: Array<{ prefix: string; kind: LogbookKind }> = [
  { prefix: '/api/domestic-waste', kind: 'domestik' },
  { prefix: '/api/b3-waste', kind: 'b3' },
];

function logbookKindForPath(pathname: string): LogbookKind | null {
  for (const route of LOGBOOK_ROUTE_KINDS) {
    if (pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)) {
      return route.kind;
    }
  }
  return null;
}

function isIncidentPath(pathname: string): boolean {
  return pathname === '/api/incidents' || pathname.startsWith('/api/incidents/');
}

const CEKLIS_ROUTE_PREFIXES = [
  '/api/apar',
  '/api/apar-spare',
  '/api/hydrant',
  '/api/sumato',
  '/api/kotak-k3',
  '/api/kotak-p3k',
  '/api/eye-wash',
  '/api/monthly-corrections',
  '/api/checklist-verifications',
];

/**
 * Jalur mutasi/baca modul ceklis. Record HSE hanya milik
 * ceklis bila record itu hasil Pengujian Hydrant; stempel
 * verifikasi hanya milik ceklis bila jenis datanya unit
 * ceklis atau record Pengujian Hydrant. Record dan stempel
 * modul lain tidak disentuh pembungkus ini.
 */
function isCeklisPath(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  for (const prefix of CEKLIS_ROUTE_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  if (pathname === '/api/data-verifications') {
    if (method === 'GET') return true;
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind : '';
    if (
      (CEKLIS_DATA_VERIFICATION_KINDS as readonly string[]).includes(dataKind)
    ) {
      return true;
    }
    if (dataKind === 'record') {
      const dataId = typeof body.dataId === 'string' ? body.dataId : '';
      return (store.records ?? []).some(
        (rec) => rec.id === dataId && isHydrantTestRecord(rec)
      );
    }
    return false;
  }
  if (pathname === '/api/records' && method === 'POST') {
    return isHydrantTestRecord({
      moduleId: body.moduleId,
      subCategory: body.subCategory,
      hydrantTestData: body.hydrantTestData,
    } as unknown as HseRecord);
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing && isHydrantTestRecord(existing)) return true;
    // Record biasa yang diubah menjadi Pengujian Hydrant ikut
    // berpindah ke tab pengujian_hydrant.
    return Boolean(body.hydrantTestData);
  }
  return false;
}

/**
 * Jalur mutasi/baca modul tenant: profil tenant, record hasil
 * inspeksi tenant (bermuatan tenantAuditData), dan stempel
 * verifikasi Unit Head HSE milik record tenant. Record dan
 * stempel modul lain tidak disentuh pembungkus ini. Draf
 * otomatis audit tenant tetap lokal dan tidak lewat jalur ini.
 */
function isTenantPath(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  if (pathname === '/api/tenants' || pathname.startsWith('/api/tenants/')) {
    return true;
  }
  if (pathname === '/api/data-verifications') {
    if (method === 'GET') return true;
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind : '';
    if (dataKind !== 'record') return false;
    const dataId = typeof body.dataId === 'string' ? body.dataId : '';
    return (store.records ?? []).some(
      (rec) => rec.id === dataId && isTenantRecord(rec)
    );
  }
  if (pathname === '/api/records' && method === 'POST') {
    return body.tenantAuditData != null;
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing && isTenantRecord(existing)) return true;
    return body.tenantAuditData != null;
  }
  return false;
}

/**
 * Jalur mutasi/baca modul ronde: record ronde tersimpan
 * (bermuatan facilityTourData, termasuk Edit Ronde dan hapus
 * temuan lewat PATCH) dan stempel verifikasi Unit Head HSE
 * milik ronde. Record dan stempel modul lain tidak disentuh.
 * Draf ronde dan draf edit tetap lokal per perangkat.
 */
function isRondePath(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  if (pathname === '/api/data-verifications') {
    if (method === 'GET') return true;
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind : '';
    if (dataKind !== 'record') return false;
    const dataId = typeof body.dataId === 'string' ? body.dataId : '';
    return (store.records ?? []).some(
      (rec) => rec.id === dataId && isRondeRecord(rec)
    );
  }
  if (pathname === '/api/records' && method === 'POST') {
    return body.facilityTourData != null || body.rondeMhgData != null;
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing && isRondeRecord(existing)) return true;
    return body.facilityTourData != null || body.rondeMhgData != null;
  }
  return false;
}

/**
 * Jalur mutasi/baca modul Komite K3: record Laporan Komite K3
 * (modul k3_laporan_p2k3, termasuk tahap alur lewat PATCH
 * verify) dan stempel verifikasi Unit Head HSE miliknya.
 * Record dan stempel modul lain tidak disentuh.
 */
function isKomiteK3Path(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  if (pathname === '/api/data-verifications') {
    if (method === 'GET') return true;
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind : '';
    if (dataKind !== 'record') return false;
    const dataId = typeof body.dataId === 'string' ? body.dataId : '';
    return (store.records ?? []).some(
      (rec) => rec.id === dataId && isKomiteK3Record(rec)
    );
  }
  if (pathname === '/api/records' && method === 'POST') {
    return body.moduleId === 'k3_laporan_p2k3';
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing && isKomiteK3Record(existing)) return true;
    return body.moduleId === 'k3_laporan_p2k3';
  }
  return false;
}


/**
 * Jalur mutasi/baca satu kelompok modul lain: record HSE yang
 * terklasifikasi ke kelompok itu (muatan POST maupun record lama
 * yang diubah/dihapus/diverifikasi, termasuk record yang berpindah
 * kelompok karena muatannya berubah), stempel verifikasi Unit Head
 * HSE milik record kelompok itu, laporan Fire Drill untuk
 * proteksiLain, dan berkas dokumen arsip untuk arsip. Unduhan
 * berkas biner (dokumen Fire Drill / berkas arsip) tidak menarik
 * Sheets: berkasnya dibaca dari penyimpanan perangkat ini.
 * Record dan stempel modul lain tidak disentuh pembungkus ini.
 */
function isModulLainPath(
  group: ModulLainGroup,
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  if (group === 'proteksiLain') {
    if (
      (pathname === '/api/fire-drill' ||
        pathname.startsWith('/api/fire-drill/')) &&
      !/^\/api\/fire-drill\/[^/]+\/document$/.test(pathname)
    ) {
      return true;
    }
  }
  if (group === 'arsip') {
    if (
      (pathname === '/api/archive/documents' ||
        pathname.startsWith('/api/archive/documents/')) &&
      !/^\/api\/archive\/documents\/[^/]+\/file$/.test(pathname)
    ) {
      return true;
    }
    // Menghapus folder ikut memindahkan folderId dokumen di
    // dalamnya; perubahan dokumen itu harus ikut terdorong.
    if (
      method === 'DELETE' &&
      /^\/api\/archive\/folders\/[^/]+$/.test(pathname)
    ) {
      return true;
    }
  }
  if (pathname === '/api/data-verifications') {
    if (method === 'GET') return true;
    const dataKind = typeof body.dataKind === 'string' ? body.dataKind : '';
    const dataId = typeof body.dataId === 'string' ? body.dataId : '';
    if (dataKind === 'record') {
      return (store.records ?? []).some(
        (rec) => rec.id === dataId && isModulLainRecord(rec, group)
      );
    }
    if (
      group === 'proteksiLain' &&
      (dataKind === 'fire-drill' || dataKind === 'fire-drill-report')
    ) {
      return (store.fireDrillReports ?? []).some(
        (report) => report.id === dataId
      );
    }
    if (
      group === 'arsip' &&
      (dataKind === 'archive-document' || dataKind === 'arsip-dokumen')
    ) {
      return (store.archiveDocuments ?? []).some((doc) => doc.id === dataId);
    }
    return false;
  }
  if (pathname === '/api/records' && method === 'POST') {
    return isModulLainRecord(body as unknown as HseRecord, group);
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing) {
      if (isModulLainRecord(existing, group)) return true;
      // Record modul lain yang muatannya berubah menjadi kelompok
      // ini ikut berpindah ke tab kelompok ini.
      const merged = {
        ...existing,
        ...(body as Partial<HseRecord>),
      } as HseRecord;
      return isModulLainRecord(merged, group);
    }
    // Tanpa record lama, hanya muatan yang cukup lengkap yang
    // diklasifikasi; muatan parsial (mis. status saja) tidak
    // boleh menyeret kelompok yang salah.
    if (body.moduleId != null || body.subCategory != null) {
      return isModulLainRecord(body as unknown as HseRecord, group);
    }
    return false;
  }
  return false;
}

/**
 * Jalur mutasi/baca modul pengaturan: jumlah pekerja statistik,
 * inventaris APD, pemakaian APD, peralatan evakuasi, folder
 * arsip + penugasannya, dan record inventaris spill kit.
 * Daftar penandatangan export dan penerima verifikator tidak
 * lewat jalur ini (localStorage sendiri, lihat
 * pengaturanSheets). Berkas dokumen arsip tidak ikut modul ini.
 */
function isPengaturanPath(
  pathname: string,
  method: string,
  body: Record<string, unknown>,
  store: PersistedHseStore
): boolean {
  const prefixes = [
    '/api/work-accident/workers',
    '/api/apd-inventory',
    '/api/apd-usage',
    '/api/evacuation-equipment',
    '/api/archive/folders',
    '/api/archive/assignments',
    '/api/admin/password',
  ];
  for (const prefix of prefixes) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  if (pathname === '/api/records' && method === 'POST') {
    const inventoryData = body.inventoryData as
      | { kind?: unknown }
      | undefined;
    return inventoryData?.kind === 'inventory_spill_kit';
  }
  const recordMatch = pathname.match(/^\/api\/records\/([^/]+)(\/verify)?$/);
  if (recordMatch) {
    const recordId = decodeURIComponent(recordMatch[1]);
    const existing = (store.records ?? []).find((rec) => rec.id === recordId);
    if (existing && isSpillKitRecord(existing)) return true;
    const inventoryData = body.inventoryData as
      | { kind?: unknown }
      | undefined;
    return inventoryData?.kind === 'inventory_spill_kit';
  }
  return false;
}

/** Potret pengaturan perangkat ini: store + daftar localStorage. */
function currentPengaturanSnapshot(
  store: PersistedHseStore
): PengaturanSnapshot {
  return extractPengaturanSnapshot(store, {
    signatoryOptions: loadExportSignatoryOptions(),
    recipients: loadExportRecipients(),
  });
}

/** Pasang potret pengaturan ke store tanpa menyentuh modul lain. */
function applyPengaturanSnapshot(
  store: PersistedHseStore,
  snapshot: PengaturanSnapshot
): void {
  store.workAccidentWorkersByYear = snapshot.workersByYear;
  store.docSequenceCounters = { ...snapshot.counters };
  store.archiveFolders = snapshot.archiveFolders;
  store.archiveFolderAssignments = { ...snapshot.archiveAssignments };
  store.apdInventory = snapshot.apdInventory;
  store.evacuationEquipment = snapshot.evacuationEquipment;
  store.apdUsages = snapshot.apdUsages;
  store.records = mergeSpillKitRecords(
    store.records ?? [],
    snapshot.spillKitRecords
  );
  if (snapshot.passwordHashes?.length) {
    mergeStoredPasswordHashes(snapshot.passwordHashes);
  }
}

async function pullPengaturanIntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  const snapshot = await pullPengaturan(
    currentPengaturanSnapshot(store),
    actorName
  );
  applyPengaturanSnapshot(store, snapshot);
  persistStore(store);
}

function logbookList(store: PersistedHseStore, kind: LogbookKind): LogbookEntry[] {
  return (kind === 'domestik' ? store.domesticWaste : store.b3WasteLogbook) as LogbookEntry[];
}

function setLogbookList(
  store: PersistedHseStore,
  kind: LogbookKind,
  entries: LogbookEntry[]
): void {
  if (kind === 'domestik') {
    store.domesticWaste = entries as DomesticWasteEntry[];
  } else {
    store.b3WasteLogbook = entries as B3WasteLogbookEntry[];
  }
}

async function pullLogbookIntoStore(
  store: PersistedHseStore,
  kinds: LogbookKind[],
  actorName: string
): Promise<void> {
  for (const kind of kinds) {
    const entries = await pullLogbookEntries(
      kind,
      logbookList(store, kind),
      {
        domesticWaste: store.domesticWaste ?? [],
        b3WasteLogbook: store.b3WasteLogbook ?? [],
      },
      actorName
    );
    setLogbookList(store, kind, entries);
  }
  persistStore(store);
}

async function pullIncidentsIntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  store.incidents = await pullIncidents(store.incidents ?? [], actorName);
  persistStore(store);
}

/** Pasang potret ceklis ke store tanpa menyentuh modul lain. */
function applyCeklisSnapshot(
  store: PersistedHseStore,
  snapshot: CeklisSnapshot
): void {
  const localHydrantTestIds = new Set(
    (store.records ?? [])
      .filter(isHydrantTestRecord)
      .map((rec) => rec.id)
  );
  store.aparUnits = snapshot.aparUnits;
  store.hydrantUnits = snapshot.hydrantUnits;
  store.kotakP3kUnits = snapshot.kotakP3kUnits;
  store.kotakK3Units = snapshot.kotakK3Units;
  store.eyeWashUnits = snapshot.eyeWashUnits;
  store.sumatoUnits = snapshot.sumatoUnits;
  store.aparSpareUnits = snapshot.aparSpareUnits;
  store.records = mergeHydrantTestRecords(
    store.records ?? [],
    snapshot.hydrantTestRecords
  );
  store.monthlyChecklistCorrections = snapshot.monthlyChecklistCorrections;
  store.checklistVerifications = snapshot.checklistVerifications;
  store.dataVerifications = mergeDataVerifications(
    store.dataVerifications ?? {},
    snapshot.dataVerifications,
    localHydrantTestIds,
    new Set(snapshot.hydrantTestRecords.map((rec) => rec.id))
  );
}

async function pullCeklisIntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  const snapshot = await pullCeklis(extractCeklisSnapshot(store), actorName);
  applyCeklisSnapshot(store, snapshot);
  persistStore(store);
}

/** Pasang potret tenant ke store tanpa menyentuh modul lain. */
function applyTenantSnapshot(
  store: PersistedHseStore,
  snapshot: TenantSnapshot
): void {
  const localTenantIds = new Set(
    (store.records ?? []).filter(isTenantRecord).map((rec) => rec.id)
  );
  store.records = mergeTenantRecords(store.records ?? [], snapshot.records);
  store.tenants = snapshot.tenants;
  store.dataVerifications = mergeTenantDataVerifications(
    store.dataVerifications ?? {},
    snapshot.dataVerifications,
    localTenantIds,
    new Set(snapshot.records.map((rec) => rec.id))
  );
}

async function pullTenantIntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  const snapshot = await pullTenant(extractTenantSnapshot(store), actorName);
  applyTenantSnapshot(store, snapshot);
  persistStore(store);
}

/** Pasang potret ronde ke store tanpa menyentuh modul lain. */
function applyRondeSnapshot(
  store: PersistedHseStore,
  snapshot: RondeSnapshot
): void {
  const localRondeIds = new Set(
    (store.records ?? []).filter(isRondeRecord).map((rec) => rec.id)
  );
  store.records = mergeRondeRecords(store.records ?? [], snapshot.records);
  store.dataVerifications = mergeRondeDataVerifications(
    store.dataVerifications ?? {},
    snapshot.dataVerifications,
    localRondeIds,
    new Set(snapshot.records.map((rec) => rec.id))
  );
}

async function pullRondeIntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  const snapshot = await pullRonde(extractRondeSnapshot(store), actorName);
  applyRondeSnapshot(store, snapshot);
  persistStore(store);
}

/** Pasang potret Komite K3 ke store tanpa menyentuh modul lain. */
function applyKomiteK3Snapshot(
  store: PersistedHseStore,
  snapshot: KomiteK3Snapshot
): void {
  const localKomiteIds = new Set(
    (store.records ?? []).filter(isKomiteK3Record).map((rec) => rec.id)
  );
  store.records = mergeKomiteK3Records(store.records ?? [], snapshot.records);
  store.dataVerifications = mergeKomiteK3DataVerifications(
    store.dataVerifications ?? {},
    snapshot.dataVerifications,
    localKomiteIds,
    new Set(snapshot.records.map((rec) => rec.id))
  );
}

async function pullKomiteK3IntoStore(
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  const snapshot = await pullKomiteK3(
    extractKomiteK3Snapshot(store),
    actorName
  );
  applyKomiteK3Snapshot(store, snapshot);
  persistStore(store);
}

/**
 * Pasang potret satu kelompok modul lain ke store tanpa menyentuh
 * modul lain: record kelompok itu digabung, laporan Fire Drill
 * hanya diganti potret proteksiLain, berkas dokumen arsip hanya
 * diganti potret arsip, dan stempel verifikasi digabung.
 */
function applyModulLainSnapshot(
  store: PersistedHseStore,
  group: ModulLainGroup,
  snapshot: ModulLainSnapshot
): void {
  const localIds = new Set<string>([
    ...(store.records ?? [])
      .filter((rec) => isModulLainRecord(rec, group))
      .map((rec) => rec.id),
    ...(group === 'proteksiLain'
      ? (store.fireDrillReports ?? []).map((report) => report.id)
      : []),
    ...(group === 'arsip'
      ? (store.archiveDocuments ?? []).map((doc) => doc.id)
      : []),
  ]);
  store.records = mergeModulLainRecords(
    store.records ?? [],
    snapshot.records,
    group
  );
  if (group === 'proteksiLain') {
    store.fireDrillReports = snapshot.fireDrillReports;
  }
  if (group === 'arsip') {
    store.archiveDocuments = snapshot.archiveDocuments;
  }
  store.dataVerifications = mergeModulLainDataVerifications(
    store.dataVerifications ?? {},
    snapshot.dataVerifications,
    localIds,
    new Set([
      ...snapshot.records.map((rec) => rec.id),
      ...snapshot.fireDrillReports.map((report) => report.id),
      ...snapshot.archiveDocuments.map((doc) => doc.id),
    ])
  );
}

async function pullModulLainIntoStore(
  store: PersistedHseStore,
  group: ModulLainGroup,
  actorName: string
): Promise<void> {
  let snapshot: ModulLainSnapshot;
  try {
    snapshot = await pullModulLain(
      group,
      extractModulLainSnapshot(store, group),
      actorName
    );
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Gagal membaca data ${MODUL_LAIN_GROUP_LABELS[group]} dari Google Sheets: ${err.message}`
        : `Gagal membaca data ${MODUL_LAIN_GROUP_LABELS[group]} dari Google Sheets.`
    );
  }
  applyModulLainSnapshot(store, group, snapshot);
  persistStore(store);
}

/* ------------------------------------------------------------------ */
/* Sheets untuk semua modul: antrean sinkron + pemindahan otomatis    */
/* ------------------------------------------------------------------ */

/**
 * Keputusan pengguna 2026-12-29: tidak ada lagi pilihan Lokal,
 * panel Sumber Data dihapus dari tampilan Admin, semua modul
 * otomatis Sheets lewat pintu server, dan isian yang terkendala
 * jaringan ter-backup otomatis di perangkat lalu tersinkron
 * sendiri saat jaringan kembali tanpa menekan apa pun.
 *
 * Mekanismenya:
 * 1. Mutasi yang dorongannya ke Sheets gagal TIDAK lagi
 *    dibatalkan: data tetap tersimpan di perangkat (cache lokal
 *    yang sama dengan tampilan) dan rujukan entri yang berubah/
 *    terhapus masuk antrean sinkron persisten di bawah.
 * 2. Antrean dicoba lagi otomatis saat peristiwa `online`,
 *    setiap 60 detik selama masih ada antrean, dan pada
 *    bootstrap/muat modul berikutnya sebelum tarikan (tarikan
 *    tidak boleh menimpa data yang belum terkirim; bila antrean
 *    kelompok itu belum terkirim, tarikannya dilewati dan data
 *    lokal tetap tampil).
 * 3. Perangkat lama yang saklarnya masih Lokal (atau belum
 *    pernah beralih) memindahkan data lokalnya otomatis pada
 *    kunjungan pertama: cadangan disimpan dulu di perangkat
 *    (tidak dihapus), entri yang belum ada di spreadsheet
 *    diunggah, jumlahnya dicocokkan (masuk + dilewati = lokal),
 *    baru sesudah itu tarikan Sheets berjalan. Perangkat baru
 *    (belum punya data lokal) langsung menarik isi spreadsheet
 *    lewat pintu server tanpa mengisi alamat/kunci apa pun.
 * 4. Penilaian/Antrean/Pengaturan sudah punya potret
 *    terkonfirmasi + dorongan selisih sendiri; di sini hanya
 *    ditambah pemicu coba-lagi saat jaringan kembali, dan
 *    pemindahan data lamanya hanya bila potret itu belum ada
 *    (agar edit yang belum terkirim tidak tertanda tersinkron).
 */

const PENDING_SYNC_STORAGE_KEY = 'mhkn_hse_pending_sync_v1';
const AUTO_MIGRATION_KEY_PREFIX = 'mhkn_hse_auto_migrasi_sheets_v1_';
export const SYNC_PENDING_EVENT = 'mhkn:sync-pending';
export const SYNC_DONE_EVENT = 'mhkn:sync-done';

type PendingSyncGroup =
  | 'logbook'
  | 'insiden'
  | 'ceklis'
  | 'tenant'
  | 'ronde'
  | 'komiteK3'
  | 'pengaturan'
  | `modulLain:${ModulLainGroup}`;

interface PendingSyncRef {
  tab?: string;
  rowId: string;
  kind?: string;
}

interface PendingSyncItem {
  id: string;
  group: PendingSyncGroup;
  /** Khusus logbook: 'domestik' | 'b3'. */
  kind?: string;
  changed: PendingSyncRef[];
  deleted: PendingSyncRef[];
  createdAt: string;
  attempts: number;
  lastError?: string;
}

function loadPendingSync(): PendingSyncItem[] {
  try {
    const raw = window.localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as PendingSyncItem[]) : [];
  } catch {
    return [];
  }
}

function savePendingSync(items: PendingSyncItem[]): void {
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(PENDING_SYNC_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        PENDING_SYNC_STORAGE_KEY,
        JSON.stringify(items)
      );
    }
  } catch {
    // Penyimpanan penuh: data tetap ada di cache store perangkat;
    // pemindahan otomatis/bootstrap berikutnya mengunggah entri
    // yang belum ada di spreadsheet.
  }
}

function dispatchSyncEvent(name: string): void {
  try {
    window.dispatchEvent(new Event(name));
  } catch {
    // Abaikan di lingkungan tanpa window.
  }
}

/** Masukkan rujukan entri ke antrean sinkron (digabung per kelompok). */
function enqueuePendingSync(
  additions: Array<{
    group: PendingSyncGroup;
    kind?: string;
    changed: PendingSyncRef[];
    deleted: PendingSyncRef[];
  }>
): void {
  const relevant = additions.filter(
    (item) => item.changed.length > 0 || item.deleted.length > 0
  );
  if (relevant.length === 0) return;
  const items = loadPendingSync();
  for (const addition of relevant) {
    let item = items.find(
      (candidate) =>
        candidate.group === addition.group && candidate.kind === addition.kind
    );
    if (!item) {
      item = {
        id: `pending-${addition.group}-${addition.kind ?? ''}`,
        group: addition.group,
        kind: addition.kind,
        changed: [],
        deleted: [],
        createdAt: new Date().toISOString(),
        attempts: 0,
      };
      items.push(item);
    }
    const keyOf = (ref: PendingSyncRef) => `${ref.tab ?? ''}:${ref.rowId}`;
    for (const ref of addition.changed) {
      item.deleted = item.deleted.filter((r) => keyOf(r) !== keyOf(ref));
      if (!item.changed.some((r) => keyOf(r) === keyOf(ref))) {
        item.changed.push(ref);
      }
    }
    for (const ref of addition.deleted) {
      item.changed = item.changed.filter((r) => keyOf(r) !== keyOf(ref));
      if (!item.deleted.some((r) => keyOf(r) === keyOf(ref))) {
        item.deleted.push(ref);
      }
    }
  }
  savePendingSync(items);
  dispatchSyncEvent(SYNC_PENDING_EVENT);
}

function pendingGroups(): Set<string> {
  return new Set(loadPendingSync().map((item) => item.group));
}

interface SnapshotEntryLike {
  tab: string;
  rowId: string;
  kind: string;
  data: unknown;
}

function snapshotEntriesForGroup(
  group: PendingSyncGroup,
  store: PersistedHseStore
): SnapshotEntryLike[] {
  switch (group) {
    case 'ceklis':
      return entriesFromSnapshot(extractCeklisSnapshot(store));
    case 'tenant':
      return entriesFromTenantSnapshot(extractTenantSnapshot(store));
    case 'ronde':
      return entriesFromRondeSnapshot(extractRondeSnapshot(store));
    case 'komiteK3':
      return entriesFromKomiteK3Snapshot(extractKomiteK3Snapshot(store));
    case 'pengaturan':
      return entriesFromPengaturanSnapshot(currentPengaturanSnapshot(store));
    default:
      if (group.startsWith('modulLain:')) {
        const modulLainGroup = group.slice('modulLain:'.length) as ModulLainGroup;
        return entriesFromModulLainSnapshot(
          extractModulLainSnapshot(store, modulLainGroup),
          modulLainGroup
        );
      }
      return [];
  }
}

async function pushSnapshotEntries(
  group: PendingSyncGroup,
  entries: SnapshotEntryLike[],
  actorName: string
): Promise<void> {
  if (entries.length === 0) return;
  switch (group) {
    case 'ceklis':
      return pushCeklisEntries(entries as never, actorName);
    case 'tenant':
      return pushTenantEntries(entries as never, actorName);
    case 'ronde':
      return pushRondeEntries(entries as never, actorName);
    case 'komiteK3':
      return pushKomiteK3Entries(entries as never, actorName);
    case 'pengaturan':
      return pushPengaturanEntries(entries as never, actorName);
    default:
      if (group.startsWith('modulLain:')) {
        return pushModulLainEntries(
          group.slice('modulLain:'.length) as ModulLainGroup,
          entries as never,
          actorName
        );
      }
  }
}

async function deleteSnapshotEntries(
  group: PendingSyncGroup,
  entries: SnapshotEntryLike[]
): Promise<void> {
  if (entries.length === 0) return;
  switch (group) {
    case 'ceklis':
      return deleteCeklisEntries(entries as never);
    case 'tenant':
      return deleteTenantEntries(entries as never);
    case 'ronde':
      return deleteRondeEntries(entries as never);
    case 'komiteK3':
      return deleteKomiteK3Entries(entries as never);
    case 'pengaturan':
      return deletePengaturanEntries(entries as never);
    default:
      if (group.startsWith('modulLain:')) {
        return deleteModulLainEntries(
          group.slice('modulLain:'.length) as ModulLainGroup,
          entries as never
        );
      }
  }
}

async function flushPendingSyncItem(
  item: PendingSyncItem,
  actorName: string
): Promise<void> {
  const store = loadStore();
  if (item.group === 'logbook') {
    const kind = (item.kind === 'b3' ? 'b3' : 'domestik') as LogbookKind;
    const current = logbookList(store, kind);
    const changedIds = new Set(item.changed.map((ref) => ref.rowId));
    const changed = current.filter((entry) => changedIds.has(entry.id));
    if (changed.length > 0) {
      const pushed = await pushLogbookEntries(
        kind,
        changed,
        new Map(changed.map((entry) => [entry.id, entry])),
        actorName
      );
      const pushedById = new Map(pushed.map((entry) => [entry.id, entry]));
      setLogbookList(
        store,
        kind,
        logbookList(store, kind).map((entry) => pushedById.get(entry.id) ?? entry)
      );
      persistStore(store);
    }
    if (item.deleted.length > 0) {
      await deleteLogbookEntries(
        kind,
        item.deleted.map((ref) => ref.rowId)
      );
    }
    return;
  }
  if (item.group === 'insiden') {
    const current = store.incidents ?? [];
    const changedIds = new Set(item.changed.map((ref) => ref.rowId));
    const changed = current.filter((incident) => changedIds.has(incident.id));
    if (changed.length > 0) {
      await pushIncidents(
        changed,
        new Map(changed.map((incident) => [incident.id, incident])),
        actorName
      );
    }
    if (item.deleted.length > 0) {
      await deleteIncidents(item.deleted.map((ref) => ref.rowId));
    }
    return;
  }
  const currentEntries = snapshotEntriesForGroup(item.group, store);
  const keyOf = (entry: { tab?: string; rowId: string }) =>
    `${entry.tab ?? ''}:${entry.rowId}`;
  const changedKeys = new Set(item.changed.map(keyOf));
  const changed = currentEntries.filter((entry) => changedKeys.has(keyOf(entry)));
  const deleted = item.deleted.map((ref) => ({
    tab: ref.tab ?? '',
    rowId: ref.rowId,
    kind: ref.kind ?? '',
    data: null,
  }));
  // Kirim per tab: satu tab yang belum tersedia (mis.
  // monitoring_mcu menunggu deploy ulang Apps Script) tidak
  // menahan tab lain dalam antrean yang sama. Rujukan tab yang
  // berhasil dikeluarkan dari antrean; yang gagal tetap menunggu.
  const tabs = new Set([
    ...changed.map((entry) => entry.tab ?? ''),
    ...deleted.map((entry) => entry.tab),
  ]);
  const failedChanged: typeof item.changed = [];
  const failedDeleted: typeof item.deleted = [];
  let firstError: unknown = null;
  for (const tab of tabs) {
    const tabChanged = changed.filter((entry) => (entry.tab ?? '') === tab);
    const tabDeleted = deleted.filter((entry) => entry.tab === tab);
    try {
      await pushSnapshotEntries(item.group, tabChanged, actorName);
      await deleteSnapshotEntries(item.group, tabDeleted);
    } catch (error) {
      firstError ??= error;
      failedChanged.push(
        ...item.changed.filter((ref) => (ref.tab ?? '') === tab)
      );
      failedDeleted.push(
        ...item.deleted.filter((ref) => (ref.tab ?? '') === tab)
      );
    }
  }
  item.changed = failedChanged;
  item.deleted = failedDeleted;
  if (firstError) {
    throw firstError instanceof Error
      ? firstError
      : new Error('Sebagian antrean sinkron belum terkirim.');
  }
  if (item.group === 'pengaturan') {
    // Selaraskan potret terkonfirmasi + dorong sisa selisih
    // daftar penandatangan/penerima bila ada.
    await flushPengaturanSync(actorName, currentPengaturanSnapshot(store));
  }
}

let pendingFlushInFlight: Promise<boolean> | null = null;

/** Coba kirim seluruh antrean sinkron. true bila antrean kosong sesudahnya. */
async function flushPendingSync(actorName: string): Promise<boolean> {
  if (pendingFlushInFlight) return pendingFlushInFlight;
  pendingFlushInFlight = (async () => {
    let items = loadPendingSync();
    if (items.length === 0) return true;
    for (const item of [...items]) {
      try {
        await flushPendingSyncItem(item, actorName);
        items = items.filter((candidate) => candidate.id !== item.id);
      } catch (err) {
        item.attempts += 1;
        item.lastError =
          err instanceof Error ? err.message : 'Sinkronisasi ke Sheets gagal.';
      }
      savePendingSync(items);
    }
    return items.length === 0;
  })();
  try {
    return await pendingFlushInFlight;
  } finally {
    pendingFlushInFlight = null;
  }
}

function hasLocalStorageKey(key: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(key));
  } catch {
    return false;
  }
}

/**
 * Dorongan Penilaian/Antrean/Pengaturan + kiriman TPS yang
 * menunggu, hanya bila potret terkonfirmasinya sudah ada
 * (perangkat yang belum beralih ditangani pemindahan otomatis,
 * bukan dorongan membabi buta yang menimpa spreadsheet).
 */
async function flushSyncExtras(actorName: string): Promise<void> {
  const jobs: Array<Promise<unknown>> = [];
  if (hasLocalStorageKey(PENILAIAN_SYNCED_KEY)) {
    jobs.push(flushPenilaianSync(actorName).catch(() => undefined));
  }
  if (hasLocalStorageKey(ANTREAN_SYNCED_KEY)) {
    jobs.push(flushAntreanSync(actorName).catch(() => undefined));
  }
  if (hasLocalStorageKey(PENGATURAN_SYNCED_KEY)) {
    jobs.push(flushPengaturanSync(actorName).catch(() => undefined));
  }
  jobs.push(flushTpsOutbox().catch(() => undefined));
  await Promise.all(jobs);
}

const AUTO_MIGRATION_GROUPS: DataModuleGroup[] = [
  'logbook',
  'insiden',
  'ceklis',
  'tenant',
  'ronde',
  'penilaian',
  'komiteK3',
  'antrean',
  'pengaturan',
  'peminjaman',
  'izinKerja',
  'proteksiLain',
  'kedaruratan',
  'arsip',
  'recordLain',
];

function autoMigrationDone(group: DataModuleGroup): boolean {
  return hasLocalStorageKey(`${AUTO_MIGRATION_KEY_PREFIX}${group}`);
}

function markAutoMigrationDone(
  group: DataModuleGroup,
  detail: Record<string, unknown>
): void {
  try {
    window.localStorage.setItem(
      `${AUTO_MIGRATION_KEY_PREFIX}${group}`,
      JSON.stringify({ at: new Date().toISOString(), ...detail })
    );
  } catch {
    // Penanda gagal tersimpan: pemindahan ulang aman (id sama dilewati).
  }
}

function saveBackupOnce(key: string, backup: Record<string, unknown>): void {
  try {
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, JSON.stringify(backup));
  } catch {
    // Cadangan gagal tersimpan (penyimpanan penuh): data lokal
    // tetap ada di cache store dan tidak dihapus.
  }
}

interface MigrationCountLike {
  localCount: number;
  uploadedCount: number;
  skippedCount: number;
  tab?: string;
  gagal?: string;
}

function countsMatch(results: MigrationCountLike[]): boolean {
  return results.every(
    (result) => result.uploadedCount + result.skippedCount === result.localCount
  );
}

/**
 * Pindahkan data lokal lama satu kelompok ke Sheets secara
 * otomatis (sekali per perangkat). Mengembalikan true bila
 * tarikan Sheets kelompok ini boleh berjalan; false bila
 * pemindahan belum berhasil dan data lokal harus dipertahankan
 * apa adanya (dicoba lagi otomatis pada kesempatan berikutnya).
 */
async function autoMigrateGroup(
  group: DataModuleGroup,
  store: PersistedHseStore,
  actorName: string
): Promise<boolean> {
  if (autoMigrationDone(group)) return true;
  const previousSwitch = loadStoredDataSourcesRaw()[group];
  if (previousSwitch === 'sheets') {
    // Perangkat ini sudah beralih sebelumnya; data lokalnya
    // adalah cache spreadsheet.
    markAutoMigrationDone(group, { cara: 'sudah-sheets-sebelumnya' });
    return true;
  }
  const hasStoreData = hasLocalStorageKey(STORE_STORAGE_KEY);
  const hasGroupData =
    group === 'penilaian'
      ? hasLocalStorageKey('mhkn_hsi_workbooks_v1') ||
        hasLocalStorageKey('mhkn_hva_workbooks_v1') ||
        hasLocalStorageKey('mhkn_fsra_workbooks_v1')
      : group === 'antrean'
        ? hasLocalStorageKey(ANTREAN_QUEUE_STORAGE_KEY)
        : hasStoreData;
  if (!hasGroupData && previousSwitch !== 'lokal') {
    // Perangkat baru: belum ada data lokal lama; langsung tarik
    // isi spreadsheet lewat pintu server.
    markAutoMigrationDone(group, { cara: 'perangkat-baru' });
    return true;
  }
  // Kelompok berpotret terkonfirmasi: bila potretnya sudah ada,
  // perangkat ini sudah sinkron Sheets; edit yang menunggu
  // didorong lewat flush, bukan pemindahan data lama.
  if (
    (group === 'penilaian' && hasLocalStorageKey(PENILAIAN_SYNCED_KEY)) ||
    (group === 'antrean' && hasLocalStorageKey(ANTREAN_SYNCED_KEY)) ||
    (group === 'pengaturan' && hasLocalStorageKey(PENGATURAN_SYNCED_KEY))
  ) {
    markAutoMigrationDone(group, { cara: 'potret-sinkron-sudah-ada' });
    return true;
  }

  try {
    let results: MigrationCountLike[] = [];
    switch (group) {
      case 'logbook': {
        saveBackupOnce(
          LOGBOOK_BACKUP_STORAGE_KEY,
          buildLogbookBackup(store.domesticWaste ?? [], store.b3WasteLogbook ?? [])
        );
        results = [
          await migrateLocalLogbookToSheets(
            'domestik',
            logbookList(store, 'domestik'),
            actorName
          ),
          await migrateLocalLogbookToSheets(
            'b3',
            logbookList(store, 'b3'),
            actorName
          ),
        ];
        break;
      }
      case 'insiden': {
        saveBackupOnce(
          INSIDEN_BACKUP_STORAGE_KEY,
          buildIncidentBackup(store.incidents ?? [])
        );
        results = [
          await migrateLocalIncidentsToSheets(store.incidents ?? [], actorName),
        ];
        break;
      }
      case 'ceklis': {
        const snapshot = extractCeklisSnapshot(store);
        saveBackupOnce(CEKLIS_BACKUP_STORAGE_KEY, buildCeklisBackup(snapshot));
        results = await migrateLocalCeklisToSheets(snapshot, actorName);
        break;
      }
      case 'tenant': {
        const snapshot = extractTenantSnapshot(store);
        saveBackupOnce(TENANT_BACKUP_STORAGE_KEY, buildTenantBackup(snapshot));
        results = await migrateLocalTenantToSheets(snapshot, actorName);
        break;
      }
      case 'ronde': {
        const snapshot = extractRondeSnapshot(store);
        saveBackupOnce(RONDE_BACKUP_STORAGE_KEY, buildRondeBackup(snapshot));
        results = await migrateLocalRondeToSheets(snapshot, actorName);
        break;
      }
      case 'penilaian': {
        const snapshot = readLocalPenilaianSnapshot();
        saveBackupOnce(
          PENILAIAN_BACKUP_STORAGE_KEY,
          buildPenilaianBackup(snapshot)
        );
        results = await migrateLocalPenilaianToSheets(snapshot, actorName);
        break;
      }
      case 'komiteK3': {
        const snapshot = extractKomiteK3Snapshot(store);
        saveBackupOnce(
          KOMITE_K3_BACKUP_STORAGE_KEY,
          buildKomiteK3Backup(snapshot)
        );
        results = await migrateLocalKomiteK3ToSheets(snapshot, actorName);
        break;
      }
      case 'antrean': {
        const queue = loadExportQueue();
        saveBackupOnce(ANTREAN_BACKUP_STORAGE_KEY, buildAntreanBackup(queue));
        results = await migrateLocalAntreanToSheets(queue, actorName);
        break;
      }
      case 'pengaturan': {
        const snapshot = currentPengaturanSnapshot(store);
        saveBackupOnce(
          PENGATURAN_BACKUP_STORAGE_KEY,
          buildPengaturanBackup(snapshot)
        );
        results = await migrateLocalPengaturanToSheets(snapshot, actorName);
        break;
      }
      default: {
        const modulLainGroup = group as ModulLainGroup;
        const snapshot = extractModulLainSnapshot(store, modulLainGroup);
        saveBackupOnce(
          `${MODUL_LAIN_BACKUP_STORAGE_KEY}_${modulLainGroup}`,
          buildModulLainBackup(modulLainGroup, snapshot)
        );
        results = await migrateLocalModulLainToSheets(
          modulLainGroup,
          snapshot,
          actorName
        );
        break;
      }
    }
    const failedResults = results.filter((result) => result.gagal);
    const okResults = results.filter((result) => !result.gagal);
    if (!countsMatch(okResults) || okResults.length === 0) {
      return false;
    }
    // Sebagian tab belum tersedia (mis. monitoring_mcu menunggu
    // deploy ulang Apps Script): tab yang berhasil sudah pindah
    // dan cocok jumlahnya; entri lokal tab gagal dipertahankan
    // pull sebagian dan dipindahkan otomatis saat tab tersedia
    // (pull tab kosong mengunggah data lokalnya).
    markAutoMigrationDone(group, {
      cara:
        failedResults.length > 0
          ? 'pindah-otomatis-sebagian-tab-belum-tersedia'
          : 'pindah-otomatis-data-lokal',
      tabBelumTersedia: failedResults.map((result) => result.tab ?? ''),
      lokal: results.reduce((sum, result) => sum + result.localCount, 0),
      masuk: results.reduce((sum, result) => sum + result.uploadedCount, 0),
      dilewati: results.reduce((sum, result) => sum + result.skippedCount, 0),
    });
    return true;
  } catch {
    // Jaringan/pintu server belum bisa: data lokal dipertahankan,
    // pemindahan dicoba lagi otomatis (online/bootstrap berikut).
    return false;
  }
}

async function pullGroupIntoStore(
  group: DataModuleGroup,
  store: PersistedHseStore,
  actorName: string
): Promise<void> {
  switch (group) {
    case 'logbook':
      return pullLogbookIntoStore(store, ['domestik', 'b3'], actorName);
    case 'insiden':
      return pullIncidentsIntoStore(store, actorName);
    case 'ceklis':
      return pullCeklisIntoStore(store, actorName);
    case 'tenant':
      return pullTenantIntoStore(store, actorName);
    case 'ronde':
      return pullRondeIntoStore(store, actorName);
    case 'penilaian':
      await pullPenilaian(actorName);
      return;
    case 'komiteK3':
      return pullKomiteK3IntoStore(store, actorName);
    case 'antrean':
      await pullAntrean(actorName);
      return;
    case 'pengaturan':
      return pullPengaturanIntoStore(store, actorName);
    default:
      return pullModulLainIntoStore(store, group as ModulLainGroup, actorName);
  }
}

function pendingGroupOf(group: DataModuleGroup): PendingSyncGroup | null {
  switch (group) {
    case 'logbook':
    case 'insiden':
    case 'ceklis':
    case 'tenant':
    case 'ronde':
    case 'komiteK3':
    case 'pengaturan':
      return group;
    case 'penilaian':
    case 'antrean':
      return null;
    default:
      return `modulLain:${group as ModulLainGroup}`;
  }
}

/**
 * Siapkan satu kelompok sebelum datanya ditampilkan: kirim
 * antrean yang menunggu, pindahkan data lokal lama bila perlu,
 * lalu tarik isi Sheets. Kegagalan pada tahap mana pun
 * mempertahankan data lokal kelompok itu (tidak ditimpa) dan
 * mengembalikan false; kelompok lain tetap berjalan.
 */
async function syncGroupBeforeRead(
  group: DataModuleGroup,
  store: PersistedHseStore,
  actorName: string
): Promise<boolean> {
  try {
    const pendingGroup = pendingGroupOf(group);
    if (pendingGroup && pendingGroups().has(pendingGroup)) {
      await flushPendingSync(actorName);
      if (pendingGroups().has(pendingGroup)) return false;
    }
    if (!(await autoMigrateGroup(group, store, actorName))) {
      // Pemindahan tertunda dicoba lagi otomatis; pemberitahuan
      // hanya bila ada isian pengguna yang benar-benar menunggu
      // terkirim, agar tidak muncul setiap kali aplikasi dibuka.
      if (pendingGroup && pendingGroups().has(pendingGroup)) {
        dispatchSyncEvent(SYNC_PENDING_EVENT);
      }
      return false;
    }
    await pullGroupIntoStore(group, store, actorName);
    return true;
  } catch {
    const pendingGroup = pendingGroupOf(group);
    if (pendingGroup && pendingGroups().has(pendingGroup)) {
      dispatchSyncEvent(SYNC_PENDING_EVENT);
    }
    return false;
  }
}

let syncRetryInstalled = false;
let syncRetryInFlight = false;

/** Coba lagi antrean + pemindahan yang tertunda (online/berkala). */
async function retrySyncNow(): Promise<void> {
  if (syncRetryInFlight) return;
  syncRetryInFlight = true;
  try {
    const actorName = getPrimaryAdminUser().name;
    const hadPending = loadPendingSync().length > 0;
    const flushed = await flushPendingSync(actorName);
    await flushSyncExtras(actorName);
    const store = loadStore();
    for (const group of AUTO_MIGRATION_GROUPS) {
      if (!autoMigrationDone(group)) {
        await syncGroupBeforeRead(group, store, actorName);
      }
    }
    if (hadPending && flushed && loadPendingSync().length === 0) {
      dispatchSyncEvent(SYNC_DONE_EVENT);
    }
  } catch {
    // Dicoba lagi pada kesempatan berikutnya.
  } finally {
    syncRetryInFlight = false;
  }
}

function installSyncRetry(): void {
  if (syncRetryInstalled || typeof window === 'undefined') return;
  syncRetryInstalled = true;
  window.addEventListener('online', () => {
    void retrySyncNow();
  });
  window.setInterval(() => {
    const hasPending = loadPendingSync().length > 0;
    const hasSyncError =
      hasLocalStorageKey(PENILAIAN_SYNC_ERROR_KEY) ||
      hasLocalStorageKey(ANTREAN_SYNC_ERROR_KEY) ||
      hasLocalStorageKey(PENGATURAN_SYNC_ERROR_KEY);
    const hasUnmigrated = AUTO_MIGRATION_GROUPS.some(
      (group) => !autoMigrationDone(group)
    );
    if (hasPending || hasSyncError || hasUnmigrated) {
      void retrySyncNow();
    }
  }, 60_000);
}

export async function handleLocalApiRequest(
  inputUrl: string,
  init?: RequestInit
): Promise<Response> {
  const urlObj = new URL(inputUrl, window.location.origin);
  const pathname = urlObj.pathname;
  const method = (init?.method || 'GET').toUpperCase();
  const kind = logbookKindForPath(pathname);
  const logbookSheets = isSheetsSource('logbook');
  const incidentSheets = isSheetsSource('insiden');
  const ceklisSheets = isSheetsSource('ceklis');
  const tenantSheets = isSheetsSource('tenant');
  const isBootstrap = pathname === '/api/bootstrap';
  const logbookRelevant = logbookSheets && (Boolean(kind) || isBootstrap);
  const incidentRelevant =
    incidentSheets && (isIncidentPath(pathname) || isBootstrap);
  const ceklisRelevant =
    ceklisSheets &&
    (isBootstrap ||
      isCeklisPath(pathname, method, parseBody(init), loadStore()));
  const tenantRelevant =
    tenantSheets &&
    (isBootstrap ||
      isTenantPath(pathname, method, parseBody(init), loadStore()));
  const rondeSheets = isSheetsSource('ronde');
  const rondeRelevant =
    rondeSheets &&
    (isBootstrap ||
      isRondePath(pathname, method, parseBody(init), loadStore()));
  const penilaianSheets = isSheetsSource('penilaian');
  const penilaianRelevant = penilaianSheets && isBootstrap;
  const komiteK3Sheets = isSheetsSource('komiteK3');
  const komiteK3Relevant =
    komiteK3Sheets &&
    (isBootstrap ||
      isKomiteK3Path(pathname, method, parseBody(init), loadStore()));
  const antreanSheets = isSheetsSource('antrean');
  const antreanRelevant = antreanSheets && isBootstrap;
  const pengaturanSheets = isSheetsSource('pengaturan');
  const pengaturanRelevant =
    pengaturanSheets &&
    (isBootstrap ||
      isPengaturanPath(pathname, method, parseBody(init), loadStore()));
  const modulLainBody = parseBody(init);
  const modulLainStore = loadStore();
  const modulLainRelevantGroups = MODUL_LAIN_GROUPS.filter(
    (group) =>
      isSheetsSource(group) &&
      (isBootstrap ||
        isModulLainPath(group, pathname, method, modulLainBody, modulLainStore))
  );
  const modulLainRelevant = modulLainRelevantGroups.length > 0;

  if (!logbookRelevant && !incidentRelevant && !ceklisRelevant && !tenantRelevant && !rondeRelevant && !penilaianRelevant && !komiteK3Relevant && !antreanRelevant && !pengaturanRelevant && !modulLainRelevant) {
    return handleLocalApiRequestInner(inputUrl, init);
  }

  const store = loadStore();
  const actorName = getPrimaryAdminUser().name;
  installSyncRetry();

  if (method === 'GET') {
    // Semua modul Sheets: kirim antrean yang menunggu, pindahkan
    // data lokal lama perangkat ini bila belum, lalu tarik isi
    // spreadsheet per kelompok. Kegagalan satu kelompok (mis.
    // jaringan terkendala) mempertahankan data lokal kelompok
    // itu dan tidak menggagalkan kelompok lain / masuk aplikasi.
    await flushSyncExtras(actorName);
    const relevantGroups: DataModuleGroup[] = [];
    if (logbookRelevant) relevantGroups.push('logbook');
    if (incidentRelevant) relevantGroups.push('insiden');
    if (ceklisRelevant) relevantGroups.push('ceklis');
    if (tenantRelevant) relevantGroups.push('tenant');
    if (rondeRelevant) relevantGroups.push('ronde');
    if (penilaianRelevant) relevantGroups.push('penilaian');
    if (komiteK3Relevant) relevantGroups.push('komiteK3');
    if (antreanRelevant) relevantGroups.push('antrean');
    if (pengaturanRelevant) relevantGroups.push('pengaturan');
    for (const group of modulLainRelevantGroups) relevantGroups.push(group);
    for (const group of relevantGroups) {
      await syncGroupBeforeRead(group, store, actorName);
    }
    return handleLocalApiRequestInner(inputUrl, init);
  }

  // Mutasi: jalankan logika lokal yang sama, lalu dorong
  // selisihnya ke Sheets; gagal = cache dikembalikan + galat.
  const beforeLogbook =
    logbookRelevant && kind
      ? logbookList(store, kind).map((entry) => ({ ...entry }))
      : null;
  const beforeIncidents =
    incidentRelevant && isIncidentPath(pathname)
      ? (store.incidents ?? []).map((incident) => ({ ...incident }))
      : null;
  const beforeCeklis: CeklisSnapshot | null =
    ceklisRelevant && !isBootstrap
      ? (JSON.parse(
          JSON.stringify(extractCeklisSnapshot(store))
        ) as CeklisSnapshot)
      : null;
  const beforeNotifications = beforeCeklis
    ? [...(store.notifications ?? [])]
    : null;
  const beforeTenant: TenantSnapshot | null =
    tenantRelevant && !isBootstrap
      ? (JSON.parse(
          JSON.stringify(extractTenantSnapshot(store))
        ) as TenantSnapshot)
      : null;
  const beforeTenantNotifications = beforeTenant
    ? [...(store.notifications ?? [])]
    : null;
  const beforeRonde: RondeSnapshot | null =
    rondeRelevant && !isBootstrap
      ? (JSON.parse(
          JSON.stringify(extractRondeSnapshot(store))
        ) as RondeSnapshot)
      : null;
  const beforeRondeNotifications = beforeRonde
    ? [...(store.notifications ?? [])]
    : null;
  const beforeKomiteK3: KomiteK3Snapshot | null =
    komiteK3Relevant && !isBootstrap
      ? (JSON.parse(
          JSON.stringify(extractKomiteK3Snapshot(store))
        ) as KomiteK3Snapshot)
      : null;
  const beforeKomiteK3Notifications = beforeKomiteK3
    ? [...(store.notifications ?? [])]
    : null;
  const beforePengaturan: PengaturanSnapshot | null =
    pengaturanRelevant && !isBootstrap
      ? (JSON.parse(
          JSON.stringify(currentPengaturanSnapshot(store))
        ) as PengaturanSnapshot)
      : null;
  const beforePengaturanNotifications = beforePengaturan
    ? [...(store.notifications ?? [])]
    : null;
  const beforeModulLain: Array<{
    group: ModulLainGroup;
    snapshot: ModulLainSnapshot;
  }> = isBootstrap
    ? []
    : modulLainRelevantGroups.map((group) => ({
        group,
        snapshot: JSON.parse(
          JSON.stringify(extractModulLainSnapshot(store, group))
        ) as ModulLainSnapshot,
      }));
  const beforeModulLainNotifications =
    beforeModulLain.length > 0 ? [...(store.notifications ?? [])] : null;

  if (!beforeLogbook && !beforeIncidents && !beforeCeklis && !beforeTenant && !beforeRonde && !beforeKomiteK3 && !beforePengaturan && beforeModulLain.length === 0) {
    return handleLocalApiRequestInner(inputUrl, init);
  }

  const response = await handleLocalApiRequestInner(inputUrl, init);
  if (!response.ok) return response;

  const afterStore = loadStore();
  let failedModulLainGroup: ModulLainGroup | null = null;
  // Rujukan entri yang berubah/terhapus pada mutasi ini, untuk
  // antrean sinkron otomatis bila dorongan ke Sheets gagal
  // (mis. jaringan terkendala): data tetap tersimpan di
  // perangkat dan tersinkron sendiri saat jaringan kembali.
  const pendingCandidates: Array<{
    group: PendingSyncGroup;
    kind?: string;
    changed: PendingSyncRef[];
    deleted: PendingSyncRef[];
  }> = [];
  const refsOf = (
    entries: Array<{ tab: string; rowId: string; kind: string }>
  ): PendingSyncRef[] =>
    entries.map((entry) => ({
      tab: entry.tab,
      rowId: entry.rowId,
      kind: entry.kind,
    }));
  if (beforeLogbook && kind) {
    const beforeById = new Map(beforeLogbook.map((entry) => [entry.id, entry]));
    const after = logbookList(afterStore, kind);
    const afterIds = new Set(after.map((entry) => entry.id));
    pendingCandidates.push({
      group: 'logbook',
      kind,
      changed: after
        .filter((entry) => {
          const prev = beforeById.get(entry.id);
          return !prev || JSON.stringify(prev) !== JSON.stringify(entry);
        })
        .map((entry) => ({ rowId: entry.id })),
      deleted: beforeLogbook
        .filter((entry) => !afterIds.has(entry.id))
        .map((entry) => ({ rowId: entry.id })),
    });
  }
  if (beforeIncidents) {
    const beforeById = new Map(
      beforeIncidents.map((incident) => [incident.id, incident])
    );
    const after = afterStore.incidents ?? [];
    const afterIds = new Set(after.map((incident) => incident.id));
    pendingCandidates.push({
      group: 'insiden',
      changed: after
        .filter((incident) => {
          const prev = beforeById.get(incident.id);
          return !prev || JSON.stringify(prev) !== JSON.stringify(incident);
        })
        .map((incident) => ({ rowId: incident.id })),
      deleted: beforeIncidents
        .filter((incident) => !afterIds.has(incident.id))
        .map((incident) => ({ rowId: incident.id })),
    });
  }
  if (beforeCeklis) {
    const diff = diffCeklisEntries(
      entriesFromSnapshot(beforeCeklis),
      entriesFromSnapshot(extractCeklisSnapshot(afterStore))
    );
    pendingCandidates.push({
      group: 'ceklis',
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  if (beforeTenant) {
    const diff = diffTenantEntries(
      entriesFromTenantSnapshot(beforeTenant),
      entriesFromTenantSnapshot(extractTenantSnapshot(afterStore))
    );
    pendingCandidates.push({
      group: 'tenant',
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  if (beforeRonde) {
    const diff = diffRondeEntries(
      entriesFromRondeSnapshot(beforeRonde),
      entriesFromRondeSnapshot(extractRondeSnapshot(afterStore))
    );
    pendingCandidates.push({
      group: 'ronde',
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  if (beforeKomiteK3) {
    const diff = diffKomiteK3Entries(
      entriesFromKomiteK3Snapshot(beforeKomiteK3),
      entriesFromKomiteK3Snapshot(extractKomiteK3Snapshot(afterStore))
    );
    pendingCandidates.push({
      group: 'komiteK3',
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  if (beforePengaturan) {
    const diff = diffPengaturanEntries(
      entriesFromPengaturanSnapshot(beforePengaturan),
      entriesFromPengaturanSnapshot(currentPengaturanSnapshot(afterStore))
    );
    pendingCandidates.push({
      group: 'pengaturan',
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  for (const { group, snapshot: beforeSnapshot } of beforeModulLain) {
    const diff = diffModulLainEntries(
      entriesFromModulLainSnapshot(beforeSnapshot, group),
      entriesFromModulLainSnapshot(
        extractModulLainSnapshot(afterStore, group),
        group
      )
    );
    pendingCandidates.push({
      group: `modulLain:${group}`,
      changed: refsOf(diff.changed),
      deleted: refsOf(diff.deleted),
    });
  }
  try {
    if (beforeLogbook && kind) {
      const beforeById = new Map(beforeLogbook.map((entry) => [entry.id, entry]));
      const after = logbookList(afterStore, kind);
      const afterIds = new Set(after.map((entry) => entry.id));
      const changed = after.filter((entry) => {
        const prev = beforeById.get(entry.id);
        return !prev || JSON.stringify(prev) !== JSON.stringify(entry);
      });
      const deletedIds = beforeLogbook
        .filter((entry) => !afterIds.has(entry.id))
        .map((entry) => entry.id);
      if (changed.length > 0 || deletedIds.length > 0) {
        const pushed = await pushLogbookEntries(kind, changed, beforeById, actorName);
        await deleteLogbookEntries(kind, deletedIds);
        if (pushed.length > 0) {
          const pushedById = new Map(pushed.map((entry) => [entry.id, entry]));
          setLogbookList(
            afterStore,
            kind,
            logbookList(afterStore, kind).map((entry) => pushedById.get(entry.id) ?? entry)
          );
          persistStore(afterStore);
        }
      }
    }
    if (beforeIncidents) {
      const beforeById = new Map(
        beforeIncidents.map((incident) => [incident.id, incident])
      );
      const after = afterStore.incidents ?? [];
      const afterIds = new Set(after.map((incident) => incident.id));
      const changed = after.filter((incident) => {
        const prev = beforeById.get(incident.id);
        return !prev || JSON.stringify(prev) !== JSON.stringify(incident);
      });
      const deletedIds = beforeIncidents
        .filter((incident) => !afterIds.has(incident.id))
        .map((incident) => incident.id);
      if (changed.length > 0) {
        await pushIncidents(changed, beforeById, actorName);
      }
      if (deletedIds.length > 0) {
        await deleteIncidents(deletedIds);
      }
    }
    if (beforeCeklis) {
      const { changed, deleted } = diffCeklisEntries(
        entriesFromSnapshot(beforeCeklis),
        entriesFromSnapshot(extractCeklisSnapshot(afterStore))
      );
      if (changed.length > 0) {
        await pushCeklisEntries(changed, actorName);
      }
      if (deleted.length > 0) {
        await deleteCeklisEntries(deleted);
      }
    }
    if (beforeTenant) {
      const { changed, deleted } = diffTenantEntries(
        entriesFromTenantSnapshot(beforeTenant),
        entriesFromTenantSnapshot(extractTenantSnapshot(afterStore))
      );
      if (changed.length > 0) {
        await pushTenantEntries(changed, actorName);
      }
      if (deleted.length > 0) {
        await deleteTenantEntries(deleted);
      }
    }
    if (beforeRonde) {
      const { changed, deleted } = diffRondeEntries(
        entriesFromRondeSnapshot(beforeRonde),
        entriesFromRondeSnapshot(extractRondeSnapshot(afterStore))
      );
      if (changed.length > 0) {
        await pushRondeEntries(changed, actorName);
      }
      if (deleted.length > 0) {
        await deleteRondeEntries(deleted);
      }
    }
    if (beforeKomiteK3) {
      const { changed, deleted } = diffKomiteK3Entries(
        entriesFromKomiteK3Snapshot(beforeKomiteK3),
        entriesFromKomiteK3Snapshot(extractKomiteK3Snapshot(afterStore))
      );
      if (changed.length > 0) {
        await pushKomiteK3Entries(changed, actorName);
      }
      if (deleted.length > 0) {
        await deleteKomiteK3Entries(deleted);
      }
    }
    if (beforePengaturan) {
      const afterPengaturan = currentPengaturanSnapshot(afterStore);
      const { changed, deleted } = diffPengaturanEntries(
        entriesFromPengaturanSnapshot(beforePengaturan),
        entriesFromPengaturanSnapshot(afterPengaturan)
      );
      if (changed.length > 0) {
        await pushPengaturanEntries(changed, actorName);
      }
      if (deleted.length > 0) {
        await deletePengaturanEntries(deleted);
      }
      saveSyncedPengaturanEntries(
        entriesFromPengaturanSnapshot(afterPengaturan)
      );
    }
    for (const { group, snapshot: beforeSnapshot } of beforeModulLain) {
      failedModulLainGroup = group;
      const { changed, deleted } = diffModulLainEntries(
        entriesFromModulLainSnapshot(beforeSnapshot, group),
        entriesFromModulLainSnapshot(
          extractModulLainSnapshot(afterStore, group),
          group
        )
      );
      if (changed.length > 0) {
        await pushModulLainEntries(group, changed, actorName);
      }
      if (deleted.length > 0) {
        await deleteModulLainEntries(group, deleted);
      }
    }
    failedModulLainGroup = null;
    return response;
  } catch (err) {
    // Dorongan ke Sheets gagal (jaringan terkendala / pintu
    // server belum bisa): perubahan TIDAK dibatalkan. Data
    // tetap tersimpan ter-backup di perangkat ini dan masuk
    // antrean sinkron otomatis; tersinkron sendiri saat
    // jaringan kembali tanpa menekan apa pun.
    void err;
    void failedModulLainGroup;
    persistStore(afterStore);
    enqueuePendingSync(pendingCandidates);
    installSyncRetry();
    return response;
  }
}
