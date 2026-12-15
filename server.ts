import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { FLOWCHART_BRANCHES, MODULE_CATALOG, MODULE_MAP } from './src/data/flowchartCatalog';
import { buildDynamicPortalShowcase } from './src/utils/portalShowcase';
import { APAR_FLOORS_ORDER, APAR_MEDIA_TYPES, APAR_MONTHS, createInitialAparSeed } from './src/data/aparSeed';
import { APAR_SPARE_CONDITIONS, createInitialAparSpareSeed } from './src/data/aparSpareSeed';
import {
  createInitialHydrantSeed,
  HYDRANT_BOX_TYPES,
  HYDRANT_DEFAULT_DEPARTMENT,
  HYDRANT_DOCUMENT_CODE,
  HYDRANT_FLOORS_ORDER,
} from './src/data/hydrantConfig';
import {
  createHistoricalDomesticWasteSeed,
  createInitialDomesticWasteSeed,
  derivePeriodLabelFromIso,
  formatIsoToExcelDate,
} from './src/data/domesticWasteSeed';
import {
  createInitialSumatoSeed,
  SUMATO_DEFAULT_CAPACITY_KG,
  SUMATO_DEFAULT_EXP_DATE,
  SUMATO_DEFAULT_MODEL,
  SUMATO_DEFAULT_TYPE,
  SUMATO_FLOORS_ORDER,
} from './src/data/sumatoSeed';
import {
  createInitialKotakK3Seed,
  createStandardKotakK3Items,
  KOTAK_K3_BOX_TYPES,
  KOTAK_K3_FLOORS_ORDER,
  KOTAK_K3_ITEM_CONDITIONS,
} from './src/data/kotakK3Seed';
import { createInitialKotakP3kSeed } from './src/data/kotakP3kSeed';
import { createInitialEyeWashSeed } from './src/data/eyeWashSeed';
import { KOTAK_K3_STANDARD_EQUIPMENT_LIST } from './src/utils/kotakK3Barcode';
import { KOTAK_P3K_TYPE_A_ITEMS } from './src/utils/kotakP3kBarcode';
import { EYE_WASH_CHECKLIST_ITEMS, EYE_WASH_WEEKS } from './src/utils/eyeWashBarcode';
import { allocateNextDocumentCode } from './src/utils/docSequence';
import {
  createInitialEvacuationEquipmentSeed,
  EVACUATION_CATEGORIES_ORDER,
  EVACUATION_CONDITIONS,
  EVACUATION_FLOORS_ORDER,
} from './src/data/evacuationEquipmentSeed';
import {
  APD_CONDITIONS,
  APD_UNITS,
  createInitialApdInventorySeed,
} from './src/data/apdInventorySeed';
import {
  FIRE_DRILL_ALLOWED_MIMES,
  FIRE_DRILL_MAX_FILE_BYTES,
  FIRE_DRILL_SCENARIOS,
  FIRE_DRILL_STATUSES,
} from './src/data/fireDrillConfig';
import { createInitialConstructionRenovationSubRecords } from './src/data/constructionRenovationConfig';
import { createInitialEmergencyDisasterSubRecords } from './src/data/emergencyDisasterConfig';
import {
  ALL_ENV_REPORT_DOC_TYPES,
  ENV_REPORT_AGENCIES_BY_PLATFORM,
  ENV_REPORT_PERIOD_TYPES,
  ENV_REPORT_PLATFORMS,
  createInitialEnvReportSeedRecords,
  evaluateEnvReportReminder,
  resolveEnvReportData,
} from './src/data/envReportConfig';
import { createInitialFireProtectionSubRecords } from './src/data/fireProtectionConfig';
import { createInitialInventorySubRecords } from './src/data/inventoryConfig';
import {
  KDM_FOLLOW_UP_STATUSES,
  KDM_SIGNAGE_CONDITIONS,
  createInitialKdmSeedRecords,
  inferKdmFloorZone,
} from './src/data/kdmConfig';
import {
  LIMBAH_B3_ACTIVITY_STAGES,
  LIMBAH_B3_STORAGE_CONDITIONS,
  LIMBAH_B3_WASTE_CATEGORIES,
  createInitialLimbahB3SeedRecords,
  getWasteCodeForCategory,
} from './src/data/limbahB3Config';
import { createInitialOccupationalHealthSubRecords } from './src/data/occupationalHealthConfig';
import {
  PEST_INSPECTOR_SOURCES,
  PEST_RCA_FACTOR_CATEGORIES,
  PEST_TYPES,
  createInitialPestControlSubRecords,
} from './src/data/pestControlConfig';
import {
  WATER_EQUIPMENT_CONDITIONS,
  WATER_LAB_CATEGORIES,
  WATER_SHIFTS,
  WATER_SYSTEM_TYPES,
  createInitialWaterManagementSubRecords,
} from './src/data/waterManagementConfig';
import { createInitialSeedPayload } from './src/data/seedData';
import { createInitialTenantProfilesSeed } from './src/data/tenantAuditConfig';
import { createOfficialWorkAccident2026Seed } from './src/data/workAccident2026Seed';
import {
  WORK_ENV_ERGONOMICS_METHODS,
  WORK_ENV_ERGONOMICS_RISK_LEVELS,
  WORK_ENV_EXECUTOR_TYPES,
  WORK_ENV_FACTORS,
  WORK_ENV_NAB_STATUSES,
  createInitialWorkEnvironmentSubRecords,
} from './src/data/workEnvironmentConfig';
import { createInitialWorkSafetySubRecords } from './src/data/workSafetyConfig';
import {
  FACILITY_TOUR_TEMPLATE_ITEMS,
  FACILITY_TOUR_TEMPLATE_MAP,
  MFK_MINUTES_DEFAULT_TOPICS,
  formatFacilityTourItemFullLabel,
} from './src/data/facilityTourConfig';
import { syncAparExpiryNotificationList } from './src/utils/aparExpiry';
import {
  B3_EVENT_KIND_OPTIONS,
  B3_MATERIAL_OPTIONS,
  B3_SPILL_DOC_CODE,
  INCIDENT_TYPE_CATALOG,
  computeThreeMonthFollowUpDate,
  createDefaultBloodCheckRounds,
  evaluateBloodFollowUpStatus,
  normalizeBloodCheckRounds,
  resolveIncidentType,
} from './src/utils/incidentWorkflow';
import type {
  AparCheckStatus,
  AparFloorGroup,
  AparMediaType,
  AparMonthKey,
  AparMonthlyInspection,
  AparSpareCondition,
  AparSpareEntry,
  AparUnit,
  ApdCondition,
  ApdInventoryItem,
  ApdUnitType,
  ApdUsageRecord,
  ApdUsageStatus,
  ApdUsageType,
  ArchiveDocument,
  ArchiveFolder,
  ArchiveFolderColor,
  B3EventKind,
  B3MaterialForm,
  B3SpillFormData,
  BootstrapPayload,
  DomesticWasteEntry,
  EnvReportDocumentType,
  EnvReportPeriodType,
  EnvReportPlatform,
  EnvReportRecordPayload,
  EvacuationEquipmentCategory,
  EvacuationEquipmentCondition,
  EvacuationEquipmentFloor,
  EvacuationEquipmentItem,
  FireDrillDocumentMeta,
  FireDrillReport,
  FireDrillScenario,
  FireDrillStatus,
  GhsPictogramKey,
  HseRecord,
  HydrantBoxType,
  HydrantFloorGroup,
  HydrantMonthlyInspection,
  HydrantUnit,
  IncidentCategory,
  IncidentFirstReporterType,
  IncidentInvestigationReport,
  IncidentOfficerImpact,
  IncidentRecipientUnit,
  IncidentReport,
  IncidentReportType,
  IncidentWorkScope,
  InventoryCategoryKind,
  InventoryChecklistItem,
  InventoryChecklistMark,
  InventoryRecordPayload,
  InvestigationEvidenceAttachment,
  InvestigationUnitFinding,
  InvestigationUnitName,
  KdmFollowUpStatus,
  KdmInspectionPayload,
  KdmSignageCondition,
  LimbahB3ActivityStage,
  LimbahB3RecordPayload,
  LimbahB3StorageCondition,
  LimbahB3WasteCategory,
  SpillKitBoxContentItem,
  SpillKitWeekMark,
  SpillKitWeeklyCardData,
  SpillKitWeeklyCardRow,
  KotakK3BoxType,
  KotakK3CheckMark,
  KotakK3EquipmentItem,
  KotakK3FloorGroup,
  KotakK3ItemCondition,
  KotakK3MonthlyInspection,
  KotakK3Unit,
  KotakP3kCheckMark,
  KotakP3kMonthlyInspection,
  KotakP3kUnit,
  EyeWashEquipmentType,
  EyeWashMonthlyInspection,
  EyeWashUnit,
  EyeWashWeekEntry,
  EyeWashWeekKey,
  EyeWashWeekMark,
  ModuleId,
  NeedlestickBloodCheckData,
  NeedlestickBloodCheckResultStatus,
  NeedlestickBloodCheckRound,
  ContractorAuditMark,
  PcraChecklistAnswer,
  PcraParameterKey,
  PcraPatientRiskGroup,
  PcraRecordPayload,
  PcraRiskClass,
  PcraWorkType,
  PestControlRecordPayload,
  PestInspectorSource,
  PestRcaCorrectiveAction,
  PestRcaFactorCategory,
  PestRcaFactorEntry,
  PestType,
  RealtimeNotification,
  RecordStatus,
  ReportAttachment,
  TenantProfile,
  RiskLevel,
  SessionUser,
  SumatoFloorGroup,
  SumatoUnit,
  UserRole,
  VerifikatorUnit,
  VictimStatusGroup,
  WaterEquipmentCondition,
  WaterLabMeasurementCategory,
  WaterLabParameterResult,
  WaterMeasurementShift,
  WaterOperationalRecordPayload,
  WaterSystemType,
  WorkAccidentFormData,
  WorkAccidentSeverityCode,
  WorkEnvErgonomicsMethod,
  WorkEnvErgonomicsRisk,
  WorkEnvFactor,
  WorkEnvMeasurementPayload,
  WorkEnvNabStatus,
} from './src/types/hse';

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral in-memory fallback signing secret when SESSION_SECRET is unset
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Safe confined persistence directory
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'hse-store.json');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'hse-accounts.json');
const FIRE_DRILL_FILES_DIR = path.resolve(DATA_DIR, 'fire-drill-files');
const ARCHIVE_FILES_DIR = path.resolve(DATA_DIR, 'archive-files');

if (
  !STORE_FILE.startsWith(DATA_DIR + path.sep) ||
  !ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep) ||
  !FIRE_DRILL_FILES_DIR.startsWith(DATA_DIR + path.sep) ||
  !ARCHIVE_FILES_DIR.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid persistence file path');
}

interface StoredAccount extends SessionUser {
  passwordHash: string;
}

const DEFAULT_ADMIN_AVATAR = '/src/assets/images/avatar_admin_hse_1795857595418.jpg';
const DEFAULT_STAFF_AVATAR = '/src/assets/images/avatar_staff_nurse_1795857595230.jpg';

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function toPublicUser(acc: StoredAccount): SessionUser {
  const { passwordHash: _ignored, ...pub } = acc;
  return pub;
}

function atomicWriteJson(targetPath: string, data: unknown): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const baseName = path.basename(targetPath);
  const tempFile = path.resolve(DATA_DIR, `${baseName}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempFile, targetPath);
}

function loadStore(): BootstrapPayload {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as BootstrapPayload;
      if (Array.isArray(parsed.records) && Array.isArray(parsed.incidents) && Array.isArray(parsed.notifications)) {
        const hadLegacyRiskRegister =
          Object.prototype.hasOwnProperty.call(parsed, 'riskRegister') ||
          parsed.records.some((r) => (r.moduleId as string) === 'risk_register');
        const hasAparUnits = Array.isArray(parsed.aparUnits) && parsed.aparUnits.length > 0;
        const hasAparSpareUnits = Array.isArray(parsed.aparSpareUnits) && parsed.aparSpareUnits.length > 0;
        const hasHydrantUnits = Array.isArray(parsed.hydrantUnits) && parsed.hydrantUnits.length > 0;
        const hasSumatoUnits = Array.isArray(parsed.sumatoUnits) && parsed.sumatoUnits.length > 0;
        const hasKotakK3Units = Array.isArray(parsed.kotakK3Units) && parsed.kotakK3Units.length > 0;
        const hasFireDrillReports = Array.isArray(parsed.fireDrillReports);
        const hasEvacuationEquipment =
          Array.isArray(parsed.evacuationEquipment) && parsed.evacuationEquipment.length > 0;
        const hasApdInventory = Array.isArray(parsed.apdInventory) && parsed.apdInventory.length > 0;
        const hasApdUsages = Array.isArray(parsed.apdUsages);
        const hasDomesticWaste = Array.isArray(parsed.domesticWaste) && parsed.domesticWaste.length > 0;
        const hasTenants = Array.isArray(parsed.tenants) && parsed.tenants.length > 0;

        // Migrate legacy guessed Hydrant seed (HI.L10-01 / HO-21) to official MHKN inventory (H.B-01..H.R-22)
        let hydratedHydrants = hasHydrantUnits ? parsed.hydrantUnits! : createInitialHydrantSeed();
        let hydrantMigrated = false;
        if (hasHydrantUnits) {
          const isLegacySeed = hydratedHydrants.some(
            (u) =>
              u.nomor === 'HI.L10-01' ||
              u.nomor === 'HO-21' ||
              (u.lantai as string) === 'LANTAI 10' ||
              (u.lantai as string) === 'OUTDOOR'
          );
          if (isLegacySeed) {
            const customAdded = hydratedHydrants.filter(
              (u) =>
                !/^hyd-\d{2}$/.test(u.id) &&
                !u.nomor.startsWith('HI.') &&
                !u.nomor.startsWith('HO-')
            );
            hydratedHydrants = [...createInitialHydrantSeed(), ...customAdded];
            hydrantMigrated = true;
          }
        }

        let hydratedWaste = hasDomesticWaste ? parsed.domesticWaste! : createInitialDomesticWasteSeed();
        let wasteBackfilled = false;
        if (hasDomesticWaste) {
          const existingIds = new Set(hydratedWaste.map((e) => e.id));
          const hasSepOrOkt = hydratedWaste.some(
            (e) => e.periodLabel === 'SEPTEMBER 2026' || e.periodLabel === 'OKTOBER 2026'
          );
          if (!hasSepOrOkt) {
            const historical = createHistoricalDomesticWasteSeed().filter((e) => !existingIds.has(e.id));
            if (historical.length > 0) {
              hydratedWaste = [...historical, ...hydratedWaste];
              wasteBackfilled = true;
            }
          }
        }
        let hydratedSumato = hasSumatoUnits ? parsed.sumatoUnits! : createInitialSumatoSeed();
        let sumatoMigrated = false;
        if (hasSumatoUnits) {
          hydratedSumato = hydratedSumato.map((u) => {
            const needsModel = !u.namaApar;
            const needsPowder = !u.jenis || u.jenis.trim().toUpperCase() === 'SUMATO';
            if (needsModel || needsPowder) {
              sumatoMigrated = true;
              return {
                ...u,
                namaApar: u.namaApar?.trim() || SUMATO_DEFAULT_MODEL,
                jenis: needsPowder ? SUMATO_DEFAULT_TYPE : u.jenis,
              };
            }
            return u;
          });
        }

        // Migrate legacy 4 mock incidents (inc-2026-001..004) to official 2026 MHKN P2K3 dataset (9 real cases)
        const LEGACY_MOCK_INCIDENT_IDS = new Set([
          'inc-2026-001',
          'inc-2026-002',
          'inc-2026-003',
          'inc-2026-004',
        ]);
        let hydratedIncidents = parsed.incidents;
        let hydratedNotifications = parsed.notifications;
        let incidentsMigrated = false;

        const hasOfficial2026Cases = hydratedIncidents.some((i) => i.id === 'kk-2026-01');
        const hasLegacyMocks = hydratedIncidents.some((i) => LEGACY_MOCK_INCIDENT_IDS.has(i.id));
        if (hasLegacyMocks || !hasOfficial2026Cases) {
          const officialCases = createOfficialWorkAccident2026Seed();
          const officialIds = new Set(officialCases.map((c) => c.id));
          const customUserIncidents = hydratedIncidents.filter(
            (i) => !LEGACY_MOCK_INCIDENT_IDS.has(i.id) && !officialIds.has(i.id)
          );
          hydratedIncidents = [...customUserIncidents, ...officialCases];
          hydratedNotifications = hydratedNotifications.map((n) =>
            n.id === 'notif-001' && n.incidentId === 'inc-2026-001'
              ? {
                  ...n,
                  title: 'Insiden Tertusuk Jarum — Ruang Rawat Inap (NSI-MHKN-2026-009)',
                  message:
                    'Meyline Widyastuti (Perawat) melaporkan insiden tertusuk jarum leukogen. Sedang dalam investigasi K3, PPI & QRM.',
                  severity: 'Sedang',
                  incidentId: 'kk-2026-09',
                  recipients: ['ADMIN', 'PPI', 'QR', 'Human Capital'],
                }
              : n
          );
          incidentsMigrated = true;
        }

        // Migrate legacy ling_kdm "Higiene Dapur" seed record & upgrade/backfill structured KDM records
        let hydratedRecords = parsed.records;
        let kdmMigrated = false;
        const freshKdmSeeds = createInitialKdmSeedRecords();
        const freshKdmById = new Map(freshKdmSeeds.map((r) => [r.id, r]));
        const hasLegacyKdmKitchen = hydratedRecords.some(
          (r) =>
            r.moduleId === 'ling_kdm' &&
            (/higiene|dapur/i.test(r.subCategory || '') || /higiene|dapur/i.test(r.title || ''))
        );
        if (hasLegacyKdmKitchen) {
          const freshKdmIds = new Set(freshKdmSeeds.map((r) => r.id));
          const remainingRecords = hydratedRecords.filter(
            (r) =>
              !(
                r.moduleId === 'ling_kdm' &&
                (/higiene|dapur/i.test(r.subCategory || '') || /higiene|dapur/i.test(r.title || ''))
              ) && !freshKdmIds.has(r.id)
          );
          hydratedRecords = [...remainingRecords, ...freshKdmSeeds];
          kdmMigrated = true;
        } else {
          hydratedRecords = hydratedRecords.map((rec) => {
            const upgraded = freshKdmById.get(rec.id);
            if (upgraded && !rec.kdmData) {
              kdmMigrated = true;
              return upgraded;
            }
            return rec;
          });
          const currentKdmIds = new Set(hydratedRecords.map((r) => r.id));
          const missingKdmSeeds = freshKdmSeeds.filter((s) => !currentKdmIds.has(s.id));
          if (missingKdmSeeds.length > 0) {
            hydratedRecords = [...hydratedRecords, ...missingKdmSeeds];
            kdmMigrated = true;
          }
        }

        // Backfill 7-pillar Fire Protection records (FSRA, Pelatihan APAR/Hydrant, MCFA, Proteksi Pasif, Uji Coba, Audit MKKG)
        let fireSubRecordsBackfilled = false;
        const fireSubSeeds = createInitialFireProtectionSubRecords();
        const existingRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingFireSeeds = fireSubSeeds.filter((s) => !existingRecordIds.has(s.id));
        if (missingFireSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingFireSeeds];
          fireSubRecordsBackfilled = true;
        }

        // Backfill 6-pillar Work Safety records (JSA Work Permits, Ronde Fasilitas, Inspeksi Tenant, Area Berpotensi, Kotak P3K)
        let workSafetySubRecordsBackfilled = false;
        const workSafetySubSeeds = createInitialWorkSafetySubRecords();
        const updatedRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingWorkSafetySeeds = workSafetySubSeeds.filter((s) => !updatedRecordIds.has(s.id));
        if (missingWorkSafetySeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingWorkSafetySeeds];
          workSafetySubRecordsBackfilled = true;
        }
        // Upgrade legacy seeded Ronde Fasilitas (55-item MHKN/K3/032/2025-00) & Inspeksi Tenant (93-item Audit Tenant Revisi) records
        const rondeSeedById = new Map(
          workSafetySubSeeds
            .filter((s) => s.id === 'rec-ws-ronde-01' || s.id === 'rec-ws-ronde-02')
            .map((s) => [s.id, s])
        );
        const tenantSeedById = new Map(
          workSafetySubSeeds
            .filter((s) => s.id === 'rec-ws-tenant-01' || s.id === 'rec-ws-tenant-02')
            .map((s) => [s.id, s])
        );
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgradedRonde = rondeSeedById.get(rec.id);
          if (upgradedRonde && !rec.facilityTourData) {
            workSafetySubRecordsBackfilled = true;
            return upgradedRonde;
          }
          const upgradedTenant = tenantSeedById.get(rec.id);
          const isLegacyPlaceholderTenant =
            rec.tenantAuditData?.namaTenant === 'Point Coffee & Minimarket MHKN' ||
            rec.tenantAuditData?.namaTenant === 'Kafetaria Lower Ground (Booth 1–4)';
          if (upgradedTenant && (!rec.tenantAuditData || isLegacyPlaceholderTenant)) {
            workSafetySubRecordsBackfilled = true;
            return upgradedTenant;
          }
          return rec;
        });

        // Backfill 3-pillar Occupational Health records (Staf Terpapar Infeksi, Mapping Area Infeksi, Monitoring MCU, Area Berpotensi Kekerasan)
        let occupationalHealthSubRecordsBackfilled = false;
        const occupationalHealthSubSeeds = createInitialOccupationalHealthSubRecords();
        const ohRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingOhSeeds = occupationalHealthSubSeeds.filter((s) => !ohRecordIds.has(s.id));
        if (missingOhSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingOhSeeds];
          occupationalHealthSubRecordsBackfilled = true;
        }

        // Backfill 2-pillar Emergency & Disaster records (HVA Internal/Eksternal & Simulasi Wabah/Disaster Drill)
        let emergencyDisasterSubRecordsBackfilled = false;
        const emergencySubSeeds = createInitialEmergencyDisasterSubRecords();
        const emgRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingEmgSeeds = emergencySubSeeds.filter((s) => !emgRecordIds.has(s.id));
        if (missingEmgSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingEmgSeeds];
          emergencyDisasterSubRecordsBackfilled = true;
        }

        // Backfill & upgrade 5-pillar Construction & Renovation (PCRA) records
        let constructionRenovationSubRecordsBackfilled = false;
        const constructionSubSeeds = createInitialConstructionRenovationSubRecords();
        const constructionSeedById = new Map(constructionSubSeeds.map((s) => [s.id, s]));
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = constructionSeedById.get(rec.id);
          if (upgraded && !rec.pcraData) {
            constructionRenovationSubRecordsBackfilled = true;
            return upgraded;
          }
          return rec;
        });
        const pcraRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingPcraSeeds = constructionSubSeeds.filter((s) => !pcraRecordIds.has(s.id));
        if (missingPcraSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingPcraSeeds];
          constructionRenovationSubRecordsBackfilled = true;
        }

        // Backfill & upgrade Data Inventaris (238 official MHKN 2026 B3, Spill Kit, Checklist) records
        let inventorySubRecordsBackfilled = false;
        const LEGACY_STUB_B3_IDS = new Set([
          'rec-inv-b3-01',
          'rec-inv-b3-02',
          'rec-inv-b3-03',
          'rec-inv-b3-04',
        ]);
        const inventorySubSeeds = createInitialInventorySubRecords();
        const inventorySeedById = new Map(inventorySubSeeds.map((s) => [s.id, s]));
        const hasLegacyB3Stubs = hydratedRecords.some((r) => LEGACY_STUB_B3_IDS.has(r.id));
        if (hasLegacyB3Stubs) {
          hydratedRecords = hydratedRecords.filter((r) => !LEGACY_STUB_B3_IDS.has(r.id));
          inventorySubRecordsBackfilled = true;
        }
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = inventorySeedById.get(rec.id);
          if (upgraded && !rec.inventoryData) {
            inventorySubRecordsBackfilled = true;
            return upgraded;
          }
          if (
            upgraded &&
            (rec.id === 'rec-inv-chk-01' || rec.id === 'rec-inv-chk-02') &&
            LEGACY_STUB_B3_IDS.has(rec.inventoryData?.linkedInventoryId ?? '')
          ) {
            inventorySubRecordsBackfilled = true;
            return upgraded;
          }
          if (
            upgraded &&
            (rec.id === 'rec-b3-01' || rec.id === 'rec-inv-spk-02' || rec.id === 'rec-inv-spk-03') &&
            (!rec.inventoryData?.boxContents || rec.inventoryData.boxContents.length === 0)
          ) {
            inventorySubRecordsBackfilled = true;
            return {
              ...rec,
              inventoryData: {
                ...upgraded.inventoryData!,
                ...rec.inventoryData,
                boxContents: upgraded.inventoryData?.boxContents,
              },
            };
          }
          if (
            upgraded &&
            (rec.id === 'rec-inv-chk-03' || rec.id === 'rec-inv-chk-04') &&
            !rec.inventoryData?.spillKitCard
          ) {
            inventorySubRecordsBackfilled = true;
            return upgraded;
          }
          return rec;
        });
        const invRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingInvSeeds = inventorySubSeeds.filter((s) => !invRecordIds.has(s.id));
        if (missingInvSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingInvSeeds];
          inventorySubRecordsBackfilled = true;
        }

        // Backfill & upgrade Pest Control structured sub-records (Komplain Harian, Temuan Petugas, Analisis RCA)
        let pestSubRecordsBackfilled = false;
        const pestSubSeeds = createInitialPestControlSubRecords();
        const pestSeedById = new Map(pestSubSeeds.map((s) => [s.id, s]));
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = pestSeedById.get(rec.id);
          if (upgraded && !rec.pestData) {
            pestSubRecordsBackfilled = true;
            return upgraded;
          }
          return rec;
        });
        const pestRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingPestSeeds = pestSubSeeds.filter((s) => !pestRecordIds.has(s.id));
        if (missingPestSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingPestSeeds];
          pestSubRecordsBackfilled = true;
        }

        // Backfill & upgrade Air Limbah (IPAL) & Air Bersih/RO structured sub-records
        let waterSubRecordsBackfilled = false;
        const waterSubSeeds = createInitialWaterManagementSubRecords();
        const waterSeedById = new Map(waterSubSeeds.map((s) => [s.id, s]));
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = waterSeedById.get(rec.id);
          if (upgraded && !rec.waterData) {
            waterSubRecordsBackfilled = true;
            return upgraded;
          }
          return rec;
        });
        const waterRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingWaterSeeds = waterSubSeeds.filter((s) => !waterRecordIds.has(s.id));
        if (missingWaterSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingWaterSeeds];
          waterSubRecordsBackfilled = true;
        }

        // Backfill Pengukuran Lingkungan Kerja (Rencana & Realisasi Jadwal Pelaksanaan)
        let workEnvSubRecordsBackfilled = false;
        const workEnvSubSeeds = createInitialWorkEnvironmentSubRecords();
        const workEnvRecordIds = new Set(hydratedRecords.map((r) => r.id));
        const missingWorkEnvSeeds = workEnvSubSeeds.filter((s) => !workEnvRecordIds.has(s.id));
        if (missingWorkEnvSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingWorkEnvSeeds];
          workEnvSubRecordsBackfilled = true;
        }

        // Backfill & upgrade Limbah B3 (Pemantauan & Checklist Pengelolaan Limbah B3)
        let limbahB3Backfilled = false;
        const limbahB3Seeds = createInitialLimbahB3SeedRecords();
        const limbahB3ById = new Map(limbahB3Seeds.map((s) => [s.id, s]));
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = limbahB3ById.get(rec.id);
          if (upgraded && !rec.b3WasteData) {
            limbahB3Backfilled = true;
            return upgraded;
          }
          return rec;
        });
        const limbahB3Ids = new Set(hydratedRecords.map((r) => r.id));
        const missingLimbahB3Seeds = limbahB3Seeds.filter((s) => !limbahB3Ids.has(s.id));
        if (missingLimbahB3Seeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingLimbahB3Seeds];
          limbahB3Backfilled = true;
        }

        // Backfill & upgrade Laporan Lingkungan (Bukti Dokumen: SKL & SIMPEL)
        let envReportsBackfilled = false;
        const envReportSeeds = createInitialEnvReportSeedRecords();
        const envReportById = new Map(envReportSeeds.map((s) => [s.id, s]));
        hydratedRecords = hydratedRecords.map((rec) => {
          const upgraded = envReportById.get(rec.id);
          if (upgraded && !rec.envReportData) {
            envReportsBackfilled = true;
            return upgraded;
          }
          return rec;
        });
        const envReportIds = new Set(hydratedRecords.map((r) => r.id));
        const missingEnvReportSeeds = envReportSeeds.filter((s) => !envReportIds.has(s.id));
        if (missingEnvReportSeeds.length > 0) {
          hydratedRecords = [...hydratedRecords, ...missingEnvReportSeeds];
          envReportsBackfilled = true;
        }

        const { riskRegister: _droppedRiskRegister, ...restParsed } = parsed as BootstrapPayload & {
          riskRegister?: unknown;
        };
        void _droppedRiskRegister;
        const cleanedRecords = hydratedRecords.filter((r) => (r.moduleId as string) !== 'risk_register');

        const kotakK3SeedsById = new Map(createInitialKotakK3Seed().map((u) => [u.id, u]));
        let kotakK3InspectionsBackfilled = false;
        const alreadyOfficialPdfV3 = Boolean(
          (parsed as BootstrapPayload & { kotakK3OfficialPdfV3?: boolean }).kotakK3OfficialPdfV3
        );
        const kotakK3PdfMigrated = !alreadyOfficialPdfV3;
        const hydratedKotakK3 = hasKotakK3Units
          ? parsed.kotakK3Units!.map((u) => {
              const seedMatch = kotakK3SeedsById.get(u.id);
              const nextItems =
                !alreadyOfficialPdfV3 && seedMatch ? seedMatch.items : u.items;
              const nextNomor =
                !alreadyOfficialPdfV3 && seedMatch ? seedMatch.nomor : u.nomor;
              const nextLantai =
                !alreadyOfficialPdfV3 && seedMatch ? seedMatch.lantai : u.lantai;
              const nextPosisi =
                !alreadyOfficialPdfV3 && seedMatch ? seedMatch.posisi : u.posisi;
              const nextJenisBox =
                !alreadyOfficialPdfV3 && seedMatch ? seedMatch.jenisBox : u.jenisBox;
              if (!u.inspections || Object.keys(u.inspections).length === 0) {
                if (seedMatch && seedMatch.inspections && Object.keys(seedMatch.inspections).length > 0) {
                  kotakK3InspectionsBackfilled = true;
                  return {
                    ...u,
                    nomor: nextNomor,
                    lantai: nextLantai,
                    posisi: nextPosisi,
                    jenisBox: nextJenisBox,
                    items: nextItems,
                    year: u.year || seedMatch.year || 2026,
                    inspections: seedMatch.inspections,
                  };
                }
              }
              return {
                ...u,
                nomor: nextNomor,
                lantai: nextLantai,
                posisi: nextPosisi,
                jenisBox: nextJenisBox,
                items: nextItems,
                year: u.year || 2026,
                inspections: u.inspections || {},
              };
            })
          : createInitialKotakK3Seed();

        const hasKotakP3kUnits = Array.isArray(parsed.kotakP3kUnits) && parsed.kotakP3kUnits.length > 0;
        const hasEyeWashUnits = Array.isArray(parsed.eyeWashUnits) && parsed.eyeWashUnits.length > 0;
        const rawCounters = (parsed as BootstrapPayload & { docSequenceCounters?: Record<string, number> })
          .docSequenceCounters;
        const docSequenceCounters: Record<string, number> =
          rawCounters && typeof rawCounters === 'object' && !Array.isArray(rawCounters)
            ? { ...rawCounters }
            : {};

        const hydrated: BootstrapPayload & {
          docSequenceCounters?: Record<string, number>;
          kotakK3UniformStandardV2?: boolean;
          kotakK3OfficialPdfV3?: boolean;
        } = {
          ...restParsed,
          records: cleanedRecords,
          incidents: hydratedIncidents,
          notifications: hydratedNotifications,
          aparUnits: hasAparUnits ? parsed.aparUnits : createInitialAparSeed(),
          aparSpareUnits: hasAparSpareUnits ? parsed.aparSpareUnits : createInitialAparSpareSeed(),
          hydrantUnits: hydratedHydrants,
          sumatoUnits: hydratedSumato,
          kotakK3Units: hydratedKotakK3,
          kotakP3kUnits: hasKotakP3kUnits ? parsed.kotakP3kUnits : createInitialKotakP3kSeed(),
          eyeWashUnits: hasEyeWashUnits ? parsed.eyeWashUnits : createInitialEyeWashSeed(),
          fireDrillReports: hasFireDrillReports ? parsed.fireDrillReports : [],
          evacuationEquipment: hasEvacuationEquipment
            ? parsed.evacuationEquipment
            : createInitialEvacuationEquipmentSeed(),
          apdInventory: hasApdInventory ? parsed.apdInventory : createInitialApdInventorySeed(),
          apdUsages: hasApdUsages ? parsed.apdUsages : [],
          domesticWaste: hydratedWaste,
          tenants: hasTenants ? parsed.tenants : createInitialTenantProfilesSeed(),
          archiveFolders: Array.isArray(parsed.archiveFolders) ? parsed.archiveFolders : [],
          archiveDocuments: Array.isArray(parsed.archiveDocuments) ? parsed.archiveDocuments : [],
          archiveFolderAssignments:
            parsed.archiveFolderAssignments &&
            typeof parsed.archiveFolderAssignments === 'object' &&
            !Array.isArray(parsed.archiveFolderAssignments)
              ? parsed.archiveFolderAssignments
              : {},
          docSequenceCounters,
          kotakK3UniformStandardV2: true,
          kotakK3OfficialPdfV3: true,
          customLogoUrl: parsed.customLogoUrl ?? null,
        };
        if (
          hadLegacyRiskRegister ||
          incidentsMigrated ||
          kdmMigrated ||
          fireSubRecordsBackfilled ||
          workSafetySubRecordsBackfilled ||
          occupationalHealthSubRecordsBackfilled ||
          emergencyDisasterSubRecordsBackfilled ||
          constructionRenovationSubRecordsBackfilled ||
          inventorySubRecordsBackfilled ||
          pestSubRecordsBackfilled ||
          waterSubRecordsBackfilled ||
          workEnvSubRecordsBackfilled ||
          limbahB3Backfilled ||
          envReportsBackfilled ||
          !hasAparUnits ||
          !hasAparSpareUnits ||
          !hasHydrantUnits ||
          hydrantMigrated ||
          !hasSumatoUnits ||
          sumatoMigrated ||
          !hasKotakK3Units ||
          kotakK3InspectionsBackfilled ||
          kotakK3PdfMigrated ||
          !hasKotakP3kUnits ||
          !hasEyeWashUnits ||
          !hasFireDrillReports ||
          !hasEvacuationEquipment ||
          !hasApdInventory ||
          !hasApdUsages ||
          !hasDomesticWaste ||
          !hasTenants ||
          !Array.isArray(parsed.archiveFolders) ||
          !Array.isArray(parsed.archiveDocuments) ||
          wasteBackfilled
        ) {
          atomicWriteJson(STORE_FILE, hydrated);
        }
        return hydrated;
      }
    }
  } catch (err) {
    console.warn('Could not load existing HSE store, initializing seed data:', err);
  }
  const initial: BootstrapPayload & {
    docSequenceCounters?: Record<string, number>;
    kotakK3UniformStandardV2?: boolean;
    kotakK3OfficialPdfV3?: boolean;
  } = {
    ...createInitialSeedPayload(),
    aparUnits: createInitialAparSeed(),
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
    tenants: createInitialTenantProfilesSeed(),
    archiveFolders: [],
    archiveDocuments: [],
    archiveFolderAssignments: {},
    docSequenceCounters: {},
    kotakK3UniformStandardV2: true,
    kotakK3OfficialPdfV3: true,
  };
  atomicWriteJson(STORE_FILE, initial);
  return initial;
}

function loadAccounts(): StoredAccount[] {
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not load existing HSE accounts store:', err);
  }
  return [];
}

function saveStore(store: BootstrapPayload): void {
  atomicWriteJson(STORE_FILE, store);
}

function saveAccounts(list: StoredAccount[]): void {
  atomicWriteJson(ACCOUNTS_FILE, list);
}

type PersistedHseStore = BootstrapPayload & {
  docSequenceCounters?: Record<string, number>;
};

const hseStore: PersistedHseStore = loadStore();
const accounts: StoredAccount[] = loadAccounts();

function nextSequentialCode(
  counterKey: string,
  prefix: string,
  existingCodes: string[],
  padDigits = 3
): string {
  const counters = (hseStore.docSequenceCounters ??= {});
  return allocateNextDocumentCode(counters, counterKey, prefix, existingCodes, padDigits);
}

function sanitizeIsoDateOnly(raw: unknown): string | undefined {
  const s = cleanText(raw, 20);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return undefined;
}

// Ensure primary Admin account exists and syncs with ADMIN_INITIAL_PASSWORD when configured in process.env
function ensurePrimaryAdminAccount(): StoredAccount {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  let existingAdmin = accounts.find((a) => a.role === 'ADMIN' && a.active) ?? accounts.find((a) => a.role === 'ADMIN');
  if (!existingAdmin) {
    existingAdmin = {
      id: 'admin-01',
      name: 'Fabian',
      email: 'fabianalagnarmuhammad@gmail.com',
      role: 'ADMIN',
      department: 'Unit Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN)',
      employeeCode: 'MHKN-HSE-001',
      avatarUrl: DEFAULT_ADMIN_AVATAR,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: envPass ? hashPassword(envPass) : '',
    };
    accounts.unshift(existingAdmin);
    saveAccounts(accounts);
  } else {
    let changed = false;
    if (existingAdmin.name === 'Muhammad Fabian Alagnar') {
      existingAdmin.name = 'Fabian';
      changed = true;
    }
    if (!existingAdmin.active) {
      existingAdmin.active = true;
      changed = true;
    }
    if (envPass && !verifyPasswordHash(envPass, existingAdmin.passwordHash)) {
      existingAdmin.passwordHash = hashPassword(envPass);
      changed = true;
    }
    if (changed) {
      saveAccounts(accounts);
    }
  }
  return existingAdmin;
}

ensurePrimaryAdminAccount();

function hasInitializedAdmin(): boolean {
  return Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim()) || accounts.some((a) => a.role === 'ADMIN');
}

function signToken(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      unit: user.unit,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub: string;
      exp: number;
    };
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    const found = accounts.find((acc) => acc.id === decoded.sub && acc.active);
    return found ? toPublicUser(found) : null;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  user?: SessionUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'Token sesi kedaluwarsa, tidak sah, atau akun dinonaktifkan.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Akses ditolak. Hanya Admin HSE yang dapat mengelola akun pengguna.' });
    return;
  }
  next();
}

function cleanText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeAvatarOrLogo(value: unknown, maxBytes = 800_000): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // Allow trusted local asset paths
  if (/^\/src\/assets\/images\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)) {
    return trimmed;
  }
  // Allow strictly safe raster image data URLs (never svg+xml to prevent script injection)
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length <= Math.ceil(maxBytes * 1.4)) {
      return trimmed;
    }
  }
  return undefined;
}

function sanitizeAttachment(raw: unknown): ReportAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const fileName = cleanText(obj.fileName, 160);
  const mimeType = cleanText(obj.mimeType, 80);
  const sizeBytes = Number(obj.sizeBytes);
  if (!fileName || !mimeType || !Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > 5_242_880) {
    return undefined;
  }
  const allowedMimes = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'application/msword',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ]);
  if (!allowedMimes.has(mimeType)) {
    return undefined;
  }
  let dataUrl: string | undefined;
  if (typeof obj.dataUrl === 'string' && obj.dataUrl.length <= 7_200_000) {
    if (
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(obj.dataUrl) ||
      /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(obj.dataUrl)
    ) {
      dataUrl = obj.dataUrl;
    }
  }
  return {
    fileName,
    mimeType,
    sizeBytes,
    uploadedAt: new Date().toISOString(),
    dataUrl,
  };
}

function sanitizeDigitalSignaturePng(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (
    trimmed.length > 0 &&
    trimmed.length <= 450_000 &&
    /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeSignatureValue(raw: unknown): string {
  const png = sanitizeDigitalSignaturePng(raw);
  if (png) return png;
  return cleanText(raw, 140);
}

function sanitizeInvestigationEvidenceList(raw: unknown): InvestigationEvidenceAttachment[] {
  if (!Array.isArray(raw)) return [];
  const result: InvestigationEvidenceAttachment[] = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const base = sanitizeAttachment(obj);
    if (!base) continue;
    if (
      !['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(base.mimeType) ||
      !base.dataUrl
    ) {
      continue;
    }
    const id = cleanText(obj.id, 64) || `ev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const caption = cleanText(obj.caption, 240) || undefined;
    result.push({ ...base, id, caption });
  }
  return result;
}

const ALLOWED_ROLES: ReadonlySet<UserRole> = new Set(['ADMIN', 'USER', 'VERIFIKATOR']);
const ALLOWED_UNITS: ReadonlySet<VerifikatorUnit> = new Set(['Human Capital', 'PPI', 'QR', 'FMSGA']);

const ALLOWED_CATEGORIES: ReadonlySet<IncidentCategory> = new Set([
  'Kecelakaan Kerja (KAK)',
  'Penyakit Akibat Kerja (PAK)',
  'Near Miss',
  'Kondisi Tidak Aman',
]);

const ALLOWED_RISK_LEVELS: ReadonlySet<RiskLevel> = new Set(['Rendah', 'Sedang', 'Tinggi', 'Kritis']);

const ALLOWED_STATUSES: ReadonlySet<RecordStatus> = new Set([
  'Sesuai',
  'Perlu Tindak Lanjut',
  'Dalam Proses',
  'Menunggu Verifikasi',
  'Terlambat',
  'Selesai',
]);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.use(express.json({ limit: '25mb' }));

  const broadcastEvent = (eventType: string, payload: unknown) => {
    const message = JSON.stringify({ event: eventType, payload, timestamp: new Date().toISOString() });
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };

  const refreshAparExpiryNotifications = (broadcastIfChanged = false) => {
    const result = syncAparExpiryNotificationList(
      hseStore.aparUnits ?? [],
      hseStore.notifications,
      new Date()
    );
    if (result.changed) {
      hseStore.notifications = result.notifications;
      saveStore(hseStore);
      if (broadcastIfChanged) {
        broadcastEvent('notifications:synced', {
          notifications: hseStore.notifications,
          latestAparNotification: result.added[0] ?? null,
        });
      }
    }
    return result;
  };

  const refreshNeedlestickBloodNotifications = (broadcastIfChanged = false) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    let changed = false;
    const added: RealtimeNotification[] = [];

    for (const inc of hseStore.incidents) {
      if (resolveIncidentType(inc) !== 'tertusuk_jarum') continue;
      if (!inc.bloodCheck) continue;
      const evalStatus = evaluateBloodFollowUpStatus(inc.bloodCheck, todayIso);
      const existingIdx = hseStore.notifications.findIndex(
        (n) => n.type === 'incident:blood_followup' && n.incidentId === inc.id
      );

      if (evalStatus.status === 'completed') {
        if (existingIdx !== -1) {
          hseStore.notifications.splice(existingIdx, 1);
          changed = true;
        }
        continue;
      }

      if (evalStatus.shouldNotify && existingIdx === -1) {
        const nowIso = new Date().toISOString();
        const roundTag = evalStatus.activeRound ? `Cek Ke-${evalStatus.activeRound}` : '3 Bulan';
        const notif: RealtimeNotification = {
          id: `notif-blood-${inc.id}-${Date.now()}`,
          type: 'incident:blood_followup',
          title: `Pengingat Cek Darah ${roundTag} — ${inc.code}`,
          message: `Korban ${inc.affectedPerson || inc.reporterName} (${inc.location}): ${evalStatus.label}. Mohon tindak lanjut Unit HSE, PPI, dan QRM.`,
          severity: evalStatus.status === 'overdue' ? 'Tinggi' : 'Sedang',
          incidentId: inc.id,
          moduleId: 'k3_pelaporan_insiden',
          recipients: ['Admin', 'PPI', 'QR'],
          createdAt: nowIso,
          readBy: [],
        };
        inc.bloodCheck.followUpNotifiedAt = nowIso;
        hseStore.notifications.unshift(notif);
        added.push(notif);
        changed = true;
      }
    }

    if (changed) {
      saveStore(hseStore);
      if (broadcastIfChanged) {
        broadcastEvent('notifications:synced', {
          notifications: hseStore.notifications,
          latestAparNotification: added[0] ?? null,
        });
      }
    }
    return { changed, added };
  };

  // Sync APAR expiry alerts & 3-month needlestick blood-check reminders on boot and every hour
  refreshAparExpiryNotifications(false);
  refreshNeedlestickBloodNotifications(false);
  const aparExpiryTimer = setInterval(() => {
    refreshAparExpiryNotifications(true);
    refreshNeedlestickBloodNotifications(true);
  }, 60 * 60 * 1000);
  aparExpiryTimer.unref();

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        event: 'ws:connected',
        payload: { activeConnections: wss.clients.size },
        timestamp: new Date().toISOString(),
      })
    );
  });

  // Public auth status (tells login screen whether first-run Admin setup is required + custom hospital logo + live portal scope)
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      adminInitialized: hasInitializedAdmin(),
      customLogoUrl: hseStore.customLogoUrl ?? null,
      portalShowcase: buildDynamicPortalShowcase(MODULE_CATALOG, FLOWCHART_BRANCHES, hseStore),
    });
  });

  // Public live current weather for Mayapada Hospital Kuningan (Jakarta Selatan) via Open-Meteo
  type WeatherIconKey =
    | 'clear_day'
    | 'clear_night'
    | 'partly_cloudy'
    | 'cloudy'
    | 'fog'
    | 'drizzle'
    | 'rain'
    | 'thunderstorm';

  interface CachedWeatherPayload {
    available: true;
    location: string;
    source: string;
    temperatureC: number;
    feelsLikeC: number | null;
    humidity: number | null;
    windKmh: number | null;
    tempMaxC: number | null;
    tempMinC: number | null;
    rainChancePct: number | null;
    weatherCode: number;
    condition: string;
    icon: WeatherIconKey;
    isDay: boolean;
    updatedAt: string;
  }

  let weatherCache: { fetchedAt: number; payload: CachedWeatherPayload } | null = null;
  const WEATHER_CACHE_TTL_MS = 3 * 60 * 1000;

  const getJakartaHourNow = (nowMs: number): number => {
    const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
    return wib.getUTCHours();
  };

  const getJakartaDateStr = (nowMs: number): string => {
    const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
    return wib.toISOString().slice(0, 10);
  };

  const computeApparentTempC = (tempC: number, humidityPct: number | null, windKmh: number | null): number => {
    const rh = humidityPct ?? 75;
    const windMs = (windKmh ?? 4) / 3.6;
    const vaporPressure = (rh / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
    return Math.round(tempC + 0.33 * vaporPressure - 0.7 * windMs - 4.0);
  };

  const mapBmkgWeatherToIcon = (
    code: number,
    desc: string,
    isDay: boolean
  ): WeatherIconKey => {
    const lower = (desc || '').toLowerCase();
    if (lower.includes('petir') || [95, 96, 97, 99].includes(code)) return 'thunderstorm';
    if (lower.includes('gerimis') || [51, 53, 55, 56, 57].includes(code)) return 'drizzle';
    if (lower.includes('hujan') || [60, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
    if (lower.includes('kabut') || lower.includes('asap') || lower.includes('kabur') || [5, 10, 45, 48].includes(code)) {
      return 'fog';
    }
    if (code === 0 || lower === 'cerah') return isDay ? 'clear_day' : 'clear_night';
    if (code === 1 || code === 2 || lower.includes('cerah berawan')) {
      return isDay ? 'partly_cloudy' : 'clear_night';
    }
    return 'cloudy';
  };

  const describeWmoWeather = (
    code: number,
    isDay: boolean
  ): { condition: string; icon: WeatherIconKey } => {
    if (code === 0) return { condition: 'Cerah', icon: isDay ? 'clear_day' : 'clear_night' };
    if (code === 1) return { condition: 'Cerah Berawan', icon: isDay ? 'partly_cloudy' : 'clear_night' };
    if (code === 2) return { condition: 'Berawan Sebagian', icon: isDay ? 'partly_cloudy' : 'cloudy' };
    if (code === 3) return { condition: 'Berawan', icon: 'cloudy' };
    if (code === 45 || code === 48) return { condition: 'Berkabut', icon: 'fog' };
    if ([51, 53, 55, 56, 57].includes(code)) return { condition: 'Gerimis', icon: 'drizzle' };
    if ([61, 63, 66, 80].includes(code)) return { condition: 'Hujan Ringan', icon: 'rain' };
    if ([65, 67, 81, 82].includes(code)) return { condition: 'Hujan Lebat', icon: 'rain' };
    if ([95, 96, 99].includes(code)) return { condition: 'Hujan Petir', icon: 'thunderstorm' };
    return { condition: 'Berawan', icon: 'cloudy' };
  };

  interface BmkgSlot {
    datetime?: string;
    local_datetime?: string;
    t?: number;
    hu?: number;
    ws?: number;
    tp?: number;
    tcc?: number;
    weather?: number;
    weather_desc?: string;
  }

  const fetchBmkgKuninganWeather = async (nowMs: number): Promise<CachedWeatherPayload | null> => {
    // Official BMKG kelurahan code for Karet Kuningan, Kec. Setiabudi, Kota Adm. Jakarta Selatan (MHKN)
    const bmkgUrl = 'https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=31.74.02.1003';
    const res = await fetch(bmkgUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      lokasi?: { desa?: string; kecamatan?: string; kotkab?: string };
      data?: Array<{ cuaca?: BmkgSlot[][] }>;
    };
    const slots = (json?.data?.[0]?.cuaca ?? []).flat().filter((s) => typeof s?.t === 'number');
    if (slots.length === 0) return null;

    // Select the BMKG forecast slot closest to current real-time timestamp
    let bestSlot = slots[0];
    let bestDiff = Infinity;
    for (const slot of slots) {
      const slotMs = slot.datetime ? Date.parse(slot.datetime) : NaN;
      if (!Number.isFinite(slotMs)) continue;
      const diff = Math.abs(slotMs - nowMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSlot = slot;
      }
    }

    const todayStr = getJakartaDateStr(nowMs);
    const todaySlots = slots.filter((s) => (s.local_datetime || '').startsWith(todayStr));
    const rangeSlots = todaySlots.length > 0 ? todaySlots : slots.slice(0, 8);
    const temps = rangeSlots.map((s) => s.t as number);
    const tempMaxC = temps.length > 0 ? Math.round(Math.max(...temps)) : null;
    const tempMinC = temps.length > 0 ? Math.round(Math.min(...temps)) : null;

    const hourWib = getJakartaHourNow(nowMs);
    const isDay = hourWib >= 6 && hourWib < 18;
    const tempC = Math.round(bestSlot.t as number);
    const humidity = typeof bestSlot.hu === 'number' ? Math.round(bestSlot.hu) : null;
    const windKmh = typeof bestSlot.ws === 'number' ? Math.round(bestSlot.ws) : null;
    const weatherCode = typeof bestSlot.weather === 'number' ? bestSlot.weather : 3;
    const condition = (bestSlot.weather_desc || '').trim() || describeWmoWeather(weatherCode, isDay).condition;
    const icon = mapBmkgWeatherToIcon(weatherCode, condition, isDay);

    // Derive current-slot rain probability conservatively from BMKG precipitation (tp mm) and condition
    let rainChancePct: number | null = null;
    const tp = typeof bestSlot.tp === 'number' ? bestSlot.tp : 0;
    if (icon === 'thunderstorm') rainChancePct = 90;
    else if (icon === 'rain') rainChancePct = tp >= 5 ? 85 : 70;
    else if (icon === 'drizzle') rainChancePct = 55;
    else if (tp > 0.5) rainChancePct = 40;
    else if (tp > 0) rainChancePct = 20;
    else rainChancePct = typeof bestSlot.tcc === 'number' && bestSlot.tcc >= 85 ? 15 : 5;

    const desa = json?.lokasi?.desa || 'Karet Kuningan';
    const location = `${desa}, Jakarta Selatan`;

    return {
      available: true,
      location,
      source: 'BMKG',
      temperatureC: tempC,
      feelsLikeC: computeApparentTempC(tempC, humidity, windKmh),
      humidity,
      windKmh,
      tempMaxC,
      tempMinC,
      rainChancePct,
      weatherCode,
      condition,
      icon,
      isDay,
      updatedAt: new Date(nowMs).toISOString(),
    };
  };

  const fetchOpenMeteoKuninganWeather = async (nowMs: number): Promise<CachedWeatherPayload | null> => {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=-6.2206&longitude=106.8326&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code,is_day&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=Asia%2FJakarta';
    const upstream = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok) return null;
    const data = (await upstream.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        wind_speed_10m?: number;
        weather_code?: number;
        is_day?: number;
      };
      hourly?: {
        time?: string[];
        precipitation_probability?: number[];
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
      };
    };
    const cur = data?.current;
    if (typeof cur?.temperature_2m !== 'number' || typeof cur?.weather_code !== 'number') {
      return null;
    }
    const isDay = cur.is_day !== 0;
    const { condition, icon } = describeWmoWeather(cur.weather_code, isDay);
    const dailyMax = data?.daily?.temperature_2m_max?.[0];
    const dailyMin = data?.daily?.temperature_2m_min?.[0];

    // Match precipitation_probability to current Jakarta hour rather than 24-hour daily max
    const curHourWib = getJakartaHourNow(nowMs);
    const hourlyProb = data?.hourly?.precipitation_probability?.[curHourWib];

    return {
      available: true,
      location: 'Karet Kuningan, Jakarta Selatan',
      source: 'Open-Meteo',
      temperatureC: Math.round(cur.temperature_2m),
      feelsLikeC:
        typeof cur.apparent_temperature === 'number'
          ? Math.round(cur.apparent_temperature)
          : null,
      humidity:
        typeof cur.relative_humidity_2m === 'number'
          ? Math.round(cur.relative_humidity_2m)
          : null,
      windKmh:
        typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m) : null,
      tempMaxC: typeof dailyMax === 'number' ? Math.round(dailyMax) : null,
      tempMinC: typeof dailyMin === 'number' ? Math.round(dailyMin) : null,
      rainChancePct: typeof hourlyProb === 'number' ? Math.round(hourlyProb) : null,
      weatherCode: cur.weather_code,
      condition,
      icon,
      isDay,
      updatedAt: new Date(nowMs).toISOString(),
    };
  };

  app.get('/api/weather', async (req, res) => {
    const nowMs = Date.now();
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    if (!forceRefresh && weatherCache && nowMs - weatherCache.fetchedAt < WEATHER_CACHE_TTL_MS) {
      res.json(weatherCache.payload);
      return;
    }

    try {
      // Prioritize official BMKG real-time kelurahan data for Karet Kuningan, fallback to Open-Meteo
      let payload = await fetchBmkgKuninganWeather(nowMs).catch(() => null);
      if (!payload) {
        payload = await fetchOpenMeteoKuninganWeather(nowMs).catch(() => null);
      }
      if (!payload) {
        throw new Error('All weather providers unavailable');
      }
      weatherCache = { fetchedAt: nowMs, payload };
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch {
      if (weatherCache) {
        res.json(weatherCache.payload);
        return;
      }
      res.json({ available: false });
    }
  });

  // One-time first-run Admin account setup (locks immediately once an Admin exists or ADMIN_INITIAL_PASSWORD is set)
  app.post('/api/auth/setup-admin', (req, res) => {
    if (hasInitializedAdmin()) {
      res.status(403).json({ error: 'Akun Admin utama sudah dikonfigurasi. Silakan masuk dengan akun Anda.' });
      return;
    }

    const name = cleanText(req.body?.name, 120) || 'Admin HSE MHKN';
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const employeeCode = cleanText(req.body?.employeeCode, 40) || 'MHKN-HSE-001';
    const department = cleanText(req.body?.department, 140) || 'Unit Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN)';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid untuk akun Admin.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Kata sandi Admin minimal 8 karakter.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const adminAccount: StoredAccount = {
      id: `admin-${Date.now()}`,
      name,
      email,
      role: 'ADMIN',
      department,
      employeeCode,
      avatarUrl: DEFAULT_ADMIN_AVATAR,
      active: true,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      passwordHash: hashPassword(password),
    };

    accounts.push(adminAccount);
    saveAccounts(accounts);

    const pubUser = toPublicUser(adminAccount);
    const token = signToken(pubUser);
    res.status(201).json({ token, user: pubUser });
  });

  // Account-based credential login (name, email, or employeeCode + password verified via scrypt on server)
  app.post('/api/auth/login', (req, res) => {
    const identifier = cleanText(req.body?.email, 120).replace(/\s+/g, ' ').toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Nama/email akun dan kata sandi wajib diisi.' });
      return;
    }

    const account = accounts.find(
      (a) =>
        a.name.trim().replace(/\s+/g, ' ').toLowerCase() === identifier ||
        a.email.toLowerCase() === identifier ||
        a.employeeCode.toLowerCase() === identifier
    );

    if (!account) {
      res.status(401).json({ error: 'Nama/email akun atau kata sandi tidak sesuai.' });
      return;
    }

    if (!account.active) {
      res.status(403).json({ error: 'Akun ini sedang dinonaktifkan oleh Admin HSE. Hubungi Admin untuk aktivasi.' });
      return;
    }

    // Check server-side env override for primary Admin, otherwise verify per-user scrypt hash
    const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    let passwordMatches = false;
    if (account.role === 'ADMIN' && account.id === 'admin-01' && envAdminPass) {
      const aBuf = Buffer.from(password);
      const bBuf = Buffer.from(envAdminPass);
      passwordMatches = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
    } else {
      passwordMatches = verifyPasswordHash(password, account.passwordHash);
    }

    if (!passwordMatches) {
      res.status(401).json({ error: 'Nama/email akun atau kata sandi tidak sesuai.' });
      return;
    }

    account.lastLoginAt = new Date().toISOString();
    saveAccounts(accounts);

    const pubUser = toPublicUser(account);
    const token = signToken(pubUser);
    res.json({ token, user: pubUser });
  });

  // Temporary direct-entry endpoint (no username/password form required while in open review mode)
  app.post('/api/auth/enter', (_req, res) => {
    const account = ensurePrimaryAdminAccount();
    account.lastLoginAt = new Date().toISOString();
    saveAccounts(accounts);

    const pubUser = toPublicUser(account);
    const token = signToken(pubUser);
    res.json({ token, user: pubUser });
  });

  // Self-service profile update (name, department, profile photo, optional password change)
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = accounts.find((a) => a.id === req.user!.id);
    if (!account) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    const name = cleanText(req.body?.name, 120);
    const department = cleanText(req.body?.department, 140);
    if (name) account.name = name;
    if (department) account.department = department;

    if (req.body?.avatarUrl === null || req.body?.avatarUrl === '') {
      account.avatarUrl = undefined;
    } else if (req.body?.avatarUrl !== undefined) {
      const cleanAvatar = sanitizeAvatarOrLogo(req.body.avatarUrl, 600_000);
      if (!cleanAvatar) {
        res.status(400).json({ error: 'Format foto profil tidak didukung (gunakan JPG/PNG/WebP maks. 600 KB).' });
        return;
      }
      account.avatarUrl = cleanAvatar;
    }

    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword) {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      if (!verifyPasswordHash(currentPassword, account.passwordHash)) {
        res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      account.passwordHash = hashPassword(newPassword);
    }

    saveAccounts(accounts);
    res.json({ user: toPublicUser(account) });
  });

  // === ADMIN-ONLY USER CONTROL PANEL ENDPOINTS ===
  app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
    res.json({ users: accounts.map(toPublicUser) });
  });

  app.post('/api/admin/users', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const name = cleanText(req.body?.name, 120);
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = cleanText(req.body?.role, 24) as UserRole;
    const unitRaw = cleanText(req.body?.unit, 32) as VerifikatorUnit;
    const department = cleanText(req.body?.department, 140);
    const employeeCode = cleanText(req.body?.employeeCode, 40);

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Nama lengkap dan alamat email yang valid wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi akun baru minimal 6 karakter.' });
      return;
    }
    if (!ALLOWED_ROLES.has(role)) {
      res.status(400).json({ error: 'Peran pengguna harus ADMIN, USER, atau VERIFIKATOR.' });
      return;
    }
    if (role === 'VERIFIKATOR' && !ALLOWED_UNITS.has(unitRaw)) {
      res.status(400).json({ error: 'Unit Verifikator wajib dipilih (Human Capital, PPI, QR, atau FMSGA).' });
      return;
    }
    if (accounts.some((a) => a.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'Alamat email tersebut sudah terdaftar pada akun lain.' });
      return;
    }

    let avatarUrl = sanitizeAvatarOrLogo(req.body?.avatarUrl, 600_000);
    if (!avatarUrl) {
      avatarUrl = role === 'USER' ? DEFAULT_STAFF_AVATAR : role === 'ADMIN' ? DEFAULT_ADMIN_AVATAR : undefined;
    }

    const seq = String(accounts.length + 1).padStart(3, '0');
    const newAccount: StoredAccount = {
      id: `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      email,
      role,
      unit: role === 'VERIFIKATOR' ? unitRaw : undefined,
      department: department || (role === 'VERIFIKATOR' ? `Tim Verifikator ${unitRaw}` : 'Operasional Lapangan RS'),
      employeeCode: employeeCode || `MHKN-${role.slice(0, 3)}-${seq}`,
      avatarUrl,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    accounts.push(newAccount);
    saveAccounts(accounts);
    res.status(201).json({ user: toPublicUser(newAccount) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const target = accounts.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }

    const name = cleanText(req.body?.name, 120);
    const department = cleanText(req.body?.department, 140);
    const employeeCode = cleanText(req.body?.employeeCode, 40);
    const roleRaw = cleanText(req.body?.role, 24) as UserRole;
    const unitRaw = cleanText(req.body?.unit, 32) as VerifikatorUnit;

    if (name) target.name = name;
    if (department) target.department = department;
    if (employeeCode) target.employeeCode = employeeCode;

    if (roleRaw && ALLOWED_ROLES.has(roleRaw)) {
      if (target.id === req.user!.id && roleRaw !== 'ADMIN') {
        res.status(400).json({ error: 'Anda tidak dapat menurunkan peran Admin pada akun sendiri.' });
        return;
      }
      target.role = roleRaw;
      target.unit = roleRaw === 'VERIFIKATOR' && ALLOWED_UNITS.has(unitRaw) ? unitRaw : undefined;
    } else if (target.role === 'VERIFIKATOR' && unitRaw && ALLOWED_UNITS.has(unitRaw)) {
      target.unit = unitRaw;
    }

    if (typeof req.body?.active === 'boolean') {
      if (target.id === req.user!.id && !req.body.active) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Admin yang sedang aktif digunakan.' });
        return;
      }
      target.active = req.body.active;
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 6) {
        res.status(400).json({ error: 'Reset kata sandi minimal 6 karakter.' });
        return;
      }
      target.passwordHash = hashPassword(req.body.newPassword);
    }

    if (req.body?.avatarUrl !== undefined) {
      target.avatarUrl = req.body.avatarUrl ? sanitizeAvatarOrLogo(req.body.avatarUrl, 600_000) : undefined;
    }

    saveAccounts(accounts);
    res.json({ user: toPublicUser(target) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const idx = accounts.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }
    if (accounts[idx].id === req.user!.id) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun Admin yang sedang digunakan.' });
      return;
    }
    accounts.splice(idx, 1);
    saveAccounts(accounts);
    res.json({ ok: true });
  });

  // Admin-only custom Mayapada Hospital logo upload / reset
  app.post('/api/settings/logo', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    if (req.body?.logoUrl === null || req.body?.logoUrl === '') {
      hseStore.customLogoUrl = null;
      saveStore(hseStore);
      broadcastEvent('settings:logo', { customLogoUrl: null });
      res.json({ customLogoUrl: null });
      return;
    }

    const sanitized = sanitizeAvatarOrLogo(req.body?.logoUrl, 1_000_000);
    if (!sanitized) {
      res.status(400).json({ error: 'Format logo tidak didukung. Gunakan PNG, JPG, atau WebP (maks. 1 MB).' });
      return;
    }
    hseStore.customLogoUrl = sanitized;
    saveStore(hseStore);
    broadcastEvent('settings:logo', { customLogoUrl: sanitized });
    res.json({ customLogoUrl: sanitized });
  });

  // Authoritative initial HSE data bootstrap
  app.get('/api/bootstrap', requireAuth, (_req, res) => {
    refreshAparExpiryNotifications(false);
    refreshNeedlestickBloodNotifications(false);
    res.json(hseStore);
  });

  // Create new KAK/PAK Incident Report -> persists + broadcasts real-time WebSocket notification
  const sanitizeWorkAccidentFormData = (raw: unknown): WorkAccidentFormData | undefined => {
    if (!raw || typeof raw !== 'object') return undefined;
    const f = raw as Record<string, unknown>;
    const jenisKelaminRaw = cleanText(f.jenisKelamin, 20);
    const jenisKelamin: WorkAccidentFormData['jenisKelamin'] =
      jenisKelaminRaw === 'Laki-Laki' || jenisKelaminRaw === 'Perempuan' ? jenisKelaminRaw : '';
    const statusKorbanGroupRaw = cleanText(f.statusKorbanGroup, 30);
    const statusKorbanGroup: VictimStatusGroup | '' =
      statusKorbanGroupRaw === 'karyawan_tetap' || statusKorbanGroupRaw === 'karyawan_tidak_tetap'
        ? statusKorbanGroupRaw
        : '';
    const pembiayaanRaw = cleanText(f.pembiayaan, 20);
    const pembiayaan: WorkAccidentFormData['pembiayaan'] =
      pembiayaanRaw === 'Asuransi' || pembiayaanRaw === 'Umum' ? pembiayaanRaw : '';
    const lingkupRaw = cleanText(f.jenisInsidenLingkup, 60);
    const jenisInsidenLingkup: IncidentWorkScope | '' =
      lingkupRaw === 'Di dalam (Lingkungan kerja & Waktu kerja)' ||
      lingkupRaw === 'Di Luar (Tugas Luar / Lalu Lintas)'
        ? lingkupRaw
        : '';
    const pelaporPertamaRaw = cleanText(f.pelaporPertamaKategori, 80);
    const pelaporPertamaKategori: IncidentFirstReporterType | '' =
      pelaporPertamaRaw === 'Karyawan : Dokter/Perawat/Petugas lainnya' ||
      pelaporPertamaRaw === 'Pasien/Keluarga/pendamping pasien/Pengunjung' ||
      pelaporPertamaRaw === 'Lain-lain'
        ? pelaporPertamaRaw
        : '';
    const akibatRaw = cleanText(f.akibatPetugas, 40);
    const akibatPetugas: IncidentOfficerImpact | '' =
      akibatRaw === 'Tidak ada cedera' ||
      akibatRaw === 'Cedera ringan' ||
      akibatRaw === 'Cedera sedang' ||
      akibatRaw === 'Cedera berat' ||
      akibatRaw === 'Kematian'
        ? akibatRaw
        : '';
    const seringRaw = cleanText(f.seringTerjadiDiUnitLain, 12);
    const seringTerjadiDiUnitLain: WorkAccidentFormData['seringTerjadiDiUnitLain'] =
      seringRaw === 'Ya' || seringRaw === 'Tidak' ? seringRaw : '';

    return {
      docCode: cleanText(f.docCode, 40) || 'MHKN/K3/026/2024/01',
      nama: cleanText(f.nama, 160),
      tempatTanggalLahir: cleanText(f.tempatTanggalLahir, 160),
      jenisKelamin,
      umur: cleanText(f.umur, 40),
      lamaKerja: cleanText(f.lamaKerja, 80),
      unitKerjaBagian: cleanText(f.unitKerjaBagian, 140),
      statusKorbanGroup,
      statusKorbanDetail: cleanText(f.statusKorbanDetail, 80),
      statusKorbanLainnya: cleanText(f.statusKorbanLainnya, 120) || undefined,
      pembiayaan,
      tanggalLapor: cleanText(f.tanggalLapor, 32),
      jamLapor: cleanText(f.jamLapor, 20),
      tanggalKejadian: cleanText(f.tanggalKejadian, 32),
      jamKejadian: cleanText(f.jamKejadian, 20),
      lokasiKejadian: cleanText(f.lokasiKejadian, 160),
      jenisInsidenLingkup,
      jenisPekerjaanKecelakaan: cleanText(f.jenisPekerjaanKecelakaan, 600),
      bahanPaparan: cleanText(f.bahanPaparan, 400),
      sumberPaparanInfeksi: cleanText(f.sumberPaparanInfeksi, 400),
      kronologis: cleanText(f.kronologis, 2500),
      pelaporPertamaKategori,
      pelaporPertamaKeterangan: cleanText(f.pelaporPertamaKeterangan, 160) || undefined,
      akibatPetugas,
      kerusakanAsset: cleanText(f.kerusakanAsset, 500),
      kerusakanLingkungan: cleanText(f.kerusakanLingkungan, 500),
      pertolonganPertama: cleanText(f.pertolonganPertama, 800),
      tindakanOleh: cleanText(f.tindakanOleh, 200),
      hasilTindakan: cleanText(f.hasilTindakan, 800),
      seringTerjadiDiUnitLain,
      nextFollowUp: cleanText(f.nextFollowUp, 800),
      pembuatLaporanNama: cleanText(f.pembuatLaporanNama, 140),
      pembuatLaporanTtd: sanitizeSignatureValue(f.pembuatLaporanTtd),
      pembuatLaporanTanggal: cleanText(f.pembuatLaporanTanggal, 32),
      penerimaLaporanNama: cleanText(f.penerimaLaporanNama, 140),
      penerimaLaporanTtd: sanitizeSignatureValue(f.penerimaLaporanTtd),
      penerimaLaporanTanggal: cleanText(f.penerimaLaporanTanggal, 32),
      kotaPengesahan: cleanText(f.kotaPengesahan, 60) || 'Jakarta',
      tanggalPengesahan: cleanText(f.tanggalPengesahan, 32),
      diketahuiOlehJabatan: cleanText(f.diketahuiOlehJabatan, 80) || 'Unit Head HSE',
      diketahuiOlehNama: cleanText(f.diketahuiOlehNama, 140) || undefined,
      diketahuiOlehTtd: sanitizeSignatureValue(f.diketahuiOlehTtd) || undefined,
      ppiNama: cleanText(f.ppiNama, 140) || undefined,
      ppiTtd: sanitizeSignatureValue(f.ppiTtd) || undefined,
      qrmNama: cleanText(f.qrmNama, 140) || undefined,
      qrmTtd: sanitizeSignatureValue(f.qrmTtd) || undefined,
    };
  };

  const sanitizeB3SpillFormData = (raw: unknown): B3SpillFormData | undefined => {
    if (!raw || typeof raw !== 'object') return undefined;
    const f = raw as Record<string, unknown>;
    const allowedMat = new Set<string>(B3_MATERIAL_OPTIONS);
    const allowedKind = new Set<string>(B3_EVENT_KIND_OPTIONS);
    const jenisB3: B3MaterialForm[] = Array.isArray(f.jenisB3)
      ? f.jenisB3
          .map((v) => cleanText(v, 24))
          .filter((v): v is B3MaterialForm => allowedMat.has(v))
      : [];
    const jenisKejadian: B3EventKind[] = Array.isArray(f.jenisKejadian)
      ? f.jenisKejadian
          .map((v) => cleanText(v, 32))
          .filter((v): v is B3EventKind => allowedKind.has(v))
      : [];
    const mengenaiRaw = cleanText(f.mengenaiSeseorang, 10);
    const pernahRaw = cleanText(f.pernahTerjadiSebelumnya, 10);

    return {
      docCode: cleanText(f.docCode, 40) || B3_SPILL_DOC_CODE,
      nomorInsidenUmum: cleanText(f.nomorInsidenUmum, 80),
      namaPelapor: cleanText(f.namaPelapor, 140),
      departemenUnit: cleanText(f.departemenUnit, 140),
      tanggal: cleanText(f.tanggal, 32),
      jam: cleanText(f.jam, 20),
      lokasi: cleanText(f.lokasi, 160),
      namaB3Limbah: cleanText(f.namaB3Limbah, 180),
      jenisB3,
      jenisKejadian,
      jenisKejadianLainnya: cleanText(f.jenisKejadianLainnya, 120) || undefined,
      mengenaiSeseorang: mengenaiRaw === 'Ya' || mengenaiRaw === 'Tidak' ? mengenaiRaw : '',
      pernahTerjadiSebelumnya: pernahRaw === 'Ya' || pernahRaw === 'Tidak' ? pernahRaw : '',
      kronologis: cleanText(f.kronologis, 2500),
      penangananKejadian: cleanText(f.penangananKejadian, 1500),
      pembuatTanggal: cleanText(f.pembuatTanggal, 32),
      pembuatNama: cleanText(f.pembuatNama, 140),
      pembuatTtd: sanitizeSignatureValue(f.pembuatTtd),
      atasanTanggal: cleanText(f.atasanTanggal, 32),
      atasanNama: cleanText(f.atasanNama, 140),
      atasanTtd: sanitizeSignatureValue(f.atasanTtd),
      penerimaTanggal: cleanText(f.penerimaTanggal, 32),
      penerimaNama: cleanText(f.penerimaNama, 140),
      penerimaTtd: sanitizeSignatureValue(f.penerimaTtd),
      ppiNama: cleanText(f.ppiNama, 140) || undefined,
      ppiTtd: sanitizeSignatureValue(f.ppiTtd) || undefined,
      qrmNama: cleanText(f.qrmNama, 140) || undefined,
      qrmTtd: sanitizeSignatureValue(f.qrmTtd) || undefined,
    };
  };

  const ALLOWED_BLOOD_STATUSES: ReadonlySet<NeedlestickBloodCheckResultStatus> = new Set([
    'Belum',
    'Negatif',
    'Positif',
    'Reaktif',
    'Tidak Diperlukan',
  ]);

  const sanitizeLabAttachment = (raw: unknown): ReportAttachment | undefined => {
    const att = sanitizeAttachment(raw);
    if (!att || !att.dataUrl) return undefined;
    if (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(att.mimeType)) {
      return undefined;
    }
    return att;
  };

  const sanitizeBloodCheckData = (
    raw: unknown,
    fallbackDateIso: string,
    actorUser?: SessionUser,
    existing?: NeedlestickBloodCheckData
  ): NeedlestickBloodCheckData => {
    const f = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const initialCheckDate = cleanText(f.initialCheckDate, 32) || fallbackDateIso.slice(0, 10);
    const defaultRounds = createDefaultBloodCheckRounds(initialCheckDate);
    const incomingRounds = Array.isArray(f.rounds) ? f.rounds : [];

    const parsedRounds: NeedlestickBloodCheckRound[] = defaultRounds.map((def) => {
      const found = incomingRounds.find(
        (item) => item && typeof item === 'object' && Number((item as Record<string, unknown>).round) === def.round
      ) as Record<string, unknown> | undefined;
      if (!found) {
        if (def.round === 1 && (Boolean(f.followUpCheckDone) || cleanText(f.followUpCheckResult, 400))) {
          return {
            ...def,
            dueDate: cleanText(f.followUpDueDate, 32) || def.dueDate,
            done: Boolean(f.followUpCheckDone),
            checkDate: cleanText(f.followUpCheckDate, 32),
            resultNote: cleanText(f.followUpCheckResult, 400),
          };
        }
        return def;
      }
      const rawStatus = cleanText(found.resultStatus, 32) as NeedlestickBloodCheckResultStatus;
      const resultStatus: NeedlestickBloodCheckResultStatus = ALLOWED_BLOOD_STATUSES.has(rawStatus)
        ? rawStatus
        : 'Belum';
      return {
        ...def,
        dueDate: cleanText(found.dueDate, 32) || def.dueDate,
        done: Boolean(found.done),
        checkDate: cleanText(found.checkDate, 32),
        resultStatus,
        resultNote: cleanText(found.resultNote, 400),
        labAttachment: sanitizeLabAttachment(found.labAttachment),
      };
    });

    const initialDraft: NeedlestickBloodCheckData = {
      initialCheckDone: Boolean(f.initialCheckDone),
      initialCheckDate,
      initialCheckResult: cleanText(f.initialCheckResult, 400),
      initialLabAttachment: sanitizeLabAttachment(f.initialLabAttachment),
      followUpDueDate: parsedRounds[0].dueDate || computeThreeMonthFollowUpDate(initialCheckDate),
      followUpCheckDone: parsedRounds[0].done,
      followUpCheckDate: parsedRounds[0].checkDate,
      followUpCheckResult: parsedRounds[0].resultNote || parsedRounds[0].resultStatus,
      followUpNotifiedAt: cleanText(f.followUpNotifiedAt, 40) || existing?.followUpNotifiedAt,
      rounds: parsedRounds,
    };

    const normalizedRounds = normalizeBloodCheckRounds(initialDraft);
    const negativeRound = normalizedRounds.find((r) => r.done && r.resultStatus === 'Negatif');

    // Only Unit HSE (ADMIN) may verify negative result & record K3 evaluation
    let k3NegativeVerified = Boolean(existing?.k3NegativeVerified);
    let k3NegativeVerifiedBy = existing?.k3NegativeVerifiedBy;
    let k3NegativeVerifiedAt = existing?.k3NegativeVerifiedAt;
    let k3EvaluationNote = existing?.k3EvaluationNote || '';

    if (actorUser?.role === 'ADMIN') {
      const requestedVerified = Boolean(f.k3NegativeVerified);
      k3EvaluationNote = cleanText(f.k3EvaluationNote, 1200);
      if (requestedVerified && negativeRound) {
        k3NegativeVerified = true;
        k3NegativeVerifiedBy = existing?.k3NegativeVerified
          ? existing.k3NegativeVerifiedBy || actorUser.name
          : actorUser.name;
        k3NegativeVerifiedAt = existing?.k3NegativeVerified
          ? existing.k3NegativeVerifiedAt || new Date().toISOString()
          : new Date().toISOString();
      } else {
        k3NegativeVerified = false;
        k3NegativeVerifiedBy = undefined;
        k3NegativeVerifiedAt = undefined;
      }
    } else if (!negativeRound) {
      k3NegativeVerified = false;
      k3NegativeVerifiedBy = undefined;
      k3NegativeVerifiedAt = undefined;
    }

    return {
      ...initialDraft,
      followUpDueDate: normalizedRounds[0].dueDate,
      followUpCheckDone: normalizedRounds[0].done,
      followUpCheckDate: normalizedRounds[0].checkDate,
      followUpCheckResult:
        normalizedRounds[0].resultNote ||
        (normalizedRounds[0].resultStatus !== 'Belum' ? normalizedRounds[0].resultStatus : ''),
      rounds: normalizedRounds,
      stoppedEarly: Boolean(negativeRound && negativeRound.round < 3),
      stoppedEarlyAtRound: negativeRound?.round,
      k3NegativeVerified,
      k3NegativeVerifiedBy,
      k3NegativeVerifiedAt,
      k3EvaluationNote,
    };
  };

  app.post('/api/incidents', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rawType = cleanText(req.body?.incidentType, 32);
    const incidentType: IncidentReportType =
      rawType === 'tertusuk_jarum' || rawType === 'tumpahan_b3' || rawType === 'umum'
        ? rawType
        : req.body?.b3FormData
          ? 'tumpahan_b3'
          : 'umum';

    const formData = sanitizeWorkAccidentFormData(req.body?.formData);
    const b3FormData = sanitizeB3SpillFormData(req.body?.b3FormData);
    const derivedTitle =
      cleanText(req.body?.title, 220) ||
      (b3FormData
        ? [
            'Tumpahan/Paparan B3',
            b3FormData.namaB3Limbah ? `— ${b3FormData.namaB3Limbah}` : '',
            b3FormData.lokasi ? `(${b3FormData.lokasi})` : '',
          ]
            .filter(Boolean)
            .join(' ')
        : formData
          ? [
              incidentType === 'tertusuk_jarum'
                ? 'Insiden Tertusuk Jarum'
                : 'Pelaporan Kecelakaan Kerja',
              formData.nama ? `— ${formData.nama}` : '',
              formData.lokasiKejadian ? `(${formData.lokasiKejadian})` : '',
            ]
              .filter(Boolean)
              .join(' ')
          : '');
    const title = derivedTitle.slice(0, 220);
    const reportTitle = cleanText(req.body?.reportTitle, 240) || title;
    const category = (cleanText(req.body?.category, 60) || 'Kecelakaan Kerja (KAK)') as IncidentCategory;
    const severity = (cleanText(req.body?.severity, 20) || 'Sedang') as RiskLevel;
    const location =
      cleanText(req.body?.location, 140) ||
      b3FormData?.lokasi ||
      formData?.lokasiKejadian ||
      '';
    const unitPelapor =
      cleanText(req.body?.unitPelapor, 120) ||
      b3FormData?.departemenUnit ||
      formData?.unitKerjaBagian ||
      user.department;
    const description =
      cleanText(req.body?.description, 2500) ||
      b3FormData?.kronologis ||
      formData?.kronologis ||
      '';
    const immediateAction =
      cleanText(req.body?.immediateAction, 1000) ||
      b3FormData?.penangananKejadian ||
      formData?.pertolonganPertama ||
      '';
    const affectedPerson =
      cleanText(req.body?.affectedPerson, 140) ||
      formData?.nama ||
      b3FormData?.namaPelapor ||
      '';
    const sourceChannel = req.body?.sourceChannel === 'Mobile Lapangan' ? 'Mobile Lapangan' : 'Web Portal';
    const attachment = sanitizeAttachment(req.body?.attachment);

    if (!title || !location || !description) {
      res.status(400).json({ error: 'Nama/judul insiden, lokasi kejadian, dan kronologi wajib diisi.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Kategori insiden tidak valid.' });
      return;
    }
    if (!ALLOWED_RISK_LEVELS.has(severity)) {
      res.status(400).json({ error: 'Tingkat keparahan tidak valid.' });
      return;
    }

    const rawChecklist = Array.isArray(req.body?.checklist) ? req.body.checklist : [];
    const checklist = rawChecklist.slice(0, 12).map((item: unknown, idx: number) => {
      const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
      return {
        id: cleanText(obj.id, 24) || `chk-${idx + 1}`,
        label: cleanText(obj.label, 240) || `Item checklist ${idx + 1}`,
        checked: Boolean(obj.checked),
      };
    });

    const prefix =
      incidentType === 'tertusuk_jarum'
        ? 'NSI'
        : incidentType === 'tumpahan_b3'
          ? 'B3'
          : category === 'Penyakit Akibat Kerja (PAK)'
            ? 'PAK'
            : category === 'Near Miss' || category === 'Kondisi Tidak Aman'
              ? 'NM'
              : 'KAK';
    const nowIso = new Date().toISOString();
    const occurredAt = cleanText(req.body?.occurredAt, 40) || nowIso;
    const yearStr = /^\d{4}/.test(occurredAt) ? occurredAt.slice(0, 4) : String(new Date().getFullYear());
    const incPrefix = `${prefix}-MHKN-${yearStr}-`;
    const incidentCode = nextSequentialCode(
      `incident:${prefix}:${yearStr}`,
      incPrefix,
      hseStore.incidents.map((i) => i.code),
      3
    );

    const bloodCheck =
      incidentType === 'tertusuk_jarum'
        ? sanitizeBloodCheckData(req.body?.bloodCheck, formData?.tanggalKejadian || occurredAt)
        : undefined;

    const rawSevCode = cleanText(req.body?.accidentSeverityCode, 4).toUpperCase();
    const derivedSeverityCode: WorkAccidentSeverityCode =
      rawSevCode === 'LR' || rawSevCode === 'LB' || rawSevCode === 'M'
        ? (rawSevCode as WorkAccidentSeverityCode)
        : formData?.akibatPetugas === 'Kematian' || severity === 'Kritis'
          ? 'M'
          : formData?.akibatPetugas === 'Cedera berat' || severity === 'Tinggi'
            ? 'LB'
            : 'LR';

    const parsedAgeNum = Number(
      req.body?.workerAge !== undefined && req.body?.workerAge !== null && req.body?.workerAge !== ''
        ? req.body.workerAge
        : formData?.umur
    );
    const workerAge =
      Number.isFinite(parsedAgeNum) && parsedAgeNum > 0 && parsedAgeNum < 120
        ? Math.round(parsedAgeNum)
        : null;

    const injuredBodyPart = cleanText(req.body?.injuredBodyPart, 120) || undefined;
    const treatmentFacility =
      cleanText(req.body?.treatmentFacility, 140) || formData?.tindakanOleh || undefined;
    const rawLostHours = Number(req.body?.lostTimeHours);
    const lostTimeHours =
      Number.isFinite(rawLostHours) && rawLostHours >= 0 ? Math.round(rawLostHours) : 0;
    const lostTimeLabel =
      cleanText(req.body?.lostTimeLabel, 60) ||
      (lostTimeHours > 0 ? `${lostTimeHours} jam kerja` : '0');
    const eventCategoryLabel = cleanText(req.body?.eventCategoryLabel, 140) || undefined;

    const incident: IncidentReport = {
      id: `inc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code: incidentCode,
      incidentType,
      workflowStage: 'belum_investigasi',
      title,
      reportTitle,
      category,
      severity,
      accidentSeverityCode: derivedSeverityCode,
      workerAge,
      injuredBodyPart,
      treatmentFacility,
      lostTimeLabel,
      lostTimeHours,
      eventCategoryLabel,
      location,
      unitPelapor,
      reporterName:
        cleanText(req.body?.reporterName, 120) ||
        b3FormData?.namaPelapor ||
        formData?.pembuatLaporanNama ||
        user.name,
      reporterRole: user.department,
      occurredAt,
      description,
      immediateAction: immediateAction || 'Pengamanan awal lokasi dilakukan oleh pelapor.',
      affectedPerson: affectedPerson || undefined,
      formData,
      b3FormData,
      bloodCheck,
      attachment,
      checklist:
        checklist.length > 0
          ? checklist
          : [
              { id: 'c1', label: 'Pertolongan pertama / penanganan awal dilakukan', checked: true },
              { id: 'c2', label: 'Lokasi kejadian diamankan', checked: true },
              { id: 'c3', label: 'Menunggu verifikasi & investigasi Unit HSE', checked: true },
            ],
      verifications: [
        { unit: 'Human Capital', status: 'Menunggu' },
        { unit: 'PPI', status: 'Menunggu' },
        { unit: 'QR', status: 'Menunggu' },
        { unit: 'Admin', status: 'Menunggu' },
      ],
      overallStatus: 'Baru Masuk',
      sourceChannel,
      createdAt: nowIso,
    };

    const typeMeta = INCIDENT_TYPE_CATALOG[incidentType];
    const recipients =
      incidentType === 'tertusuk_jarum'
        ? ['Admin', 'PPI', 'QR', 'Human Capital']
        : ['Admin', 'Human Capital'];

    const notification: RealtimeNotification = {
      id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'incident:created',
      title: `${typeMeta.shortLabel} Baru — ${location}`,
      message: `${incident.code}: ${reportTitle} dilaporkan oleh ${incident.reporterName}. Menunggu verifikasi Unit HSE untuk investigasi.`,
      severity,
      incidentId: incident.id,
      moduleId: 'k3_pelaporan_insiden',
      recipients,
      createdAt: nowIso,
      readBy: [],
    };

    hseStore.incidents.unshift(incident);
    hseStore.notifications.unshift(notification);
    refreshNeedlestickBloodNotifications(false);
    saveStore(hseStore);

    broadcastEvent('incident:created', { incident, notification });
    res.status(201).json({ incident, notification });
  });

  // Verify KAK/PAK Incident by Verifikator unit (Human Capital, PPI, QR) or Admin
  app.patch('/api/incidents/:id/verify', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'VERIFIKATOR') {
      res.status(403).json({ error: 'Hanya Admin atau Verifikator yang dapat memverifikasi insiden.' });
      return;
    }

    const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
      return;
    }

    const requestedUnit = cleanText(req.body?.unit, 32) as IncidentRecipientUnit;
    const targetUnit: IncidentRecipientUnit =
      user.role === 'VERIFIKATOR' && (user.unit === 'Human Capital' || user.unit === 'PPI' || user.unit === 'QR')
        ? user.unit
        : requestedUnit || 'Admin';

    const decision = req.body?.status === 'Perlu Revisi' ? 'Perlu Revisi' : 'Terverifikasi';
    const note = cleanText(req.body?.note, 500);
    const nowIso = new Date().toISOString();

    const unitEntry = incident.verifications.find((v) => v.unit === targetUnit);
    if (!unitEntry) {
      res.status(400).json({ error: 'Unit verifikator tidak sesuai alur pelaporan insiden.' });
      return;
    }

    unitEntry.status = decision;
    unitEntry.verifiedBy = `${user.name} (${targetUnit})`;
    unitEntry.verifiedAt = nowIso;
    unitEntry.note = note || `Diverifikasi oleh ${targetUnit}.`;

    const allVerified = incident.verifications.every((v) => v.status === 'Terverifikasi');
    incident.overallStatus = allVerified ? 'Terverifikasi Lengkap' : 'Dalam Investigasi';

    const notification: RealtimeNotification = {
      id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'incident:verified',
      title: `Verifikasi ${targetUnit} — ${incident.code}`,
      message: `${user.name} menandai status ${decision} untuk ${incident.title}.`,
      severity: decision === 'Perlu Revisi' ? 'Tinggi' : 'Rendah',
      incidentId: incident.id,
      moduleId: 'k3_pelaporan_insiden',
      recipients: ['Human Capital', 'PPI', 'QR', 'Admin'],
      createdAt: nowIso,
      readBy: [user.id],
    };

    hseStore.notifications.unshift(notification);
    saveStore(hseStore);

    broadcastEvent('incident:updated', { incident, notification });
    res.json({ incident, notification });
  });

  // Step 2: Unit HSE verifies incident & starts investigation (Red -> Yellow)
  app.patch(
    '/api/incidents/:id/k3-start-investigation',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (user.role !== 'ADMIN') {
        res.status(403).json({
          error: 'Hanya Unit HSE / Admin HSE yang dapat memverifikasi dan memulai investigasi insiden.',
        });
        return;
      }

      const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
        return;
      }

      const incType = resolveIncidentType(incident);
      const typeMeta = INCIDENT_TYPE_CATALOG[incType];
      const nowIso = new Date().toISOString();
      const note = cleanText(req.body?.note, 500);
      const deadlineInput = sanitizeIsoDateOnly(req.body?.investigationDeadline);

      incident.incidentType = incType;
      incident.workflowStage = 'sedang_investigasi';
      incident.k3VerifiedAt = nowIso;
      incident.k3VerifiedBy = user.name;
      incident.overallStatus = 'Dalam Investigasi';
      if (deadlineInput) {
        incident.investigationDeadline = deadlineInput;
        incident.investigationDeadlineSetBy = user.name;
        incident.investigationDeadlineSetAt = nowIso;
      }

      const adminEntry = incident.verifications.find((v) => v.unit === 'Admin');
      if (adminEntry) {
        adminEntry.status = 'Terverifikasi';
        adminEntry.verifiedBy = `${user.name} (Unit HSE)`;
        adminEntry.verifiedAt = nowIso;
        adminEntry.note =
          note || `Diverifikasi Unit HSE — investigasi dimulai oleh ${typeMeta.investigatorsLabel}.`;
      }

      const deadlineLabel = incident.investigationDeadline
        ? ` Tenggat investigasi: ${incident.investigationDeadline}.`
        : '';

      const notification: RealtimeNotification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'incident:verified',
        title: `Investigasi Dimulai (${typeMeta.investigatorsLabel}) — ${incident.code}`,
        message: `Unit HSE (${user.name}) memverifikasi ${incident.title}. Proses investigasi aktif oleh ${typeMeta.investigatorsLabel}.${deadlineLabel}`,
        severity: incident.severity,
        incidentId: incident.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: incType === 'tertusuk_jarum' ? ['Admin', 'PPI', 'QR'] : ['Admin'],
        createdAt: nowIso,
        readBy: [user.id],
      };

      hseStore.notifications.unshift(notification);
      saveStore(hseStore);
      broadcastEvent('incident:updated', { incident, notification });
      res.json({ incident, notification });
    }
  );

  // Step 2a: Unit HSE / Admin HSE sets or updates investigation deadline
  app.patch(
    '/api/incidents/:id/investigation-deadline',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (user.role !== 'ADMIN') {
        res.status(403).json({
          error: 'Hanya Unit HSE / Admin HSE yang dapat menetapkan atau mengubah tenggat investigasi.',
        });
        return;
      }

      const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
        return;
      }

      const rawDeadline = req.body?.investigationDeadline;
      if (rawDeadline === '' || rawDeadline === null) {
        incident.investigationDeadline = undefined;
        incident.investigationDeadlineSetBy = undefined;
        incident.investigationDeadlineSetAt = undefined;
      } else {
        const cleanDate = sanitizeIsoDateOnly(rawDeadline);
        if (!cleanDate) {
          res.status(400).json({ error: 'Format tanggal tenggat investigasi tidak valid (YYYY-MM-DD).' });
          return;
        }
        incident.investigationDeadline = cleanDate;
        incident.investigationDeadlineSetBy = user.name;
        incident.investigationDeadlineSetAt = new Date().toISOString();
      }

      const incType = resolveIncidentType(incident);
      const nowIso = new Date().toISOString();
      const notification: RealtimeNotification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'incident:verified',
        title: `Tenggat Investigasi Diperbarui — ${incident.code}`,
        message: incident.investigationDeadline
          ? `Unit HSE (${user.name}) menetapkan tenggat investigasi ${incident.code} pada tanggal ${incident.investigationDeadline}.`
          : `Unit HSE (${user.name}) menghapus tenggat investigasi untuk ${incident.code}.`,
        severity: incident.severity,
        incidentId: incident.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: incType === 'tertusuk_jarum' ? ['Admin', 'PPI', 'QR'] : ['Admin'],
        createdAt: nowIso,
        readBy: [user.id],
      };

      hseStore.notifications.unshift(notification);
      saveStore(hseStore);
      broadcastEvent('incident:updated', { incident, notification });
      res.json({ incident, notification });
    }
  );

  // Step 2b: Investigating units (K3, PPI, QRM) save investigation findings & recommendations
  app.patch(
    '/api/incidents/:id/investigation-finding',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (user.role !== 'ADMIN' && user.role !== 'VERIFIKATOR') {
        res.status(403).json({
          error: 'Hanya Unit HSE, PPI, atau QRM yang dapat mengisi hasil investigasi.',
        });
        return;
      }

      const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
        return;
      }

      const incType = resolveIncidentType(incident);
      const requestedUnit = cleanText(req.body?.unit, 16) as InvestigationUnitName;
      const resolvedUnit: InvestigationUnitName =
        user.role === 'VERIFIKATOR' && user.unit === 'PPI'
          ? 'PPI'
          : user.role === 'VERIFIKATOR' && user.unit === 'QR'
            ? 'QRM'
            : requestedUnit === 'PPI' || requestedUnit === 'QRM' || requestedUnit === 'K3'
              ? requestedUnit
              : 'K3';

      const findings = cleanText(req.body?.findings, 1500);
      const recommendation = cleanText(req.body?.recommendation, 1000);
      if (!findings) {
        res.status(400).json({ error: 'Temuan hasil investigasi wajib diisi.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const existingReport: IncidentInvestigationReport = incident.investigationReport ?? {
        reportNumber: `INV-${incident.code}`,
        createdAt: '',
        createdBy: '',
        investigatingUnits: INCIDENT_TYPE_CATALOG[incType].investigators,
        unitFindings: [],
        rootCause: '',
        correctiveAction: '',
        conclusion: '',
        hcVerificationStatus: 'Menunggu',
      };

      const nextEntry: InvestigationUnitFinding = {
        unit: resolvedUnit,
        investigatorName: user.name,
        submittedAt: nowIso,
        findings,
        recommendation,
      };
      const otherFindings = existingReport.unitFindings.filter((f) => f.unit !== resolvedUnit);
      existingReport.unitFindings = [...otherFindings, nextEntry];
      incident.investigationReport = existingReport;

      // Sync verification badge for PPI / QR when they submit investigation findings
      if (resolvedUnit === 'PPI' || resolvedUnit === 'QRM') {
        const mappedUnit: IncidentRecipientUnit = resolvedUnit === 'QRM' ? 'QR' : 'PPI';
        const vEntry = incident.verifications.find((v) => v.unit === mappedUnit);
        if (vEntry) {
          vEntry.status = 'Terverifikasi';
          vEntry.verifiedBy = `${user.name} (${resolvedUnit})`;
          vEntry.verifiedAt = nowIso;
          vEntry.note = findings;
        }
      }

      if (!incident.workflowStage || incident.workflowStage === 'belum_investigasi') {
        incident.workflowStage = 'sedang_investigasi';
        incident.overallStatus = 'Dalam Investigasi';
      }

      const notification: RealtimeNotification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'incident:verified',
        title: `Temuan Investigasi ${resolvedUnit} — ${incident.code}`,
        message: `${user.name} (${resolvedUnit}) menambahkan hasil investigasi untuk ${incident.title}.`,
        severity: 'Rendah',
        incidentId: incident.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: ['Admin', 'PPI', 'QR'],
        createdAt: nowIso,
        readBy: [user.id],
      };

      hseStore.notifications.unshift(notification);
      saveStore(hseStore);
      broadcastEvent('incident:updated', { incident, notification });
      res.json({ incident, notification });
    }
  );

  // Step 2c: Needlestick initial & 3-month blood check update
  app.patch('/api/incidents/:id/blood-check', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'VERIFIKATOR') {
      res.status(403).json({ error: 'Hanya Unit HSE, PPI, atau QRM yang dapat memperbarui cek darah.' });
      return;
    }

    const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
      return;
    }

    const updatedBlood = sanitizeBloodCheckData(
      req.body,
      incident.occurredAt,
      user,
      incident.bloodCheck
    );
    incident.bloodCheck = updatedBlood;
    incident.incidentType = 'tertusuk_jarum';

    refreshNeedlestickBloodNotifications(false);
    saveStore(hseStore);
    broadcastEvent('incident:updated', { incident });
    res.json({ incident, notifications: hseStore.notifications });
  });

  // Step 3: Unit HSE creates/publishes final Investigation Report (PDCA + Evidence + K3 Signature)
  app.post(
    '/api/incidents/:id/investigation-report',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (user.role !== 'ADMIN') {
        res.status(403).json({
          error: 'Hanya Unit HSE / Admin HSE yang dapat menyusun dan menerbitkan Laporan Investigasi.',
        });
        return;
      }

      const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
        return;
      }

      const plan = cleanText(req.body?.plan, 2000) || cleanText(req.body?.rootCause, 2000);
      const doAction = cleanText(req.body?.doAction, 2000) || cleanText(req.body?.correctiveAction, 2000);
      const checkEvaluation = cleanText(req.body?.checkEvaluation, 2000);
      const actionFollowUp =
        cleanText(req.body?.actionFollowUp, 2000) || cleanText(req.body?.conclusion, 2000);
      const k3Findings = cleanText(req.body?.k3Findings, 1500);
      const k3Recommendation = cleanText(req.body?.k3Recommendation, 1000);
      const k3SignatureDataUrl =
        sanitizeDigitalSignaturePng(req.body?.k3SignatureDataUrl) ||
        incident.investigationReport?.k3SignatureDataUrl;
      const ppiSignatureDataUrl =
        sanitizeDigitalSignaturePng(req.body?.ppiSignatureDataUrl) ||
        incident.investigationReport?.ppiSignatureDataUrl;
      const ppiSignedBy =
        cleanText(req.body?.ppiSignedBy, 140) ||
        incident.investigationReport?.ppiSignedBy ||
        (ppiSignatureDataUrl ? 'Unit PPI' : undefined);
      const qrmSignatureDataUrl =
        sanitizeDigitalSignaturePng(req.body?.qrmSignatureDataUrl) ||
        incident.investigationReport?.qrmSignatureDataUrl;
      const qrmSignedBy =
        cleanText(req.body?.qrmSignedBy, 140) ||
        incident.investigationReport?.qrmSignedBy ||
        (qrmSignatureDataUrl ? 'Unit QRM' : undefined);
      const evidenceAttachments = Array.isArray(req.body?.evidenceAttachments)
        ? sanitizeInvestigationEvidenceList(req.body.evidenceAttachments)
        : incident.investigationReport?.evidenceAttachments ?? [];

      const hasPdca = Boolean(plan && doAction && checkEvaluation && actionFollowUp);
      const hasLegacy = Boolean(
        cleanText(req.body?.rootCause, 2000) &&
          cleanText(req.body?.correctiveAction, 2000) &&
          cleanText(req.body?.conclusion, 2000)
      );

      if (!hasPdca && !hasLegacy) {
        res.status(400).json({
          error: 'Seluruh tahapan Plan, Do, Check, dan Action (PDCA) wajib diisi.',
        });
        return;
      }

      const incType = resolveIncidentType(incident);
      const nowIso = new Date().toISOString();
      const prevFindings = incident.investigationReport?.unitFindings ?? [];
      const mergedFindings = k3Findings
        ? [
            ...prevFindings.filter((f) => f.unit !== 'K3'),
            {
              unit: 'K3' as const,
              investigatorName: user.name,
              submittedAt: nowIso,
              findings: k3Findings,
              recommendation: k3Recommendation,
            },
          ]
        : prevFindings;

      incident.incidentType = incType;
      incident.k3VerifiedAt = incident.k3VerifiedAt || nowIso;
      incident.k3VerifiedBy = incident.k3VerifiedBy || user.name;
      const invYear = nowIso.slice(0, 4);
      const invPrefix = `INV-MHKN-${invYear}-`;
      const existingInvNumbers = hseStore.incidents
        .map((i) => i.investigationReport?.reportNumber || '')
        .filter(Boolean);
      const nextReportNumber =
        incident.investigationReport?.reportNumber ||
        nextSequentialCode(`investigation:${invYear}`, invPrefix, existingInvNumbers, 3);

      incident.investigationReport = {
        reportNumber: nextReportNumber,
        createdAt: nowIso,
        createdBy: user.name,
        investigatingUnits: INCIDENT_TYPE_CATALOG[incType].investigators,
        unitFindings: mergedFindings,
        rootCause: plan,
        correctiveAction: doAction,
        conclusion: actionFollowUp,
        plan,
        doAction,
        checkEvaluation: checkEvaluation || actionFollowUp,
        actionFollowUp,
        evidenceAttachments,
        k3SignatureDataUrl,
        ppiSignatureDataUrl,
        ppiSignedBy,
        ppiSignedAt:
          ppiSignatureDataUrl && !incident.investigationReport?.ppiSignedAt
            ? nowIso
            : incident.investigationReport?.ppiSignedAt,
        qrmSignatureDataUrl,
        qrmSignedBy,
        qrmSignedAt:
          qrmSignatureDataUrl && !incident.investigationReport?.qrmSignedAt
            ? nowIso
            : incident.investigationReport?.qrmSignedAt,
        hcSignatureDataUrl: incident.investigationReport?.hcSignatureDataUrl,
        hcVerificationStatus: 'Menunggu',
      };
      incident.workflowStage = 'laporan_investigasi_dibuat';
      incident.overallStatus = 'Dalam Investigasi';

      const adminEntry = incident.verifications.find((v) => v.unit === 'Admin');
      if (adminEntry) {
        adminEntry.status = 'Terverifikasi';
        adminEntry.verifiedBy = `${user.name} (Unit HSE)`;
        adminEntry.verifiedAt = nowIso;
        adminEntry.note = `Laporan Investigasi ${incident.investigationReport.reportNumber} telah diterbitkan.`;
      }

      const notification: RealtimeNotification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'incident:verified',
        title: `Laporan Investigasi Siap Verifikasi HC — ${incident.code}`,
        message: `Unit HSE (${user.name}) telah menerbitkan Laporan Investigasi ${incident.investigationReport.reportNumber}. Mohon verifikasi Human Capital (HC).`,
        severity: 'Rendah',
        incidentId: incident.id,
        moduleId: 'k3_pelaporan_insiden',
        recipients: ['Human Capital', 'Admin'],
        createdAt: nowIso,
        readBy: [user.id],
      };

      hseStore.notifications.unshift(notification);
      saveStore(hseStore);
      broadcastEvent('incident:updated', { incident, notification });
      res.status(201).json({ incident, notification });
    }
  );

  // Step 4: Human Capital (HC) verifies the completed Investigation Report (Green -> Completed)
  app.patch('/api/incidents/:id/hc-verify', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const canVerifyHc =
      user.role === 'ADMIN' || (user.role === 'VERIFIKATOR' && user.unit === 'Human Capital');
    if (!canVerifyHc) {
      res.status(403).json({
        error: 'Hanya Human Capital (HC) atau Admin yang dapat memverifikasi laporan investigasi.',
      });
      return;
    }

    const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
      return;
    }
    if (!incident.investigationReport || !incident.investigationReport.createdAt) {
      res.status(400).json({
        error: 'Laporan investigasi K3 belum diterbitkan sehingga belum dapat diverifikasi HC.',
      });
      return;
    }

    const decision = req.body?.status === 'Perlu Revisi' ? 'Perlu Revisi' : 'Terverifikasi';
    const note = cleanText(req.body?.note, 500);
    const hcSignatureDataUrl = sanitizeDigitalSignaturePng(req.body?.hcSignatureDataUrl);
    const nowIso = new Date().toISOString();

    incident.investigationReport.hcVerificationStatus = decision;
    incident.investigationReport.hcVerifiedBy = user.name;
    incident.investigationReport.hcVerifiedAt = nowIso;
    if (hcSignatureDataUrl) {
      incident.investigationReport.hcSignatureDataUrl = hcSignatureDataUrl;
    }
    incident.investigationReport.hcNote =
      note ||
      (decision === 'Terverifikasi'
        ? 'Laporan investigasi diverifikasi dan disetujui oleh Human Capital (HC).'
        : 'Diminta revisi oleh Human Capital (HC).');

    const hcEntry = incident.verifications.find((v) => v.unit === 'Human Capital');
    if (hcEntry) {
      hcEntry.status = decision;
      hcEntry.verifiedBy = `${user.name} (Human Capital)`;
      hcEntry.verifiedAt = nowIso;
      hcEntry.note = incident.investigationReport.hcNote;
    }

    if (decision === 'Terverifikasi') {
      incident.workflowStage = 'selesai_verifikasi_hc';
      incident.overallStatus = 'Terverifikasi Lengkap';
    } else {
      incident.workflowStage = 'sedang_investigasi';
      incident.overallStatus = 'Dalam Investigasi';
    }

    const notification: RealtimeNotification = {
      id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'incident:verified',
      title:
        decision === 'Terverifikasi'
          ? `Investigasi Selesai & Terverifikasi HC — ${incident.code}`
          : `Revisi Laporan Investigasi (HC) — ${incident.code}`,
      message: `${user.name} (Human Capital) menandai Laporan Investigasi ${incident.investigationReport.reportNumber} sebagai ${decision}.`,
      severity: decision === 'Perlu Revisi' ? 'Tinggi' : 'Rendah',
      incidentId: incident.id,
      moduleId: 'k3_pelaporan_insiden',
      recipients: ['Admin', 'Human Capital', 'PPI', 'QR'],
      createdAt: nowIso,
      readBy: [user.id],
    };

    hseStore.notifications.unshift(notification);
    saveStore(hseStore);
    broadcastEvent('incident:updated', { incident, notification });
    res.json({ incident, notification });
  });

  // Update digital signatures directly on an incident form or investigation report
  app.patch('/api/incidents/:id/signatures', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const incident = hseStore.incidents.find((inc) => inc.id === req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
      return;
    }

    const target = cleanText(req.body?.target, 40);
    const sigPng = sanitizeDigitalSignaturePng(req.body?.signatureDataUrl);
    if (!sigPng && req.body?.signatureDataUrl !== '') {
      res.status(400).json({ error: 'Format tanda tangan digital tidak valid (harus PNG).' });
      return;
    }
    const nextVal = sigPng || '';

    const signerNameInput = cleanText(req.body?.signerName, 140);
    const nowIso = new Date().toISOString();

    if (target === 'investigation_k3') {
      if (user.role !== 'ADMIN') {
        res.status(403).json({ error: 'Hanya Unit HSE / Admin yang dapat menandatangani bagian HSE.' });
        return;
      }
      if (!incident.investigationReport) {
        res.status(400).json({ error: 'Laporan investigasi belum tersedia.' });
        return;
      }
      incident.investigationReport.k3SignatureDataUrl = nextVal || undefined;
    } else if (target === 'investigation_ppi') {
      const canSignPpi =
        user.role === 'ADMIN' || (user.role === 'VERIFIKATOR' && user.unit === 'PPI');
      if (!canSignPpi) {
        res.status(403).json({ error: 'Hanya Unit PPI atau Admin HSE yang dapat menandatangani bagian PPI.' });
        return;
      }
      if (!incident.investigationReport) {
        res.status(400).json({ error: 'Laporan investigasi belum tersedia.' });
        return;
      }
      incident.investigationReport.ppiSignatureDataUrl = nextVal || undefined;
      incident.investigationReport.ppiSignedBy = nextVal
        ? signerNameInput || user.name
        : undefined;
      incident.investigationReport.ppiSignedAt = nextVal ? nowIso : undefined;
    } else if (target === 'investigation_qrm') {
      const canSignQrm =
        user.role === 'ADMIN' || (user.role === 'VERIFIKATOR' && user.unit === 'QR');
      if (!canSignQrm) {
        res.status(403).json({ error: 'Hanya Unit QRM atau Admin HSE yang dapat menandatangani bagian QRM.' });
        return;
      }
      if (!incident.investigationReport) {
        res.status(400).json({ error: 'Laporan investigasi belum tersedia.' });
        return;
      }
      incident.investigationReport.qrmSignatureDataUrl = nextVal || undefined;
      incident.investigationReport.qrmSignedBy = nextVal
        ? signerNameInput || user.name
        : undefined;
      incident.investigationReport.qrmSignedAt = nextVal ? nowIso : undefined;
    } else if (target === 'investigation_hc') {
      const canSignHc =
        user.role === 'ADMIN' || (user.role === 'VERIFIKATOR' && user.unit === 'Human Capital');
      if (!canSignHc) {
        res.status(403).json({ error: 'Hanya Human Capital atau Admin yang dapat menandatangani bagian HC.' });
        return;
      }
      if (!incident.investigationReport) {
        res.status(400).json({ error: 'Laporan investigasi belum tersedia.' });
        return;
      }
      incident.investigationReport.hcSignatureDataUrl = nextVal || undefined;
    } else if (
      target === 'form_pembuat' ||
      target === 'form_penerima' ||
      target === 'form_diketahui' ||
      target === 'form_ppi' ||
      target === 'form_qrm'
    ) {
      if (
        (target === 'form_penerima' ||
          target === 'form_diketahui' ||
          target === 'form_ppi' ||
          target === 'form_qrm') &&
        user.role !== 'ADMIN' &&
        user.role !== 'VERIFIKATOR'
      ) {
        res.status(403).json({ error: 'Hanya Unit HSE / Verifikator yang dapat menandatangani pengesahan.' });
        return;
      }
      if (!incident.formData) {
        res.status(400).json({ error: 'Formulir kecelakaan kerja tidak tersedia pada insiden ini.' });
        return;
      }
      if (target === 'form_pembuat') incident.formData.pembuatLaporanTtd = nextVal;
      if (target === 'form_penerima') incident.formData.penerimaLaporanTtd = nextVal;
      if (target === 'form_diketahui') incident.formData.diketahuiOlehTtd = nextVal || undefined;
      if (target === 'form_ppi') {
        incident.formData.ppiTtd = nextVal || undefined;
        if (nextVal && !incident.formData.ppiNama) {
          incident.formData.ppiNama = signerNameInput || user.name;
        }
      }
      if (target === 'form_qrm') {
        incident.formData.qrmTtd = nextVal || undefined;
        if (nextVal && !incident.formData.qrmNama) {
          incident.formData.qrmNama = signerNameInput || user.name;
        }
      }
    } else if (
      target === 'b3_pembuat' ||
      target === 'b3_atasan' ||
      target === 'b3_penerima' ||
      target === 'b3_ppi' ||
      target === 'b3_qrm'
    ) {
      if (
        (target === 'b3_penerima' || target === 'b3_ppi' || target === 'b3_qrm') &&
        user.role !== 'ADMIN' &&
        user.role !== 'VERIFIKATOR'
      ) {
        res.status(403).json({ error: 'Hanya Unit HSE / Verifikator yang dapat menandatangani pengesahan.' });
        return;
      }
      if (!incident.b3FormData) {
        res.status(400).json({ error: 'Formulir B3 tidak tersedia pada insiden ini.' });
        return;
      }
      if (target === 'b3_pembuat') incident.b3FormData.pembuatTtd = nextVal;
      if (target === 'b3_atasan') incident.b3FormData.atasanTtd = nextVal;
      if (target === 'b3_penerima') incident.b3FormData.penerimaTtd = nextVal;
      if (target === 'b3_ppi') {
        incident.b3FormData.ppiTtd = nextVal || undefined;
        if (nextVal && !incident.b3FormData.ppiNama) {
          incident.b3FormData.ppiNama = signerNameInput || user.name;
        }
      }
      if (target === 'b3_qrm') {
        incident.b3FormData.qrmTtd = nextVal || undefined;
        if (nextVal && !incident.b3FormData.qrmNama) {
          incident.b3FormData.qrmNama = signerNameInput || user.name;
        }
      }
    } else {
      res.status(400).json({ error: 'Target tanda tangan tidak dikenali.' });
      return;
    }

    saveStore(hseStore);
    broadcastEvent('incident:updated', { incident });
    res.json({ incident });
  });

  // AI-assisted PDCA auto-fill based on incident details + uploaded evidence/incident photos
  app.post('/api/ai/generate-pdca', requireAuth, async (req: AuthedRequest, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server.',
      });
      return;
    }

    const incidentId = cleanText(req.body?.incidentId, 80);
    const incident = incidentId
      ? hseStore.incidents.find((inc) => inc.id === incidentId)
      : undefined;

    if (!incident) {
      res.status(404).json({ error: 'Data insiden tidak ditemukan untuk dianalisis oleh AI.' });
      return;
    }

    const incType = resolveIncidentType(incident);
    const typeLabel = INCIDENT_TYPE_CATALOG[incType]?.label || incType;
    const extraPromptNote = cleanText(req.body?.customInstruction, 500);

    // Collect up to 4 image attachments (newly uploaded evidence images first, then existing incident/evidence photos)
    type RawImgCandidate = { mimeType?: unknown; dataUrl?: unknown; caption?: unknown; fileName?: unknown };
    const rawCandidates: RawImgCandidate[] = [];
    if (Array.isArray(req.body?.evidenceImages)) {
      for (const item of req.body.evidenceImages) {
        if (item && typeof item === 'object') rawCandidates.push(item as RawImgCandidate);
      }
    }
    if (incident.attachment?.dataUrl && incident.attachment.mimeType?.startsWith('image/')) {
      rawCandidates.push({
        mimeType: incident.attachment.mimeType,
        dataUrl: incident.attachment.dataUrl,
        caption: `Lampiran insiden awal (${incident.attachment.fileName})`,
      });
    }
    for (const ev of incident.investigationReport?.evidenceAttachments ?? []) {
      if (ev.dataUrl && ev.mimeType?.startsWith('image/')) {
        rawCandidates.push({
          mimeType: ev.mimeType,
          dataUrl: ev.dataUrl,
          caption: ev.caption || ev.fileName,
        });
      }
    }

    const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
    const seenDataPrefix = new Set<string>();
    const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const imageCaptions: string[] = [];

    for (const cand of rawCandidates) {
      if (imageParts.length >= 4) break;
      if (typeof cand.dataUrl !== 'string') continue;
      const match = cand.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
      if (!match) continue;
      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      if (!allowedImageMimes.has(mimeType)) continue;
      const b64 = match[2].replace(/\s+/g, '');
      if (b64.length < 40 || b64.length > 7_500_000) continue;
      const dedupKey = b64.slice(0, 96);
      if (seenDataPrefix.has(dedupKey)) continue;
      seenDataPrefix.add(dedupKey);
      imageParts.push({ inlineData: { mimeType, data: b64 } });
      const cap = cleanText(cand.caption || cand.fileName, 160);
      if (cap) imageCaptions.push(cap);
    }

    const findingsSummary =
      (incident.investigationReport?.unitFindings ?? [])
        .map((f) => `- Unit ${f.unit} (${f.investigatorName}): Temuan="${f.findings}" | Rekomendasi="${f.recommendation}"`)
        .join('\n') || 'Belum ada catatan temuan unit tambahan.';

    const detailLines: string[] = [
      `Kode Insiden: ${incident.code}`,
      `Jenis Alur Insiden: ${typeLabel}`,
      `Judul Insiden: ${incident.title}`,
      `Kategori: ${incident.category} | Tingkat Keparahan: ${incident.severity}`,
      `Tanggal & Lokasi Kejadian: ${incident.occurredAt} | ${incident.location}`,
      `Unit Pelapor: ${incident.unitPelapor} | Pelapor: ${incident.reporterName}`,
      `Korban / Pihak Terdampak: ${incident.affectedPerson || incident.formData?.nama || '-'}`,
      `Kronologis / Deskripsi Kejadian: ${incident.formData?.kronologis || incident.b3FormData?.kronologis || incident.description || '-'}`,
      `Tindakan Pertolongan Pertama / Penanganan Awal: ${incident.formData?.pertolonganPertama || incident.b3FormData?.penangananKejadian || incident.immediateAction || '-'}`,
    ];

    if (incident.formData) {
      if (incident.formData.jenisPekerjaanKecelakaan) {
        detailLines.push(`Jenis Pekerjaan Saat Kejadian: ${incident.formData.jenisPekerjaanKecelakaan}`);
      }
      if (incident.formData.bahanPaparan) {
        detailLines.push(`Bahan / Alat Paparan: ${incident.formData.bahanPaparan}`);
      }
      if (incident.formData.akibatPetugas) {
        detailLines.push(`Akibat Terhadap Petugas: ${incident.formData.akibatPetugas}`);
      }
    }
    if (incident.b3FormData) {
      detailLines.push(`Nama B3 / Limbah: ${incident.b3FormData.namaB3Limbah || '-'}`);
      detailLines.push(`Bentuk B3: ${(incident.b3FormData.jenisB3 || []).join(', ') || '-'}`);
      detailLines.push(`Jenis Kejadian B3: ${(incident.b3FormData.jenisKejadian || []).join(', ') || '-'}`);
    }
    if (incType === 'tertusuk_jarum' && incident.bloodCheck) {
      detailLines.push(
        `Status Cek Darah Awal: ${incident.bloodCheck.initialCheckDone ? `Selesai (${incident.bloodCheck.initialCheckResult || '-'})` : 'Belum selesai'}`
      );
    }

    const promptText = [
      'Susun draf analisis investigasi PDCA (Plan, Do, Check, Action) dalam Bahasa Indonesia formal standar K3 Rumah Sakit (K3RS / Akreditasi STARKES) untuk insiden berikut di Mayapada Hospital Kuningan:',
      '',
      ...detailLines,
      '',
      'Temuan Tim Investigasi (HSE / PPI / QRM):',
      findingsSummary,
      imageCaptions.length > 0 ? `\nKeterangan Foto Bukti Terlampir (${imageParts.length} gambar): ${imageCaptions.join('; ')}` : '',
      extraPromptNote ? `\nCatatan Tambahan Petugas HSE: ${extraPromptNote}` : '',
      '',
      'Instruksi Khusus:',
      '- Jika terdapat foto terlampir, analisis kondisi visual pada foto tersebut (misalnya kondisi area, APD, rambu, alat kerja, kemasan B3, atau bukti perbaikan) dan integrasikan temuan visualnya secara spesifik ke dalam Plan, Do, Check, dan Action.',
      '- Setiap bagian (plan, doAction, checkEvaluation, actionFollowUp) harus konkret, operasional untuk lingkungan rumah sakit, terstruktur jelas (2–4 kalimat ringkas atau poin bernomor rapi), tidak mengarang nama pasien/pegawai di luar data di atas, dan siap ditinjau oleh Unit HSE, Unit PPI, Unit QRM, dan Human Capital.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction:
            'Anda adalah Spesialis Senior HSE & K3 Rumah Sakit (K3RS) Mayapada Hospital Kuningan yang berpengalaman menyusun laporan investigasi insiden berbasis metode PDCA sesuai regulasi K3RS (Permenkes No. 66 Tahun 2016), PPI, dan QRM. Jawab selalu dalam format JSON valid sesuai skema dalam Bahasa Indonesia yang formal, objektif, dan aplikatif.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plan: {
                type: Type.STRING,
                description:
                  '1. PLAN (Perencanaan & Identifikasi Masalah): akar masalah, faktor risiko langsung/tidak langsung, temuan visual dari foto bila ada, dan rencana perbaikan.',
              },
              doAction: {
                type: Type.STRING,
                description:
                  '2. DO (Pelaksanaan Tindakan Perbaikan): langkah korektif konkret di unit/lapangan, koordinasi lintas unit (HSE/PPI/QRM/FMSGA), dan pengendalian risiko.',
              },
              checkEvaluation: {
                type: Type.STRING,
                description:
                  '3. CHECK (Pemeriksaan & Evaluasi Efektivitas): indikator verifikasi efektivitas tindakan, audit kepatuhan APD/SOP, serta jadwal evaluasi tindak lanjut.',
              },
              actionFollowUp: {
                type: Type.STRING,
                description:
                  '4. ACTION (Tindak Lanjut & Standardisasi): pembaruan/sosialisasi SOP, pelatihan ulang unit terkait, pelaporan P2K3/HC, dan pencegahan kejadian berulang.',
              },
            },
            required: ['plan', 'doAction', 'checkEvaluation', 'actionFollowUp'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        res.status(502).json({
          error: 'Model AI tidak mengembalikan teks PDCA. Silakan coba beberapa saat lagi.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<{
        plan: string;
        doAction: string;
        checkEvaluation: string;
        actionFollowUp: string;
      }>;

      const plan = cleanText(parsed.plan, 2000);
      const doAction = cleanText(parsed.doAction, 2000);
      const checkEvaluation = cleanText(parsed.checkEvaluation, 2000);
      const actionFollowUp = cleanText(parsed.actionFollowUp, 2000);

      if (!plan || !doAction || !checkEvaluation || !actionFollowUp) {
        res.status(502).json({
          error: 'Respons AI belum lengkap untuk seluruh kolom PDCA. Silakan klik ulang untuk mencoba lagi.',
        });
        return;
      }

      res.json({
        pdca: { plan, doAction, checkEvaluation, actionFollowUp },
        analyzedImagesCount: imageParts.length,
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      console.error('[AI PDCA] Gemini generation failed:', err);
      res.status(502).json({
        error:
          err instanceof Error && err.message
            ? `Gagal menghasilkan analisis PDCA dengan AI: ${err.message}`
            : 'Gagal menghubungi layanan AI untuk menyusun PDCA. Silakan coba lagi.',
      });
    }
  });

  // Photo-driven Ronde Fasilitas (Facility Tour) analyzer — automatically maps field finding photos
  // into official 55-item Ceklis Inspeksi (MHKN/K3/032/2025-00) & Formulir Notulen MFK (FRM/MHG/QRM/003-00)
  app.post('/api/ai/analyze-facility-round-photo', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan analisis foto belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server.',
      });
      return;
    }

    const rawImageUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
    const match = rawImageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Format foto tidak valid. Gunakan gambar JPG, PNG, atau WEBP.' });
      return;
    }

    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMimes.has(mimeType)) {
      res.status(400).json({ error: 'Tipe gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.' });
      return;
    }

    const base64Data = match[2].replace(/\s+/g, '');
    if (base64Data.length < 40 || base64Data.length > 14_000_000) {
      res.status(400).json({ error: 'Ukuran foto tidak sesuai batas (maks. 10 MB).' });
      return;
    }

    const areaName = cleanText(req.body?.areaName, 160) || 'Area Rumah Sakit';
    const specificLocation = cleanText(req.body?.specificLocation, 160);
    const officerCaption =
      cleanText(req.body?.photoCaption, 400) || cleanText(req.body?.officerNote, 400);

    if (!officerCaption) {
      res.status(400).json({
        error:
          'Caption foto dokumentasi wajib diisi agar AI tetap dapat membaca temuan apabila kondisi pada foto kurang jelas.',
      });
      return;
    }

    const checklistCatalogText = FACILITY_TOUR_TEMPLATE_ITEMS.map(
      (tpl) =>
        `- ${tpl.id} | ${formatFacilityTourItemFullLabel(tpl)} | Standar aman="${tpl.safeAnswer}"`
    ).join('\n');

    const notulenTopicsText = MFK_MINUTES_DEFAULT_TOPICS.map(
      (t) => `- Baris ${t.no}: ${t.topikIssue}`
    ).join('\n');

    const promptText = [
      'Analisis dokumentasi lapangan (FOTO + CAPTION PETUGAS) dari kegiatan Ronde Fasilitas (Facility Tour) di Mayapada Hospital Kuningan (MHKN).',
      `Area / Satker Ronde: ${areaName}`,
      specificLocation ? `Titik / Ruangan Spesifik dari Petugas: ${specificLocation}` : '',
      `Caption Dokumentasi dari Petugas (WAJIB DIPERHATIKAN): ${officerCaption}`,
      '',
      'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI (MHKN/K3/032/2025-00):',
      checklistCatalogText,
      '',
      'DAFTAR 5 BUTIR RESMI FORMULIR NOTULEN MFK (FRM/MHG/QRM/003-00):',
      notulenTopicsText,
      '',
      'ATURAN ANALISIS:',
      '1. Gunakan FOTO dan CAPTION PETUGAS secara bersamaan untuk memahami temuan lapangan (misalnya kondisi lantai, dinding retak/berjamur/bocor, plafon bolong/bocor, kabel/saklar/stop kontak, AC, kebersihan/5R, APAR, hydrant, sprinkler, rambu evakuasi, pintu darurat, tabung oksigen, toilet, APD, tempat sampah, lemari B3/label/MSDS/spill kit/eye wash, dll).',
      '2. PENTING (FALLBACK CAPTION): Apabila gambar buram, gelap, terlalu jauh, sudut kurang jelas, atau temuannya bersifat non-visual/tidak terbaca dari foto saja, WAJIB jadikan CAPTION PETUGAS sebagai acuan utama temuan tanpa mengabaikan caption tersebut.',
      '3. Pilih 1 sampai 5 itemId yang PALING RELEVAN dari daftar 55 indikator di atas berdasarkan bukti pada foto dan/atau caption petugas.',
      '4. Untuk setiap itemId di checklistUpdates, tetapkan isCompliant=false apabila foto atau caption menunjukkan ketidaksesuaian/kerusakan/bahaya/kekurangan, atau isCompliant=true apabila jelas menunjukkan kondisi baik/sesuai standar.',
      '5. Susun notulenUpdates untuk baris Notulen MFK (1 sampai 5) yang relevan (minimal baris 1 untuk rekomendasi perbaikan ruangan/sarana/fasilitas atau baris 2 untuk pengawasan konsistensi program; tambahkan baris 3 jika terkait edukasi staf/APD/kode darurat, baris 4 jika terkait pengujian/kalibrasi/pemantauan alat proteksi, atau baris 5 jika terkait evaluasi risiko berkala).',
      '6. Gunakan Bahasa Indonesia formal, ringkas, dan operasional khas K3RS / MFK rumah sakit.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const aiResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              { text: promptText },
              { inlineData: { mimeType, data: base64Data } },
            ],
          },
        ],
        config: {
          systemInstruction:
            'Anda adalah Auditor Senior K3RS & MFK (Manajemen Fasilitas dan Keselamatan) di Mayapada Hospital Kuningan. Analisis foto dokumentasi bersama caption petugas secara akurat — dan jadikan caption petugas sebagai rujukan utama apabila foto kurang jelas atau tidak terbaca secara visual — lalu petakan ke item Ceklis Inspeksi (MHKN/K3/032/2025-00) dan butir Formulir Notulen MFK (FRM/MHG/QRM/003-00) dalam format JSON valid.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              photoCaption: {
                type: Type.STRING,
                description: 'Judul singkat deskriptif kondisi pada foto (maks. 120 karakter).',
              },
              detectedArea: {
                type: Type.STRING,
                description: 'Lokasi/area spesifik yang teramati atau sesuai informasi petugas.',
              },
              hasFinding: {
                type: Type.BOOLEAN,
                description: 'True jika ditemukan ketidaksesuaian/bahaya/kerusakan, False jika kondisi aman dan sesuai standar.',
              },
              severity: {
                type: Type.STRING,
                description: 'Tingkat prioritas temuan: Rendah, Sedang, atau Tinggi.',
              },
              findingSummary: {
                type: Type.STRING,
                description: 'Ringkasan 1 kalimat jelas temuan lapangan untuk dicatat di daftar Hasil Temuan.',
              },
              recommendedAction: {
                type: Type.STRING,
                description: 'Rekomendasi tindakan perbaikan konkret untuk unit terkait.',
              },
              suggestedPic: {
                type: Type.STRING,
                description: 'Unit/PIC penanggung jawab perbaikan (mis. FMSGA / Engineering, Housekeeping, HSE / K3, Unit Ruangan, Sanitarian).',
              },
              checklistUpdates: {
                type: Type.ARRAY,
                description: 'Daftar indikator ceklis (1-5 item paling relevan) yang langsung disesuaikan berdasarkan foto.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: {
                      type: Type.STRING,
                      description: 'ID tepat dari daftar 55 indikator (contoh: ft-a-3a, ft-a-5a, ft-b-1b3).',
                    },
                    isCompliant: {
                      type: Type.BOOLEAN,
                      description: 'False bila terjadi ketidaksesuaian/temuan pada foto, True bila sesuai standar.',
                    },
                    lokasiArea: {
                      type: Type.STRING,
                      description: 'Lokasi/ruangan observasi.',
                    },
                    keterangan: {
                      type: Type.STRING,
                      description: 'Penjelasan singkat kondisi aktual yang terlihat pada foto.',
                    },
                  },
                  required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
                },
              },
              notulenUpdates: {
                type: Type.ARRAY,
                description: 'Pembaruan otomatis untuk baris Formulir Notulen MFK (rowNo 1 sampai 5).',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rowNo: {
                      type: Type.INTEGER,
                      description: 'Nomor baris Notulen MFK (1, 2, 3, 4, atau 5).',
                    },
                    actionPlanText: {
                      type: Type.STRING,
                      description: 'Uraian temuan dan rencana tindak lanjut (action plan) yang siap masuk ke kolom Keterangan/Action Plan Notulen MFK.',
                    },
                    pic: {
                      type: Type.STRING,
                      description: 'Unit atau PIC pelaksana tindak lanjut.',
                    },
                    statusKet: {
                      type: Type.STRING,
                      description: 'Status singkat (mis. Perlu Perbaikan Segera, On Progress Perbaikan, Pemantauan Rutin, Sesuai Standar).',
                    },
                  },
                  required: ['rowNo', 'actionPlanText', 'pic', 'statusKet'],
                },
              },
            },
            required: [
              'photoCaption',
              'detectedArea',
              'hasFinding',
              'severity',
              'findingSummary',
              'recommendedAction',
              'suggestedPic',
              'checklistUpdates',
              'notulenUpdates',
            ],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        res.status(502).json({
          error: 'Analisis foto tidak mengembalikan hasil. Silakan coba unggah ulang foto.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<{
        photoCaption: string;
        detectedArea: string;
        hasFinding: boolean;
        severity: string;
        findingSummary: string;
        recommendedAction: string;
        suggestedPic: string;
        checklistUpdates: Array<{
          itemId?: string;
          isCompliant?: boolean;
          lokasiArea?: string;
          keterangan?: string;
        }>;
        notulenUpdates: Array<{
          rowNo?: number;
          actionPlanText?: string;
          pic?: string;
          statusKet?: string;
        }>;
      }>;

      const resolvedArea =
        cleanText(parsed.detectedArea, 160) || specificLocation || areaName;
      const photoCaption =
        officerCaption ||
        cleanText(parsed.photoCaption, 160) ||
        `Dokumentasi Ronde Fasilitas — ${resolvedArea}`;
      const hasFinding = Boolean(parsed.hasFinding);
      const rawSeverity = cleanText(parsed.severity, 20);
      const severity: 'Rendah' | 'Sedang' | 'Tinggi' =
        rawSeverity === 'Tinggi' || rawSeverity === 'Sedang' || rawSeverity === 'Rendah'
          ? rawSeverity
          : hasFinding
            ? 'Sedang'
            : 'Rendah';
      const findingSummary = cleanText(parsed.findingSummary, 320) || photoCaption;
      const recommendedAction =
        cleanText(parsed.recommendedAction, 360) ||
        (hasFinding
          ? 'Lakukan koordinasi perbaikan segera bersama unit FMSGA / terkait dan verifikasi ulang oleh HSE.'
          : 'Pertahankan kondisi standar keselamatan pada area ini.');
      const suggestedPic = cleanText(parsed.suggestedPic, 120) || 'FMSGA / HSE';

      // Deterministically map checklist updates against official 55-item catalog
      const seenChecklistIds = new Set<string>();
      const checklistUpdates: Array<{
        itemId: string;
        section: 'A' | 'B' | 'C' | 'D';
        itemLabel: string;
        isCompliant: boolean;
        answer: 'Ya' | 'Tidak';
        lokasiArea: string;
        keterangan: string;
      }> = [];

      for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
        if (!rawUpd || typeof rawUpd !== 'object') continue;
        const itemId = cleanText(rawUpd.itemId, 32);
        const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
        if (!tpl || seenChecklistIds.has(itemId)) continue;
        seenChecklistIds.add(itemId);
        const isCompliant = Boolean(rawUpd.isCompliant);
        const answer: 'Ya' | 'Tidak' = isCompliant
          ? tpl.safeAnswer
          : tpl.safeAnswer === 'Ya'
            ? 'Tidak'
            : 'Ya';
        checklistUpdates.push({
          itemId,
          section: tpl.section,
          itemLabel: formatFacilityTourItemFullLabel(tpl),
          isCompliant,
          answer,
          lokasiArea: cleanText(rawUpd.lokasiArea, 140) || resolvedArea,
          keterangan: cleanText(rawUpd.keterangan, 280) || findingSummary,
        });
      }

      // Sanitize & deduplicate MFK Notulen updates (rows 1..5)
      const seenRows = new Set<number>();
      const notulenUpdates: Array<{
        rowNo: number;
        actionPlanText: string;
        pic: string;
        statusKet: string;
      }> = [];

      for (const rawNot of Array.isArray(parsed.notulenUpdates) ? parsed.notulenUpdates : []) {
        if (!rawNot || typeof rawNot !== 'object') continue;
        const rowNo = Math.round(Number(rawNot.rowNo));
        if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
        const actionPlanText = cleanText(rawNot.actionPlanText, 600);
        if (!actionPlanText) continue;
        seenRows.add(rowNo);
        notulenUpdates.push({
          rowNo,
          actionPlanText,
          pic: cleanText(rawNot.pic, 140) || suggestedPic,
          statusKet:
            cleanText(rawNot.statusKet, 80) ||
            (hasFinding ? 'On Progress Perbaikan' : 'Sesuai Standar'),
        });
      }

      if (notulenUpdates.length === 0) {
        notulenUpdates.push({
          rowNo: 1,
          actionPlanText: `[${resolvedArea}] ${findingSummary} — Tindak lanjut: ${recommendedAction}`,
          pic: suggestedPic,
          statusKet: hasFinding ? 'On Progress Perbaikan' : 'Sesuai Standar',
        });
      }

      res.json({
        analysis: {
          photoCaption,
          detectedArea: resolvedArea,
          hasFinding,
          severity,
          findingSummary,
          recommendedAction,
          suggestedPic,
          checklistUpdates,
          notulenUpdates,
        },
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      console.error('[Facility Round Photo AI] Gemini analysis failed:', err);
      res.status(502).json({
        error:
          err instanceof Error && err.message
            ? `Gagal menganalisis foto temuan lapangan: ${err.message}`
            : 'Gagal menghubungi layanan analisis foto. Silakan coba lagi.',
      });
    }
  });

  // On-demand AI Assistant for Ronde Fasilitas:
  // Supports mode='checklist' | 'refine_checklist_notes' | 'findings' | 'notulen' | 'full_assist'
  app.post('/api/ai/assist-facility-round', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server.',
      });
      return;
    }

    const mode = cleanText(req.body?.mode, 32);
    const validModes = new Set([
      'checklist',
      'refine_checklist_notes',
      'findings',
      'notulen',
      'full_assist',
    ]);
    if (!validModes.has(mode)) {
      res.status(400).json({
        error:
          'Mode bantuan AI tidak valid (harus checklist, refine_checklist_notes, findings, notulen, atau full_assist).',
      });
      return;
    }

    const areaName = cleanText(req.body?.areaName, 160) || 'Area Rumah Sakit';
    const inspectionDate = cleanText(req.body?.inspectionDate, 30) || new Date().toISOString().slice(0, 10);
    const inspectorName = cleanText(req.body?.inspectorName, 120) || 'Tim K3 / HSE';
    const notesText = cleanText(req.body?.notesText, 3000);
    const customInstruction = cleanText(req.body?.customInstruction, 700);
    const complianceSummaryText = cleanText(req.body?.complianceSummary, 300);

    // Extract up to 6 validated raster images (dataUrl) AND collect all officer captions (even if image is unclear or > 6 photos)
    const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const imageCaptions: string[] = [];
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    for (let idx = 0; idx < rawImages.length && idx < 12; idx += 1) {
      const item = rawImages[idx];
      if (!item || typeof item !== 'object') continue;
      const obj = item as { dataUrl?: unknown; caption?: unknown; location?: unknown };
      const cap = cleanText(obj.caption, 320);
      const loc = cleanText(obj.location, 120);
      if (cap) {
        imageCaptions.push(`Foto #${idx + 1}${loc ? ` [${loc}]` : ''}: ${cap}`);
      }
      if (imageParts.length >= 6 || typeof obj.dataUrl !== 'string') continue;
      const m = obj.dataUrl.trim().match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
      if (!m) continue;
      const mimeType = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
      if (!allowedImageMimes.has(mimeType)) continue;
      const b64 = m[2].replace(/\s+/g, '');
      if (b64.length < 40 || b64.length > 10_000_000) continue;
      imageParts.push({ inlineData: { mimeType, data: b64 } });
    }

    const photoCaptionsContextBlock =
      imageCaptions.length > 0
        ? `\nDokumentasi Foto & Caption Petugas (${imageCaptions.length} caption, ${imageParts.length} gambar terlampir — PENTING: apabila gambar buram/gelap/tidak terbaca secara visual, WAJIB gunakan caption petugas di bawah sebagai acuan utama):\n${imageCaptions
            .map((c: string) => `- ${c}`)
            .join('\n')}`
        : '';

    const findingsList: string[] = (Array.isArray(req.body?.findings) ? req.body.findings : [])
      .map((f: unknown) => cleanText(f, 360))
      .filter(Boolean)
      .slice(0, 40);

    interface ExistingChecklistItemInput {
      itemId: string;
      label: string;
      answer: string;
      isCompliant: boolean;
      lokasiArea: string;
      keterangan: string;
    }

    const existingChecklistItems: ExistingChecklistItemInput[] = (
      Array.isArray(req.body?.checklistItems) ? req.body.checklistItems : []
    )
      .map((raw: unknown): ExistingChecklistItemInput | null => {
        if (!raw || typeof raw !== 'object') return null;
        const obj = raw as {
          itemId?: unknown;
          answer?: unknown;
          isCompliant?: unknown;
          lokasiArea?: unknown;
          keterangan?: unknown;
        };
        const itemId = cleanText(obj.itemId, 32);
        const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
        if (!tpl) return null;
        return {
          itemId,
          label: formatFacilityTourItemFullLabel(tpl),
          answer: cleanText(obj.answer, 12) || tpl.safeAnswer,
          isCompliant: Boolean(obj.isCompliant),
          lokasiArea: cleanText(obj.lokasiArea, 140) || areaName,
          keterangan: cleanText(obj.keterangan, 360),
        };
      })
      .filter((x: ExistingChecklistItemInput | null): x is ExistingChecklistItemInput => x !== null)
      .slice(0, 55);

    const nonCompliantList: string[] = (
      Array.isArray(req.body?.nonCompliantItems) ? req.body.nonCompliantItems : []
    )
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return '';
        const obj = item as { label?: unknown; lokasiArea?: unknown; keterangan?: unknown };
        const label = cleanText(obj.label, 180);
        if (!label) return '';
        const loc = cleanText(obj.lokasiArea, 100);
        const ket = cleanText(obj.keterangan, 260);
        return `${label}${loc ? ` [${loc}]` : ''}${ket ? `: ${ket}` : ''}`;
      })
      .filter(Boolean)
      .slice(0, 55);

    interface ExistingNotulenRowInput {
      rowNo: number;
      topikIssue: string;
      keteranganActionPlan: string;
      pic: string;
      ket: string;
    }

    const existingNotulenRows: ExistingNotulenRowInput[] = (
      Array.isArray(req.body?.existingRows) ? req.body.existingRows : []
    )
      .map((raw: unknown): ExistingNotulenRowInput | null => {
        if (!raw || typeof raw !== 'object') return null;
        const obj = raw as {
          rowNo?: unknown;
          topikIssue?: unknown;
          keteranganActionPlan?: unknown;
          pic?: unknown;
          ket?: unknown;
        };
        const rowNo = Math.round(Number(obj.rowNo));
        if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5) return null;
        const defaultTopic =
          MFK_MINUTES_DEFAULT_TOPICS.find((t) => t.no === rowNo)?.topikIssue || `Butir ${rowNo}`;
        return {
          rowNo,
          topikIssue: cleanText(obj.topikIssue, 200) || defaultTopic,
          keteranganActionPlan: cleanText(obj.keteranganActionPlan, 1500),
          pic: cleanText(obj.pic, 180),
          ket: cleanText(obj.ket, 80),
        };
      })
      .filter((x: ExistingNotulenRowInput | null): x is ExistingNotulenRowInput => x !== null)
      .slice(0, 5);

    const rawTargetRowNo = Number(req.body?.targetRowNo);
    const targetRowNo =
      Number.isFinite(rawTargetRowNo) && rawTargetRowNo >= 1 && rawTargetRowNo <= 5
        ? Math.round(rawTargetRowNo)
        : null;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const checklistCatalogText = FACILITY_TOUR_TEMPLATE_ITEMS.map(
      (tpl) =>
        `- ${tpl.id} | ${formatFacilityTourItemFullLabel(tpl)} | Standar aman="${tpl.safeAnswer}"`
    ).join('\n');

    const notulenTopicsText = MFK_MINUTES_DEFAULT_TOPICS.map(
      (t) => `- Baris ${t.no}: ${t.topikIssue}`
    ).join('\n');

    try {
      // 1) MODE: refine_checklist_notes — Sempurnakan catatan temuan ceklis inspeksi (1 baris atau seluruh temuan/catatan)
      if (mode === 'refine_checklist_notes') {
        if (existingChecklistItems.length === 0) {
          res.status(400).json({
            error:
              'Belum ada item ceklis bertanda temuan atau memiliki keterangan yang perlu disempurnakan.',
          });
          return;
        }

        const itemsBlock = existingChecklistItems
          .map(
            (item: ExistingChecklistItemInput, idx: number) =>
              `${idx + 1}. itemId="${item.itemId}" | ${item.label} | Jawaban="${item.answer}" (${
                item.isCompliant ? 'Sesuai' : 'Temuan'
              }) | Lokasi="${item.lokasiArea}" | Catatan saat ini="${
                item.keterangan || '(kosong — lengkapi catatan temuan yang objektif)'
              }"`
          )
          .join('\n');

        const promptText = [
          'Anda membantu petugas HSE menyempurnakan dan melengkapi kolom KETERANGAN pada Ceklis Inspeksi Keselamatan Ronde Fasilitas (MHKN/K3/032/2025-00) di Mayapada Hospital Kuningan.',
          `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
          notesText ? `\nKonteks / Catatan Tambahan Petugas:\n${notesText}` : '',
          findingsList.length > 0
            ? `\nDaftar Temuan Lapangan Terkait:\n${findingsList
                .map((f: string, i: number) => `${i + 1}. ${f}`)
                .join('\n')}`
            : '',
          photoCaptionsContextBlock,
          '',
          'ITEM CEKLIS YANG PERLU DISEMPURNAKAN KETERANGANNYA:',
          itemsBlock,
          '',
          'INSTRUKSI:',
          '1. Kembalikan entri untuk SETIAP itemId di atas dengan keterangan Bahasa Indonesia yang baku, objektif, ringkas (1 kalimat jelas), sesuai standar audit K3RS / STARKES.',
          '2. Pertahankan fakta asli dari catatan petugas atau foto tanpa mengarang data/angka/nama pegawai baru. Jika catatan masih singkat/kasar (misal "bocor", "kabel berantakan"), ubah menjadi uraian temuan yang rapi + saran tindak lanjut singkat.',
          '3. Jika lokasiArea sudah spesifik, pertahankan atau rapikan penulisannya.',
        ]
          .filter(Boolean)
          .join('\n');

        const contents =
          imageParts.length > 0
            ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
            : promptText;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction:
              'Anda adalah Auditor Senior K3RS Mayapada Hospital Kuningan. Tugas Anda menyempurnakan redaksi kolom Keterangan temuan ceklis inspeksi menjadi Bahasa Indonesia formal, jelas, dan siap audit akreditasi STARKES dalam format JSON valid.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryNote: {
                  type: Type.STRING,
                  description: 'Ringkasan 1 kalimat hasil penyempurnaan catatan ceklis.',
                },
                refinedNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      itemId: { type: Type.STRING },
                      lokasiArea: { type: Type.STRING },
                      keterangan: { type: Type.STRING },
                    },
                    required: ['itemId', 'lokasiArea', 'keterangan'],
                  },
                },
              },
              required: ['summaryNote', 'refinedNotes'],
            },
          },
        });

        const rawText = aiResponse.text?.trim() || '';
        if (!rawText) {
          res.status(502).json({ error: 'AI tidak mengembalikan hasil penyempurnaan catatan ceklis.' });
          return;
        }

        const parsed = JSON.parse(rawText) as Partial<{
          summaryNote: string;
          refinedNotes: Array<{
            itemId?: string;
            lokasiArea?: string;
            keterangan?: string;
          }>;
        }>;

        const allowedIds = new Set(existingChecklistItems.map((x: ExistingChecklistItemInput) => x.itemId));
        const seenIds = new Set<string>();
        const refinedNotes: Array<{
          itemId: string;
          itemLabel: string;
          lokasiArea: string;
          keterangan: string;
        }> = [];

        for (const rawNote of Array.isArray(parsed.refinedNotes) ? parsed.refinedNotes : []) {
          if (!rawNote || typeof rawNote !== 'object') continue;
          const itemId = cleanText(rawNote.itemId, 32);
          const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
          if (!tpl || !allowedIds.has(itemId) || seenIds.has(itemId)) continue;
          const keterangan = cleanText(rawNote.keterangan, 320);
          if (!keterangan) continue;
          seenIds.add(itemId);
          refinedNotes.push({
            itemId,
            itemLabel: formatFacilityTourItemFullLabel(tpl),
            lokasiArea: cleanText(rawNote.lokasiArea, 140) || areaName,
            keterangan,
          });
        }

        if (refinedNotes.length === 0) {
          res.status(502).json({ error: 'AI belum menghasilkan catatan yang dapat diterapkan. Silakan coba lagi.' });
          return;
        }

        res.json({
          mode: 'refine_checklist_notes',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${refinedNotes.length} catatan temuan ceklis inspeksi berhasil disempurnakan.`,
          refinedNotes,
          model: 'gemini-4-hydrogen',
        });
        return;
      }

      // 2) MODE: findings — Isi & sempurnakan daftar Hasil Temuan / Kondisi Lainnya
      if (mode === 'findings') {
        if (
          imageParts.length === 0 &&
          imageCaptions.length === 0 &&
          !notesText &&
          findingsList.length === 0 &&
          nonCompliantList.length === 0
        ) {
          res.status(400).json({
            error:
              'Masukkan catatan temuan singkat, tandai temuan di ceklis, atau unggah foto lapangan beserta caption agar AI dapat membantu menyusun & menyempurnakan Hasil Temuan.',
          });
          return;
        }

        const promptText = [
          'Anda membantu petugas HSE mengisi dan menyempurnakan daftar "Hasil Temuan / Kondisi Lainnya" pada laporan Ronde Fasilitas di Mayapada Hospital Kuningan (MHKN).',
          `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
          notesText ? `\nCatatan Kasar / Tambahan Petugas:\n${notesText}` : '',
          nonCompliantList.length > 0
            ? `\nIndikator Ceklis Tidak Sesuai (${nonCompliantList.length} item):\n${nonCompliantList
                .map((x: string, i: number) => `${i + 1}. ${x}`)
                .join('\n')}`
            : '',
          findingsList.length > 0
            ? `\nDaftar Hasil Temuan Saat Ini (untuk dirapikan, disempurnakan & digabung agar tidak duplikat):\n${findingsList
                .map((f: string, i: number) => `${i + 1}. ${f}`)
                .join('\n')}`
            : '',
          photoCaptionsContextBlock,
          '',
          'INSTRUKSI:',
          '1. Gabungkan dan sempurnakan seluruh temuan dari foto, catatan kasar petugas, indikator ceklis tidak sesuai, serta daftar temuan saat ini menjadi poin-poin temuan lapangan yang rapi, formal, objektif, dan tidak duplikat.',
          '2. Format setiap poin singkat dan jelas (misal: "[Lokasi Spesifik] Uraian kondisi temuan — rekomendasi tindak lanjut singkat").',
          '3. Jangan mengarang temuan yang tidak ada bukti di foto/catatan/ceklis.',
        ]
          .filter(Boolean)
          .join('\n');

        const contents =
          imageParts.length > 0
            ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
            : promptText;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction:
              'Anda adalah Auditor Senior K3RS & MFK Mayapada Hospital Kuningan. Susun dan sempurnakan daftar Hasil Temuan Ronde Fasilitas dalam Bahasa Indonesia baku standar akreditasi STARKES dalam format JSON valid.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryNote: {
                  type: Type.STRING,
                  description: 'Ringkasan 1 kalimat hasil penyempurnaan daftar temuan.',
                },
                refinedFindings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Daftar poin Hasil Temuan yang telah disempurnakan dan tidak duplikat.',
                },
              },
              required: ['summaryNote', 'refinedFindings'],
            },
          },
        });

        const rawText = aiResponse.text?.trim() || '';
        if (!rawText) {
          res.status(502).json({ error: 'AI tidak mengembalikan hasil penyempurnaan temuan.' });
          return;
        }

        const parsed = JSON.parse(rawText) as Partial<{
          summaryNote: string;
          refinedFindings: string[];
        }>;

        const refinedFindings = (Array.isArray(parsed.refinedFindings) ? parsed.refinedFindings : [])
          .map((s: unknown) => cleanText(s, 360))
          .filter(Boolean)
          .slice(0, 30);

        res.json({
          mode: 'findings',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${refinedFindings.length} poin Hasil Temuan berhasil disusun & disempurnakan oleh AI.`,
          refinedFindings,
          model: 'gemini-4-hydrogen',
        });
        return;
      }

      // 3) MODE: checklist — Isi & sempurnakan indikator Ceklis Inspeksi (55 item)
      if (mode === 'checklist') {
        if (
          imageParts.length === 0 &&
          imageCaptions.length === 0 &&
          !notesText &&
          findingsList.length === 0 &&
          existingChecklistItems.length === 0
        ) {
          res.status(400).json({
            error:
              'Unggah minimal 1 foto lapangan beserta caption, tuliskan catatan temuan singkat, atau isi keterangan ceklis agar AI dapat membantu mengisi & menyempurnakan Ceklis Inspeksi.',
          });
          return;
        }

        const existingNotesBlock = existingChecklistItems
          .map(
            (item: ExistingChecklistItemInput, idx: number) =>
              `${idx + 1}. ${item.itemId} (${item.label}) | Jawaban="${item.answer}" (${
                item.isCompliant ? 'Sesuai' : 'Temuan'
              }) | Lokasi="${item.lokasiArea}" | Keterangan="${item.keterangan || '-'}"`
          )
          .join('\n');

        const promptText = [
          'Anda membantu petugas HSE mengisi dan menyempurnakan Formulir Ceklis Inspeksi Keselamatan Ronde Fasilitas (55 indikator A–D) di Mayapada Hospital Kuningan (MHKN).',
          `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
          notesText ? `\nCatatan / Deskripsi Temuan dari Petugas:\n${notesText}` : '',
          existingNotesBlock
            ? `\nItem Ceklis yang Sudah Ditandai / Memiliki Keterangan (pertahankan atau sempurnakan redaksinya):\n${existingNotesBlock}`
            : '',
          findingsList.length > 0
            ? `\nDaftar Temuan Lapangan yang Sudah Tercatat:\n${findingsList
                .map((f: string, i: number) => `${i + 1}. ${f}`)
                .join('\n')}`
            : '',
          photoCaptionsContextBlock,
          '',
          'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI (MHKN/K3/032/2025-00):',
          checklistCatalogText,
          '',
          'INSTRUKSI:',
          '1. Petakan setiap temuan/kondisi dari foto terlampir, catatan petugas, dan daftar temuan ke itemId yang tepat pada daftar 55 indikator di atas.',
          '2. Sekaligus sempurnakan redaksi kolom keterangan pada item ceklis yang sudah ditandai petugas agar formal, objektif, dan siap audit K3RS/STARKES.',
          '3. Hanya sertakan indikator yang memang memiliki bukti nyata pada foto, catatan, atau sudah ditandai petugas (maks. 20 indikator).',
          '4. Tetapkan isCompliant=false untuk kondisi tidak sesuai/rusak/berbahaya/kurang, dan isCompliant=true bila terbukti aman/sesuai standar.',
          '5. Isi keterangan singkat, baku, dan jelas untuk setiap item ceklis, serta ringkas temuan tambahan (suggestedFindings) jika ada.',
        ]
          .filter(Boolean)
          .join('\n');

        const contents =
          imageParts.length > 0
            ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
            : promptText;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction:
              'Anda adalah Auditor Senior K3RS & MFK Mayapada Hospital Kuningan. Analisis foto dan catatan lapangan secara objektif lalu petakan serta sempurnakan item Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00) dalam format JSON valid Bahasa Indonesia.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryNote: {
                  type: Type.STRING,
                  description: 'Ringkasan singkat (1-2 kalimat) hasil penyesuaian & penyempurnaan ceklis oleh AI.',
                },
                checklistUpdates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      itemId: { type: Type.STRING },
                      isCompliant: { type: Type.BOOLEAN },
                      lokasiArea: { type: Type.STRING },
                      keterangan: { type: Type.STRING },
                    },
                    required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
                  },
                },
                suggestedFindings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Daftar ringkas temuan lapangan (opsional) untuk ditambahkan ke Hasil Temuan.',
                },
              },
              required: ['summaryNote', 'checklistUpdates', 'suggestedFindings'],
            },
          },
        });

        const rawText = aiResponse.text?.trim() || '';
        if (!rawText) {
          res.status(502).json({ error: 'AI tidak mengembalikan hasil penyesuaian ceklis. Silakan coba lagi.' });
          return;
        }

        const parsed = JSON.parse(rawText) as Partial<{
          summaryNote: string;
          checklistUpdates: Array<{
            itemId?: string;
            isCompliant?: boolean;
            lokasiArea?: string;
            keterangan?: string;
          }>;
          suggestedFindings: string[];
        }>;

        const seenIds = new Set<string>();
        const checklistUpdates: Array<{
          itemId: string;
          section: 'A' | 'B' | 'C' | 'D';
          itemLabel: string;
          isCompliant: boolean;
          answer: 'Ya' | 'Tidak';
          lokasiArea: string;
          keterangan: string;
        }> = [];

        for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
          if (!rawUpd || typeof rawUpd !== 'object') continue;
          const itemId = cleanText(rawUpd.itemId, 32);
          const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
          if (!tpl || seenIds.has(itemId)) continue;
          seenIds.add(itemId);
          const isCompliant = Boolean(rawUpd.isCompliant);
          const answer: 'Ya' | 'Tidak' = isCompliant
            ? tpl.safeAnswer
            : tpl.safeAnswer === 'Ya'
              ? 'Tidak'
              : 'Ya';
          checklistUpdates.push({
            itemId,
            section: tpl.section,
            itemLabel: formatFacilityTourItemFullLabel(tpl),
            isCompliant,
            answer,
            lokasiArea: cleanText(rawUpd.lokasiArea, 140) || areaName,
            keterangan: cleanText(rawUpd.keterangan, 320),
          });
        }

        const suggestedFindings = (Array.isArray(parsed.suggestedFindings) ? parsed.suggestedFindings : [])
          .map((s: unknown) => cleanText(s, 320))
          .filter(Boolean)
          .slice(0, 15);

        res.json({
          mode: 'checklist',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${checklistUpdates.length} indikator ceklis berhasil disesuaikan & disempurnakan oleh AI.`,
          checklistUpdates,
          suggestedFindings,
          analyzedImagesCount: imageParts.length,
          model: 'gemini-4-hydrogen',
        });
        return;
      }

      // 4) MODE: full_assist — Satu klik: isi & sempurnakan Ceklis Inspeksi, Hasil Temuan, dan 5 Butir Notulen MFK sekaligus
      if (mode === 'full_assist') {
        if (
          imageParts.length === 0 &&
          imageCaptions.length === 0 &&
          !notesText &&
          findingsList.length === 0 &&
          existingChecklistItems.length === 0 &&
          nonCompliantList.length === 0
        ) {
          res.status(400).json({
            error:
              'Masukkan catatan temuan singkat, unggah foto lapangan beserta caption, atau tandai temuan ceklis terlebih dahulu agar Asisten AI dapat mengisi & menyempurnakan formulir.',
          });
          return;
        }

        const existingNotesBlock = existingChecklistItems
          .map(
            (item: ExistingChecklistItemInput, idx: number) =>
              `${idx + 1}. ${item.itemId} (${item.label}) | Jawaban="${item.answer}" (${
                item.isCompliant ? 'Sesuai' : 'Temuan'
              }) | Lokasi="${item.lokasiArea}" | Keterangan="${item.keterangan || '-'}"`
          )
          .join('\n');

        const existingNotulenBlock = existingNotulenRows
          .filter((r: ExistingNotulenRowInput) => r.keteranganActionPlan)
          .map(
            (r: ExistingNotulenRowInput) =>
              `- Baris ${r.rowNo} (${r.topikIssue}): "${r.keteranganActionPlan}" | PIC="${r.pic}" | Status="${r.ket}"`
          )
          .join('\n');

        const promptText = [
          'Anda adalah Asisten AI Senior K3RS & MFK Mayapada Hospital Kuningan (MHKN). Tugas Anda membantu mengisi dan menyempurnakan seluruh formulir Ronde Fasilitas secara terpadu:',
          '(1) Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00),',
          '(2) Daftar Hasil Temuan Lapangan, dan',
          '(3) 5 Butir Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00).',
          '',
          `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate} | Pelaksana: ${inspectorName}`,
          complianceSummaryText ? `Ringkasan Skor Ceklis Saat Ini: ${complianceSummaryText}` : '',
          notesText ? `\nCatatan / Instruksi / Temuan Lapangan dari Petugas:\n${notesText}` : '',
          existingNotesBlock
            ? `\nItem Ceklis yang Sudah Ditandai / Memiliki Keterangan:\n${existingNotesBlock}`
            : '',
          findingsList.length > 0
            ? `\nDaftar Hasil Temuan Saat Ini:\n${findingsList
                .map((f: string, i: number) => `${i + 1}. ${f}`)
                .join('\n')}`
            : '',
          existingNotulenBlock
            ? `\nDraf Notulen MFK Saat Ini (sempurnakan & lengkapi):\n${existingNotulenBlock}`
            : '',
          photoCaptionsContextBlock,
          '',
          'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI:',
          checklistCatalogText,
          '',
          '5 BUTIR RESMI FORMULIR NOTULEN MFK (rowNo 1 sampai 5):',
          notulenTopicsText,
          '',
          'INSTRUKSI TERPADU:',
          '1. checklistUpdates: Petakan temuan dari foto/catatan ke itemId yang relevan sekaligus sempurnakan redaksi keterangan item ceklis yang sudah ditandai petugas (maks. 20 indikator, gunakan Bahasa Indonesia formal K3RS/STARKES).',
          '2. refinedFindings: Susun daftar poin Hasil Temuan yang bersih, terstruktur, dan tidak duplikat berdasarkan seluruh bukti foto, catatan, dan temuan ceklis.',
          '3. notulenRows: Isi dan sempurnakan SEMUA 5 butir Notulen MFK (rowNo 1..5) dengan Action Plan operasional yang selaras dengan temuan ceklis & lapangan, PIC unit rumah sakit yang tepat, dan status singkat.',
          '4. Jangan mengarang fakta/nama pegawai di luar data yang diberikan.',
        ]
          .filter(Boolean)
          .join('\n');

        const contents =
          imageParts.length > 0
            ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
            : promptText;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction:
              'Anda adalah Asisten AI Senior K3RS & Komite MFK Mayapada Hospital Kuningan. Isi dan sempurnakan Ceklis Inspeksi, Hasil Temuan, dan 5 Butir Formulir Notulen MFK secara konsisten, objektif, dan formal sesuai standar akreditasi STARKES dalam format JSON valid Bahasa Indonesia.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryNote: {
                  type: Type.STRING,
                  description: 'Ringkasan 1-2 kalimat perubahan yang dilakukan Asisten AI.',
                },
                checklistUpdates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      itemId: { type: Type.STRING },
                      isCompliant: { type: Type.BOOLEAN },
                      lokasiArea: { type: Type.STRING },
                      keterangan: { type: Type.STRING },
                    },
                    required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
                  },
                },
                refinedFindings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                notulenRows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      rowNo: { type: Type.INTEGER },
                      keteranganActionPlan: { type: Type.STRING },
                      pic: { type: Type.STRING },
                      ket: { type: Type.STRING },
                    },
                    required: ['rowNo', 'keteranganActionPlan', 'pic', 'ket'],
                  },
                },
              },
              required: ['summaryNote', 'checklistUpdates', 'refinedFindings', 'notulenRows'],
            },
          },
        });

        const rawText = aiResponse.text?.trim() || '';
        if (!rawText) {
          res.status(502).json({ error: 'Asisten AI tidak mengembalikan hasil. Silakan coba lagi.' });
          return;
        }

        const parsed = JSON.parse(rawText) as Partial<{
          summaryNote: string;
          checklistUpdates: Array<{
            itemId?: string;
            isCompliant?: boolean;
            lokasiArea?: string;
            keterangan?: string;
          }>;
          refinedFindings: string[];
          notulenRows: Array<{
            rowNo?: number;
            keteranganActionPlan?: string;
            pic?: string;
            ket?: string;
          }>;
        }>;

        const seenIds = new Set<string>();
        const checklistUpdates: Array<{
          itemId: string;
          section: 'A' | 'B' | 'C' | 'D';
          itemLabel: string;
          isCompliant: boolean;
          answer: 'Ya' | 'Tidak';
          lokasiArea: string;
          keterangan: string;
        }> = [];

        for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
          if (!rawUpd || typeof rawUpd !== 'object') continue;
          const itemId = cleanText(rawUpd.itemId, 32);
          const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
          if (!tpl || seenIds.has(itemId)) continue;
          seenIds.add(itemId);
          const isCompliant = Boolean(rawUpd.isCompliant);
          const answer: 'Ya' | 'Tidak' = isCompliant
            ? tpl.safeAnswer
            : tpl.safeAnswer === 'Ya'
              ? 'Tidak'
              : 'Ya';
          checklistUpdates.push({
            itemId,
            section: tpl.section,
            itemLabel: formatFacilityTourItemFullLabel(tpl),
            isCompliant,
            answer,
            lokasiArea: cleanText(rawUpd.lokasiArea, 140) || areaName,
            keterangan: cleanText(rawUpd.keterangan, 320),
          });
        }

        const refinedFindings = (Array.isArray(parsed.refinedFindings) ? parsed.refinedFindings : [])
          .map((s: unknown) => cleanText(s, 360))
          .filter(Boolean)
          .slice(0, 30);

        const seenRows = new Set<number>();
        const notulenRows: Array<{
          rowNo: number;
          keteranganActionPlan: string;
          pic: string;
          ket: string;
        }> = [];

        for (const item of Array.isArray(parsed.notulenRows) ? parsed.notulenRows : []) {
          if (!item || typeof item !== 'object') continue;
          const rowNo = Math.round(Number(item.rowNo));
          if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
          const keteranganActionPlan = cleanText(item.keteranganActionPlan, 1500);
          if (!keteranganActionPlan) continue;
          seenRows.add(rowNo);
          notulenRows.push({
            rowNo,
            keteranganActionPlan,
            pic: cleanText(item.pic, 180) || 'FMSGA / HSE',
            ket: cleanText(item.ket, 80) || 'On Progress Perbaikan',
          });
        }

        res.json({
          mode: 'full_assist',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `Asisten AI menyelesaikan ${checklistUpdates.length} indikator ceklis, ${refinedFindings.length} catatan temuan, dan ${notulenRows.length} butir Notulen MFK.`,
          checklistUpdates,
          refinedFindings,
          notulenRows,
          analyzedImagesCount: imageParts.length,
          model: 'gemini-4-hydrogen',
        });
        return;
      }

      // 5) MODE: notulen — Draft &/atau sempurnakan 5 butir (atau 1 butir spesifik) Formulir Notulen MFK
      const existingNotulenBlock = existingNotulenRows
        .filter((r: ExistingNotulenRowInput) =>
          targetRowNo ? r.rowNo === targetRowNo : Boolean(r.keteranganActionPlan || r.pic)
        )
        .map(
          (r: ExistingNotulenRowInput) =>
            `- Baris ${r.rowNo} (${r.topikIssue}): Draf saat ini="${
              r.keteranganActionPlan || '(kosong)'
            }" | PIC="${r.pic || '-'}" | Status="${r.ket || '-'}"`
        )
        .join('\n');

      const targetTopicObj = targetRowNo
        ? MFK_MINUTES_DEFAULT_TOPICS.find((t) => t.no === targetRowNo)
        : null;

      const promptText = [
        targetTopicObj
          ? `Susun dan sempurnakan khusus Baris ${targetTopicObj.no} ("${targetTopicObj.topikIssue}") pada Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) untuk Mayapada Hospital Kuningan (MHKN) dalam Bahasa Indonesia formal standar akreditasi STARKES / K3RS.`
          : 'Susun dan sempurnakan lengkap 5 butir Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) untuk laporan Ronde Fasilitas di Mayapada Hospital Kuningan (MHKN) dalam Bahasa Indonesia formal standar akreditasi STARKES / K3RS.',
        `Area / Ruangan: ${areaName}`,
        `Tanggal Inspeksi: ${inspectionDate} | Pelaksana: ${inspectorName}`,
        complianceSummaryText ? `Ringkasan Skor Ceklis A–D: ${complianceSummaryText}` : '',
        nonCompliantList.length > 0
          ? `\nIndikator Ceklis Tidak Sesuai (${nonCompliantList.length} item):\n${nonCompliantList
              .map((x: string, i: number) => `${i + 1}. ${x}`)
              .join('\n')}`
          : '\nIndikator Ceklis Tidak Sesuai: Nihil (seluruh indikator ceklis saat ini sesuai).',
        findingsList.length > 0
          ? `\nDaftar Hasil Temuan Lapangan (${findingsList.length} poin):\n${findingsList
              .map((f: string, i: number) => `${i + 1}. ${f}`)
              .join('\n')}`
          : '',
        existingNotulenBlock
          ? `\nDraf Notulen Petugas Saat Ini (pertahankan fakta penting lalu sempurnakan bahasa, struktur, dan kelengkapan Action Plan-nya):\n${existingNotulenBlock}`
          : '',
        photoCaptionsContextBlock,
        customInstruction ? `\nArahan / Catatan Tambahan Petugas: ${customInstruction}` : '',
        '',
        targetTopicObj
          ? `BUTIR TARGET: Baris ${targetTopicObj.no} — ${targetTopicObj.topikIssue}`
          : `5 BUTIR RESMI FORMULIR NOTULEN MFK YANG WAJIB DIISI / DISEMPURNAKAN (rowNo 1 sampai 5):\n${notulenTopicsText}`,
        '',
        'INSTRUKSI:',
        targetTopicObj
          ? `- Kembalikan 1 baris dengan rowNo=${targetTopicObj.no} yang memiliki Keterangan / Action Plan formal, konkret, terhubung dengan temuan & menyempurnakan draf petugas, beserta PIC unit dan status singkat.`
          : '- Isi dan sempurnakan SEMUA 5 baris (rowNo 1, 2, 3, 4, 5) dengan uraian Keterangan / Action Plan yang konkret, operasional, terhubung langsung dengan temuan foto/ceklis serta menyempurnakan draf yang sudah ditulis petugas, tanpa mengarang nama pegawai di luar data.',
        '- Tentukan PIC unit rumah sakit yang relevan (misal FMSGA / Engineering, HSE / K3, Housekeeping, Sanitarian, Unit Ruangan, QRM / PPI) dan status singkat (misal On Progress Perbaikan, Perlu Perbaikan Segera, Dijadwalkan, atau Sesuai Standar).',
      ]
        .filter(Boolean)
        .join('\n');

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction:
            'Anda adalah Sekretaris & Auditor Senior Komite MFK / K3RS Mayapada Hospital Kuningan yang berpengalaman menyusun dan menyempurnakan Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) sesuai standar K3RS dan STARKES. Jawab selalu dalam format JSON valid Bahasa Indonesia.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rows: {
                type: Type.ARRAY,
                description: targetTopicObj
                  ? `Tepat 1 baris Notulen MFK (rowNo ${targetTopicObj.no}).`
                  : 'Tepat 5 baris Notulen MFK (rowNo 1 sampai 5).',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rowNo: { type: Type.INTEGER },
                    keteranganActionPlan: { type: Type.STRING },
                    pic: { type: Type.STRING },
                    ket: { type: Type.STRING },
                  },
                  required: ['rowNo', 'keteranganActionPlan', 'pic', 'ket'],
                },
              },
            },
            required: ['rows'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        res.status(502).json({ error: 'AI tidak mengembalikan draf Notulen MFK. Silakan coba lagi.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<{
        rows: Array<{
          rowNo?: number;
          keteranganActionPlan?: string;
          pic?: string;
          ket?: string;
        }>;
      }>;

      const seenRows = new Set<number>();
      const rows: Array<{
        rowNo: number;
        keteranganActionPlan: string;
        pic: string;
        ket: string;
      }> = [];

      for (const item of Array.isArray(parsed.rows) ? parsed.rows : []) {
        if (!item || typeof item !== 'object') continue;
        const rowNo = Math.round(Number(item.rowNo));
        if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
        if (targetRowNo && rowNo !== targetRowNo) continue;
        const keteranganActionPlan = cleanText(item.keteranganActionPlan, 1500);
        if (!keteranganActionPlan) continue;
        seenRows.add(rowNo);
        rows.push({
          rowNo,
          keteranganActionPlan,
          pic: cleanText(item.pic, 180) || 'FMSGA / HSE',
          ket: cleanText(item.ket, 80) || 'On Progress Perbaikan',
        });
      }

      if (rows.length === 0) {
        res.status(502).json({ error: 'Draf Notulen MFK dari AI belum lengkap. Silakan coba ulang.' });
        return;
      }

      res.json({
        mode: 'notulen',
        rows,
        targetRowNo,
        analyzedImagesCount: imageParts.length,
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      console.error('[Facility Round AI Assist] Gemini generation failed:', err);
      res.status(502).json({
        error:
          err instanceof Error && err.message
            ? `Gagal menjalankan bantuan AI: ${err.message}`
            : 'Gagal menghubungi layanan AI. Silakan coba lagi.',
      });
    }
  });

  // Create new HSE operational record / uploaded report / checklist for any flowchart module
  app.post('/api/records', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const moduleId = cleanText(req.body?.moduleId, 64) as ModuleId;
    const modDef = MODULE_MAP[moduleId];
    if (!modDef) {
      res.status(400).json({ error: 'Modul HSE tidak valid.' });
      return;
    }

    const title = cleanText(req.body?.title, 220);
    const reportTitle = cleanText(req.body?.reportTitle, 240) || title;
    const subCategory = cleanText(req.body?.subCategory, 120) || modDef.subFlows[0]?.id || modDef.title;
    const location = cleanText(req.body?.location, 140);
    const date = cleanText(req.body?.date, 20) || new Date().toISOString().slice(0, 10);
    const statusRaw = cleanText(req.body?.status, 40) as RecordStatus;
    const status: RecordStatus = ALLOWED_STATUSES.has(statusRaw) ? statusRaw : 'Sesuai';
    const riskRaw = cleanText(req.body?.riskLevel, 20) as RiskLevel;
    const riskLevel = ALLOWED_RISK_LEVELS.has(riskRaw) ? riskRaw : undefined;
    const attachment = sanitizeAttachment(req.body?.attachment);

    if (!title || !location) {
      res.status(400).json({ error: 'Judul laporan / pencatatan dan lokasi wajib diisi.' });
      return;
    }

    const rawChecklist = Array.isArray(req.body?.checklist) ? req.body.checklist : [];
    const checklist = rawChecklist.slice(0, 120).map((item: unknown, idx: number) => {
      const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
      const note = cleanText(obj.note, 240);
      const locationArea = cleanText(obj.locationArea, 120);
      const ansRaw = cleanText(obj.answer, 10);
      const answer =
        ansRaw === 'Ya' || ansRaw === 'Tidak' || ansRaw === 'NA' ? ansRaw : undefined;
      return {
        id: cleanText(obj.id, 24) || `chk-${idx + 1}`,
        label: cleanText(obj.label, 240) || `Checklist ${idx + 1}`,
        checked: Boolean(obj.checked),
        ...(answer ? { answer } : {}),
        ...(locationArea ? { locationArea } : {}),
        ...(note ? { note } : {}),
      };
    });

    // Optional structured Ronde Fasilitas / Facility Tour form payload (MHKN/K3/032/2025-00)
    const rawFt =
      typeof req.body?.facilityTourData === 'object' && req.body.facilityTourData !== null
        ? (req.body.facilityTourData as Record<string, unknown>)
        : null;
    const facilityTourData = rawFt
      ? (() => {
          const gen =
            typeof rawFt.gambaranUmum === 'object' && rawFt.gambaranUmum !== null
              ? (rawFt.gambaranUmum as Record<string, unknown>)
              : {};
          const rawItems = Array.isArray(rawFt.items) ? rawFt.items : [];
          const ftItems = rawItems.slice(0, 80).map((it: unknown, idx: number) => {
            const o = typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
            const secRaw = cleanText(o.section, 4);
            const section = (
              secRaw === 'A' || secRaw === 'B' || secRaw === 'C' || secRaw === 'D' ? secRaw : 'A'
            ) as 'A' | 'B' | 'C' | 'D';
            const ansRaw = cleanText(o.answer, 10);
            const answer = (
              ansRaw === 'Ya' || ansRaw === 'Tidak' || ansRaw === 'NA' ? ansRaw : 'Ya'
            ) as 'Ya' | 'Tidak' | 'NA';
            return {
              id: cleanText(o.id, 24) || `ft-${idx + 1}`,
              section,
              answer,
              lokasiArea: cleanText(o.lokasiArea, 120),
              keterangan: cleanText(o.keterangan, 300),
            };
          });
          const temuanLainnya = Array.isArray(rawFt.temuanLainnya)
            ? rawFt.temuanLainnya
                .slice(0, 100)
                .map((s: unknown) => cleanText(s, 300))
                .filter(Boolean)
            : [];
          const documentationPhotos = Array.isArray(rawFt.documentationPhotos)
            ? rawFt.documentationPhotos
                .slice(0, 12)
                .map((p: unknown, idx: number) => {
                  const o = typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {};
                  const dataUrl = typeof o.dataUrl === 'string' && o.dataUrl.startsWith('data:image/')
                    ? o.dataUrl.slice(0, 3_000_000)
                    : '';
                  if (!dataUrl) return null;
                  return {
                    id: cleanText(o.id, 40) || `photo-${idx + 1}`,
                    caption: cleanText(o.caption, 140),
                    fileName: cleanText(o.fileName, 140) || `foto-${idx + 1}.jpg`,
                    dataUrl,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];
          const rawAtt =
            typeof rawFt.daftarHadir === 'object' && rawFt.daftarHadir !== null
              ? (rawFt.daftarHadir as Record<string, unknown>)
              : null;
          const daftarHadir = rawAtt
            ? {
                docCode: cleanText(rawAtt.docCode, 40) || 'FRM/MHG/HCT/021-00',
                topik: cleanText(rawAtt.topik, 120) || 'Facility Tour',
                deptUnit: cleanText(rawAtt.deptUnit, 80) || 'FMSGA',
                pembicara: cleanText(rawAtt.pembicara, 100),
                tanggal: cleanText(rawAtt.tanggal, 20) || date,
                tempat: cleanText(rawAtt.tempat, 140) || location,
                attendees: (Array.isArray(rawAtt.attendees) ? rawAtt.attendees : [])
                  .slice(0, 40)
                  .map((a: unknown, idx: number) => {
                    const o = typeof a === 'object' && a !== null ? (a as Record<string, unknown>) : {};
                    return {
                      id: cleanText(o.id, 40) || `att-${idx + 1}`,
                      nik: cleanText(o.nik, 30),
                      namaLengkap: cleanText(o.namaLengkap, 100),
                      posisiJabatan: cleanText(o.posisiJabatan, 80),
                      divisiDepartemen: cleanText(o.divisiDepartemen, 80),
                      jamHadir: cleanText(o.jamHadir, 20),
                    };
                  })
                  .filter((a) => Boolean(a.namaLengkap)),
              }
            : undefined;
          const rawMin =
            typeof rawFt.notulen === 'object' && rawFt.notulen !== null
              ? (rawFt.notulen as Record<string, unknown>)
              : null;
          const notulen = rawMin
            ? {
                docCode: cleanText(rawMin.docCode, 40) || 'FRM/MHG/QRM/003-00',
                hariTanggal: cleanText(rawMin.hariTanggal, 30) || date,
                jam: cleanText(rawMin.jam, 40) || '14.00 s/d Selesai',
                tempat: cleanText(rawMin.tempat, 140) || location,
                agenda: cleanText(rawMin.agenda, 240),
                pimpinan: cleanText(rawMin.pimpinan, 100),
                notulen: cleanText(rawMin.notulen, 100),
                rows: (Array.isArray(rawMin.rows) ? rawMin.rows : [])
                  .slice(0, 15)
                  .map((r: unknown, idx: number) => {
                    const o = typeof r === 'object' && r !== null ? (r as Record<string, unknown>) : {};
                    return {
                      id: cleanText(o.id, 30) || `min-${idx + 1}`,
                      no: Number(o.no) || idx + 1,
                      topikIssue: cleanText(o.topikIssue, 260),
                      keteranganActionPlan: cleanText(o.keteranganActionPlan, 2500),
                      pic: cleanText(o.pic, 240),
                      ket: cleanText(o.ket, 100),
                    };
                  }),
              }
            : undefined;

          return {
            docCode: cleanText(rawFt.docCode, 40) || 'MHKN/K3/032/2025-00',
            gambaranUmum: {
              namaSatkerRuangan: cleanText(gen.namaSatkerRuangan, 140) || location,
              jenisPelayanan: cleanText(gen.jenisPelayanan, 160),
              jumlahPetugasMedis: cleanText(gen.jumlahPetugasMedis, 20),
              jumlahPetugasNonMedis: cleanText(gen.jumlahPetugasNonMedis, 20),
              kapasitasPasien: cleanText(gen.kapasitasPasien, 20),
              tanggalInspeksi: cleanText(gen.tanggalInspeksi, 20) || date,
              pelaksanaInspeksi: cleanText(gen.pelaksanaInspeksi, 100) || cleanText(req.body?.pic, 100) || user.name,
              perwakilanUnit: cleanText(gen.perwakilanUnit, 100),
            },
            items: ftItems,
            temuanLainnya,
            documentationDate: cleanText(rawFt.documentationDate, 20) || date,
            documentationPhotos,
            daftarHadir,
            notulen,
          };
        })()
      : undefined;

    // Optional structured Ceklist Audit Keselamatan & Kepatuhan Tenant (Revisi, 8 kategori / 93 indikator)
    const rawTa =
      typeof req.body?.tenantAuditData === 'object' && req.body.tenantAuditData !== null
        ? (req.body.tenantAuditData as Record<string, unknown>)
        : null;
    const tenantAuditData = rawTa
      ? (() => {
          const ALLOWED_TA_SECTIONS = new Set([
            'fasilitas_gedung',
            'utilitas',
            'proteksi_kebakaran',
            'keamanan',
            'pengelolaan_b3',
            'kedaruratan_bencana',
            'pelatihan',
            'lain_lain',
          ]);
          const cleanMark = (v: unknown): 'S' | 'TS' | 'NA' | '' => {
            const s = cleanText(v, 4).toUpperCase();
            return s === 'S' || s === 'TS' || s === 'NA' ? s : '';
          };
          const cleanWeekly = (rawObj: unknown, maxLen = 40) => {
            const o =
              typeof rawObj === 'object' && rawObj !== null
                ? (rawObj as Record<string, unknown>)
                : {};
            return {
              w1: cleanText(o.w1, maxLen),
              w2: cleanText(o.w2, maxLen),
              w3: cleanText(o.w3, maxLen),
              w4: cleanText(o.w4, maxLen),
            };
          };
          const rawItems = Array.isArray(rawTa.items) ? rawTa.items : [];
          const items = rawItems.slice(0, 120).map((it: unknown, idx: number) => {
            const o =
              typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
            const secRaw = cleanText(o.section, 32);
            const section = (
              ALLOWED_TA_SECTIONS.has(secRaw) ? secRaw : 'fasilitas_gedung'
            ) as
              | 'fasilitas_gedung'
              | 'utilitas'
              | 'proteksi_kebakaran'
              | 'keamanan'
              | 'pengelolaan_b3'
              | 'kedaruratan_bencana'
              | 'pelatihan'
              | 'lain_lain';
            const rawPhoto = typeof o.dokumentasiTemuan === 'string' ? o.dokumentasiTemuan : '';
            const dokumentasiTemuan = rawPhoto.startsWith('data:image/')
              ? rawPhoto.slice(0, 2_000_000)
              : rawPhoto.startsWith('/assets/')
                ? rawPhoto.slice(0, 240)
                : '';
            const dokumentasiTemuanName = cleanText(o.dokumentasiTemuanName, 140);
            return {
              id: cleanText(o.id, 32) || `ta-${idx + 1}`,
              section,
              w1: cleanMark(o.w1),
              w2: cleanMark(o.w2),
              w3: cleanMark(o.w3),
              w4: cleanMark(o.w4),
              temuan: cleanText(o.temuan, 400),
              ...(dokumentasiTemuan ? { dokumentasiTemuan } : {}),
              ...(dokumentasiTemuan && dokumentasiTemuanName ? { dokumentasiTemuanName } : {}),
              rencanaTindakLanjut: cleanText(o.rencanaTindakLanjut, 400),
            };
          });
          return {
            namaTenant: cleanText(rawTa.namaTenant, 160) || title,
            periodeAudit: cleanText(rawTa.periodeAudit, 60) || date.slice(0, 7),
            namaPicTenant: cleanText(rawTa.namaPicTenant, 120),
            lokasiTenant: cleanText(rawTa.lokasiTenant, 160) || location,
            weekDates: cleanWeekly(rawTa.weekDates, 24),
            items,
            parafPjTenant: cleanWeekly(rawTa.parafPjTenant, 40),
            parafFms: cleanWeekly(rawTa.parafFms, 40),
            parafGa: cleanWeekly(rawTa.parafGa, 40),
            parafK3l: cleanWeekly(rawTa.parafK3l, 40),
            catatanTambahan: cleanText(rawTa.catatanTambahan, 1600),
            pelaksanaFms: cleanText(rawTa.pelaksanaFms, 100),
            pelaksanaGa: cleanText(rawTa.pelaksanaGa, 100),
            pelaksanaK3l: cleanText(rawTa.pelaksanaK3l, 100),
            menyetujuiKadept: cleanText(rawTa.menyetujuiKadept, 100),
          };
        })()
      : undefined;

    // Optional structured Konstruksi & Renovasi (PCRA 8 Parameter, Penilaian, Tindak Lanjut, Audit Kontraktor, Simulasi)
    const rawPcra =
      typeof req.body?.pcraData === 'object' && req.body.pcraData !== null
        ? (req.body.pcraData as Record<string, unknown>)
        : null;
    const pcraData: PcraRecordPayload | undefined = rawPcra
      ? (() => {
          const ALLOWED_KINDS = new Set([
            'pcra_assessment',
            'pcra_evaluation',
            'pcra_followup',
            'contractor_audit',
            'construction_drill',
          ]);
          const ALLOWED_PARAM_KEYS = new Set<PcraParameterKey>([
            'kualitas_udara',
            'ppi',
            'utilitas',
            'kebisingan',
            'getaran',
            'b3',
            'keselamatan_kebakaran',
            'prosedur_darurat',
          ]);
          const ALLOWED_WORK_TYPES = new Set<PcraWorkType>(['Tipe A', 'Tipe B', 'Tipe C', 'Tipe D']);
          const ALLOWED_PATIENT_GROUPS = new Set<PcraPatientRiskGroup>([
            'Rendah',
            'Sedang',
            'Tinggi',
            'Sangat Tinggi',
          ]);
          const ALLOWED_RISK_CLASSES = new Set<PcraRiskClass>([
            'Kelas I',
            'Kelas II',
            'Kelas III',
            'Kelas IV',
          ]);
          const ALLOWED_FOLLOWUP_STAGES = new Set([
            'Belum Dimulai',
            'Dalam Proses',
            'Selesai',
            'Terverifikasi',
          ]);

          const kindRaw = cleanText(rawPcra.kind, 32);
          const kind = (
            ALLOWED_KINDS.has(kindRaw) ? kindRaw : 'pcra_assessment'
          ) as PcraRecordPayload['kind'];

          const workTypeRaw = cleanText(rawPcra.workType, 20) as PcraWorkType;
          const patientRiskGroupRaw = cleanText(
            rawPcra.patientRiskGroup,
            24
          ) as PcraPatientRiskGroup;
          const riskClassRaw = cleanText(rawPcra.riskClass, 20) as PcraRiskClass;
          const followUpStageRaw = cleanText(rawPcra.followUpStage, 24);

          const parameters = Array.isArray(rawPcra.parameters)
            ? rawPcra.parameters.slice(0, 12).map((p: unknown) => {
                const o =
                  typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {};
                const keyRaw = cleanText(o.key, 32) as PcraParameterKey;
                const key: PcraParameterKey = ALLOWED_PARAM_KEYS.has(keyRaw)
                  ? keyRaw
                  : 'kualitas_udara';
                const scoreNum = Number(o.impactScore);
                const impactScore: 1 | 2 | 3 =
                  scoreNum === 1 ? 1 : scoreNum === 3 ? 3 : 2;
                return {
                  key,
                  label: cleanText(o.label, 80) || key,
                  impactScore,
                  potentialHazard: cleanText(o.potentialHazard, 400),
                  mitigationPlan: cleanText(o.mitigationPlan, 400),
                };
              })
            : undefined;

          const evaluationItems = Array.isArray(rawPcra.evaluationItems)
            ? rawPcra.evaluationItems.slice(0, 40).map((it: unknown, idx: number) => {
                const o =
                  typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
                const paramRaw = cleanText(o.parameter, 32) as PcraParameterKey;
                const parameter: PcraParameterKey = ALLOWED_PARAM_KEYS.has(paramRaw)
                  ? paramRaw
                  : 'kualitas_udara';
                const ansRaw = cleanText(o.answer, 8).toUpperCase();
                const answer: PcraChecklistAnswer =
                  ansRaw === 'YA' || ansRaw === 'TIDAK' || ansRaw === 'NA' ? ansRaw : 'TIDAK';
                const wNum = Number(o.weight);
                const weight = Number.isFinite(wNum) && wNum > 0 ? Math.min(10, Math.round(wNum)) : 4;
                return {
                  id: cleanText(o.id, 32) || `pcra-eval-${idx + 1}`,
                  parameter,
                  label: cleanText(o.label, 240) || `Kriteria ${idx + 1}`,
                  answer,
                  weight,
                  note: cleanText(o.note, 300) || undefined,
                };
              })
            : undefined;

          const impactedParameters = Array.isArray(rawPcra.impactedParameters)
            ? rawPcra.impactedParameters
                .map((k: unknown) => cleanText(k, 32) as PcraParameterKey)
                .filter((k) => ALLOWED_PARAM_KEYS.has(k))
            : undefined;

          const auditItems = Array.isArray(rawPcra.auditItems)
            ? rawPcra.auditItems.slice(0, 48).map((it: unknown, idx: number) => {
                const o =
                  typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
                const markRaw = cleanText(o.mark, 4).toUpperCase();
                const mark: ContractorAuditMark =
                  markRaw === 'S' || markRaw === 'TS' || markRaw === 'NA' ? markRaw : '';
                return {
                  id: cleanText(o.id, 32) || `ca-${idx + 1}`,
                  category: cleanText(o.category, 80) || 'Umum',
                  item: cleanText(o.item, 160) || `Item ${idx + 1}`,
                  criteria: cleanText(o.criteria, 300),
                  mark,
                  finding: cleanText(o.finding, 400) || undefined,
                  actionPlan: cleanText(o.actionPlan, 400) || undefined,
                };
              })
            : undefined;

          const progressNum =
            rawPcra.progressPct !== undefined && rawPcra.progressPct !== ''
              ? Number(rawPcra.progressPct)
              : undefined;
          const workerNum =
            rawPcra.workerCount !== undefined && rawPcra.workerCount !== ''
              ? Number(rawPcra.workerCount)
              : undefined;

          return {
            kind,
            projectName: cleanText(rawPcra.projectName, 180) || undefined,
            contractorName: cleanText(rawPcra.contractorName, 160) || undefined,
            contractorPic: cleanText(rawPcra.contractorPic, 120) || undefined,
            workType: ALLOWED_WORK_TYPES.has(workTypeRaw) ? workTypeRaw : undefined,
            patientRiskGroup: ALLOWED_PATIENT_GROUPS.has(patientRiskGroupRaw)
              ? patientRiskGroupRaw
              : undefined,
            riskClass: ALLOWED_RISK_CLASSES.has(riskClassRaw) ? riskClassRaw : undefined,
            startDate: cleanText(rawPcra.startDate, 20) || undefined,
            endDate: cleanText(rawPcra.endDate, 20) || undefined,
            impactedAreas: cleanText(rawPcra.impactedAreas, 300) || undefined,
            parameters: parameters && parameters.length > 0 ? parameters : undefined,
            evaluationItems:
              evaluationItems && evaluationItems.length > 0 ? evaluationItems : undefined,
            linkedPcraCode: cleanText(rawPcra.linkedPcraCode, 60) || undefined,
            impactedParameters:
              impactedParameters && impactedParameters.length > 0
                ? impactedParameters
                : undefined,
            mitigationSummary: cleanText(rawPcra.mitigationSummary, 800) || undefined,
            followUpStage: ALLOWED_FOLLOWUP_STAGES.has(followUpStageRaw)
              ? (followUpStageRaw as PcraRecordPayload['followUpStage'])
              : undefined,
            progressPct:
              progressNum !== undefined && Number.isFinite(progressNum)
                ? Math.max(0, Math.min(100, Math.round(progressNum)))
                : undefined,
            workerCount:
              workerNum !== undefined && Number.isFinite(workerNum)
                ? Math.max(0, Math.min(500, Math.round(workerNum)))
                : undefined,
            auditItems: auditItems && auditItems.length > 0 ? auditItems : undefined,
            drillScenarioCategory: cleanText(rawPcra.drillScenarioCategory, 120) || undefined,
          };
        })()
      : undefined;

    // Optional structured Data Inventaris (B3, Spill Kit, Checklist Pemeriksaan Berkala)
    const rawInv =
      typeof req.body?.inventoryData === 'object' && req.body.inventoryData !== null
        ? (req.body.inventoryData as Record<string, unknown>)
        : null;
    const inventoryData: InventoryRecordPayload | undefined = rawInv
      ? (() => {
          const ALLOWED_KINDS = new Set([
            'inventory_b3',
            'inventory_spill_kit',
            'inventory_checklist',
          ]);
          const ALLOWED_ASPECTS = new Set<InventoryChecklistItem['aspect']>([
            'Kelengkapan',
            'Penyimpanan',
            'Label & MSDS',
            'Kesiapan Darurat',
          ]);
          const kindRaw = cleanText(rawInv.kind, 32);
          const kind = (
            ALLOWED_KINDS.has(kindRaw) ? kindRaw : 'inventory_b3'
          ) as InventoryRecordPayload['kind'];
          const catRaw = cleanText(rawInv.category, 16).toUpperCase();
          const category: InventoryCategoryKind = catRaw === 'SPILL_KIT' ? 'SPILL_KIT' : 'B3';

          const physRaw = cleanText(rawInv.physicalForm, 16);
          const physicalForm =
            physRaw === 'Cair' || physRaw === 'Padat' || physRaw === 'Gas' ? physRaw : undefined;
          const labelRaw = cleanText(rawInv.labelStatus, 32);
          const labelStatus =
            labelRaw === 'Lengkap' ||
            labelRaw === 'Perlu Penggantian' ||
            labelRaw === 'Tidak Ada'
              ? labelRaw
              : undefined;
          const msdsRaw = cleanText(rawInv.msdsStatus, 32);
          const msdsStatus =
            msdsRaw === 'Tersedia & Mutakhir' ||
            msdsRaw === 'Perlu Pembaruan' ||
            msdsRaw === 'Belum Ada'
              ? msdsRaw
              : undefined;
          const sealRaw = cleanText(rawInv.sealStatus, 32);
          const sealStatus =
            sealRaw === 'Tersegel Utuh' ||
            sealRaw === 'Segel Terbuka / Terpakai' ||
            sealRaw === 'Rusak'
              ? sealRaw
              : undefined;
          const compRaw = cleanText(rawInv.completenessStatus, 32);
          const completenessStatus =
            compRaw === 'Lengkap' || compRaw === 'Kurang Komponen' ? compRaw : undefined;
          const sopRaw = cleanText(rawInv.sopStatus, 24);
          const sopStatus = sopRaw === 'Terpasang' || sopRaw === 'Tidak Ada' ? sopRaw : undefined;

          const stockNum =
            rawInv.stockQty !== undefined && rawInv.stockQty !== ''
              ? Number(rawInv.stockQty)
              : undefined;
          const setNum =
            rawInv.setCount !== undefined && rawInv.setCount !== ''
              ? Number(rawInv.setCount)
              : undefined;

          const checklistItems = Array.isArray(rawInv.checklistItems)
            ? rawInv.checklistItems.slice(0, 32).map((it: unknown, idx: number) => {
                const o =
                  typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
                const aspRaw = cleanText(o.aspect, 32) as InventoryChecklistItem['aspect'];
                const aspect: InventoryChecklistItem['aspect'] = ALLOWED_ASPECTS.has(aspRaw)
                  ? aspRaw
                  : 'Kelengkapan';
                const markRaw = cleanText(o.mark, 4).toUpperCase();
                const mark: InventoryChecklistMark =
                  markRaw === 'S' || markRaw === 'TS' || markRaw === 'NA' ? markRaw : '';
                return {
                  id: cleanText(o.id, 32) || `inv-chk-${idx + 1}`,
                  aspect,
                  item: cleanText(o.item, 160) || `Item ${idx + 1}`,
                  criteria: cleanText(o.criteria, 300),
                  mark,
                  finding: cleanText(o.finding, 400) || undefined,
                  actionPlan: cleanText(o.actionPlan, 400) || undefined,
                };
              })
            : undefined;

          const ALLOWED_GHS_KEYS = new Set<GhsPictogramKey>([
            'exclamation',
            'flame',
            'corrosion',
            'environment',
            'health',
            'skull',
            'gas_cylinder',
            'oxidizer',
            'none',
          ]);
          const ghsPictograms = Array.isArray(rawInv.ghsPictograms)
            ? rawInv.ghsPictograms
                .slice(0, 8)
                .map((g) => cleanText(g, 24) as GhsPictogramKey)
                .filter((g) => ALLOWED_GHS_KEYS.has(g))
            : undefined;

          const boxContents: SpillKitBoxContentItem[] | undefined = Array.isArray(rawInv.boxContents)
            ? rawInv.boxContents.slice(0, 30).map((it: unknown, idx: number) => {
                const o =
                  typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {};
                return {
                  no: Number.isFinite(Number(o.no)) ? Math.max(1, Math.round(Number(o.no))) : idx + 1,
                  id: cleanText(o.id, 32) || `spk-box-${String(idx + 1).padStart(2, '0')}`,
                  name: cleanText(o.name, 140) || `Item ${idx + 1}`,
                  standardQty: cleanText(o.standardQty, 40) || '1 Pcs',
                  actualQty: cleanText(o.actualQty, 40) || undefined,
                  available: Boolean(o.available),
                };
              })
            : undefined;

          const sanitizeWeekMark = (v: unknown): SpillKitWeekMark => {
            const s = cleanText(v, 8).toUpperCase();
            return s === 'ADA' || s === 'TIDAK' ? s : '';
          };
          const rawCard =
            typeof rawInv.spillKitCard === 'object' && rawInv.spillKitCard !== null
              ? (rawInv.spillKitCard as Record<string, unknown>)
              : null;
          const spillKitCard: SpillKitWeeklyCardData | undefined = rawCard
            ? (() => {
                const wd =
                  typeof rawCard.weekDates === 'object' && rawCard.weekDates !== null
                    ? (rawCard.weekDates as Record<string, unknown>)
                    : {};
                const wi =
                  typeof rawCard.weekInspectors === 'object' && rawCard.weekInspectors !== null
                    ? (rawCard.weekInspectors as Record<string, unknown>)
                    : {};
                const rows: SpillKitWeeklyCardRow[] = Array.isArray(rawCard.rows)
                  ? rawCard.rows.slice(0, 24).map((r: unknown, idx: number) => {
                      const o =
                        typeof r === 'object' && r !== null ? (r as Record<string, unknown>) : {};
                      const stdQty = Number(o.standardQty);
                      return {
                        no: Number.isFinite(Number(o.no))
                          ? Math.max(1, Math.round(Number(o.no)))
                          : idx + 1,
                        id: cleanText(o.id, 32) || `chk-spk-${String(idx + 1).padStart(2, '0')}`,
                        itemName: cleanText(o.itemName, 120) || `Item ${idx + 1}`,
                        standardQty:
                          Number.isFinite(stdQty) && stdQty > 0 ? Math.round(stdQty) : 1,
                        week1: sanitizeWeekMark(o.week1),
                        week2: sanitizeWeekMark(o.week2),
                        week3: sanitizeWeekMark(o.week3),
                        week4: sanitizeWeekMark(o.week4),
                      };
                    })
                  : [];
                if (rows.length === 0) return undefined;
                return {
                  documentCode: cleanText(rawCard.documentCode, 40) || 'FRM/MHG/FGA/014-00',
                  unitArea: cleanText(rawCard.unitArea, 160),
                  monthYear: cleanText(rawCard.monthYear, 60),
                  rows,
                  weekDates: {
                    week1: cleanText(wd.week1, 20),
                    week2: cleanText(wd.week2, 20),
                    week3: cleanText(wd.week3, 20),
                    week4: cleanText(wd.week4, 20),
                  },
                  weekInspectors: {
                    week1: cleanText(wi.week1, 80),
                    week2: cleanText(wi.week2, 80),
                    week3: cleanText(wi.week3, 80),
                    week4: cleanText(wi.week4, 80),
                  },
                  recommendation: cleanText(rawCard.recommendation, 800),
                };
              })()
            : undefined;

          return {
            kind,
            category,
            b3Category: cleanText(rawInv.b3Category, 60) || undefined,
            assetCode: cleanText(rawInv.assetCode, 60) || undefined,
            itemName: cleanText(rawInv.itemName, 180) || undefined,
            unitLocation: cleanText(rawInv.unitLocation, 160) || undefined,
            activeIngredient: cleanText(rawInv.activeIngredient, 400) || undefined,
            usage: cleanText(rawInv.usage, 400) || undefined,
            ghsPictograms: ghsPictograms && ghsPictograms.length > 0 ? ghsPictograms : undefined,
            hazardProperties: cleanText(rawInv.hazardProperties, 300) || undefined,
            hazardClass: cleanText(rawInv.hazardClass, 80) || undefined,
            physicalForm,
            stockQty:
              stockNum !== undefined && Number.isFinite(stockNum)
                ? Math.max(0, stockNum)
                : undefined,
            stockUnit: cleanText(rawInv.stockUnit, 32) || undefined,
            storageContainer: cleanText(rawInv.storageContainer, 160) || undefined,
            labelStatus,
            msdsStatus,
            ppeRequirements: cleanText(rawInv.ppeRequirements, 600) || undefined,
            firstAidMeasures: cleanText(rawInv.firstAidMeasures, 1200) || undefined,
            spillKitType: cleanText(rawInv.spillKitType, 80) || undefined,
            setCount:
              setNum !== undefined && Number.isFinite(setNum)
                ? Math.max(1, Math.round(setNum))
                : undefined,
            sealStatus,
            completenessStatus,
            sopStatus,
            expiryDate: cleanText(rawInv.expiryDate, 40) || undefined,
            boxContents: boxContents && boxContents.length > 0 ? boxContents : undefined,
            linkedInventoryId: cleanText(rawInv.linkedInventoryId, 80) || undefined,
            linkedAssetCode: cleanText(rawInv.linkedAssetCode, 60) || undefined,
            linkedItemName: cleanText(rawInv.linkedItemName, 180) || undefined,
            inspectionPeriod: cleanText(rawInv.inspectionPeriod, 20) || undefined,
            checklistItems:
              checklistItems && checklistItems.length > 0 ? checklistItems : undefined,
            spillKitCard,
            followUpAction: cleanText(rawInv.followUpAction, 600) || undefined,
          };
        })()
      : undefined;

    const numVal =
      req.body?.numericValue !== undefined && req.body?.numericValue !== '' ? Number(req.body.numericValue) : undefined;
    const numTarget =
      req.body?.numericTarget !== undefined && req.body?.numericTarget !== '' ? Number(req.body.numericTarget) : undefined;
    const secVal =
      req.body?.secondaryValue !== undefined && req.body?.secondaryValue !== '' ? Number(req.body.secondaryValue) : undefined;

    const nowIso = new Date().toISOString();
    const rawPest =
      typeof req.body?.pestData === 'object' && req.body.pestData !== null
        ? (req.body.pestData as Record<string, unknown>)
        : null;
    const validPestKinds = new Set(['pest_complaint', 'pest_finding', 'pest_rca']);
    const validPestTypes = new Set<string>(PEST_TYPES);
    const validInspectorSources = new Set<string>(PEST_INSPECTOR_SOURCES);
    const validDeviceStatuses = new Set([
      'Normal / Berfungsi',
      'Perlu Penggantian / Refill',
      'Rusak / Hilang',
      'Tidak Ada Perangkat',
    ]);
    const validFactorCats = new Set<string>(PEST_RCA_FACTOR_CATEGORIES);
    const validCapaStatuses = new Set(['Belum Dimulai', 'Dalam Proses', 'Selesai']);

    const pestData: PestControlRecordPayload | undefined =
      rawPest && typeof rawPest.kind === 'string' && validPestKinds.has(rawPest.kind)
        ? (() => {
            const kind = rawPest.kind as PestControlRecordPayload['kind'];
            const pestType: PestType | undefined =
              typeof rawPest.pestType === 'string' && validPestTypes.has(rawPest.pestType)
                ? (rawPest.pestType as PestType)
                : undefined;
            const dominantPest: PestType | undefined =
              typeof rawPest.dominantPest === 'string' && validPestTypes.has(rawPest.dominantPest)
                ? (rawPest.dominantPest as PestType)
                : undefined;
            const normalizedInspectorSource =
              rawPest.inspectorSource === 'Petugas K3L / Lingkungan'
                ? 'Petugas HSE / Lingkungan'
                : rawPest.inspectorSource;
            const inspectorSource: PestInspectorSource | undefined =
              typeof normalizedInspectorSource === 'string' &&
              validInspectorSources.has(normalizedInspectorSource)
                ? (normalizedInspectorSource as PestInspectorSource)
                : undefined;
            const deviceStatus: PestControlRecordPayload['deviceStatus'] =
              typeof rawPest.deviceStatus === 'string' &&
              validDeviceStatuses.has(rawPest.deviceStatus)
                ? (rawPest.deviceStatus as PestControlRecordPayload['deviceStatus'])
                : undefined;
            const contributingFactors: PestRcaFactorEntry[] | undefined = Array.isArray(
              rawPest.contributingFactors
            )
              ? rawPest.contributingFactors
                  .slice(0, 10)
                  .map((entry: unknown) => {
                    if (!entry || typeof entry !== 'object') return null;
                    const e = entry as Record<string, unknown>;
                    const cat =
                      typeof e.category === 'string' && validFactorCats.has(e.category)
                        ? (e.category as PestRcaFactorCategory)
                        : 'Lingkungan & Struktural';
                    const detail = cleanText(e.detail, 500);
                    return detail ? { category: cat, detail } : null;
                  })
                  .filter((x): x is PestRcaFactorEntry => x !== null)
              : undefined;
            const whyChain: string[] | undefined = Array.isArray(rawPest.whyChain)
              ? rawPest.whyChain
                  .slice(0, 6)
                  .map((w: unknown) => cleanText(w, 400))
                  .filter(Boolean)
              : undefined;
            const correctiveActions: PestRcaCorrectiveAction[] | undefined = Array.isArray(
              rawPest.correctiveActions
            )
              ? rawPest.correctiveActions
                  .slice(0, 20)
                  .map((act: unknown, idx: number) => {
                    if (!act || typeof act !== 'object') return null;
                    const a = act as Record<string, unknown>;
                    const actionText = cleanText(a.action, 500);
                    if (!actionText) return null;
                    const st =
                      typeof a.status === 'string' && validCapaStatuses.has(a.status)
                        ? (a.status as PestRcaCorrectiveAction['status'])
                        : 'Dalam Proses';
                    return {
                      id: cleanText(a.id, 60) || `capa-${Date.now()}-${idx + 1}`,
                      action: actionText,
                      pic: cleanText(a.pic, 120) || 'FMSGA / Unit Terkait',
                      targetDate: cleanText(a.targetDate, 20) || date,
                      status: st,
                    };
                  })
                  .filter((x): x is PestRcaCorrectiveAction => x !== null)
              : undefined;
            const caseCountNum = Number(rawPest.caseCount);
            const respHoursNum = Number(rawPest.responseTimeHours);
            const relatedNum = Number(rawPest.relatedCasesCount);

            return {
              kind,
              ...(pestType ? { pestType } : {}),
              ...(Number.isFinite(caseCountNum) && caseCountNum > 0
                ? { caseCount: Math.min(999, Math.round(caseCountNum)) }
                : {}),
              ...(cleanText(rawPest.specificSpot, 180)
                ? { specificSpot: cleanText(rawPest.specificSpot, 180) }
                : {}),
              ...(cleanText(rawPest.reportTime, 16)
                ? { reportTime: cleanText(rawPest.reportTime, 16) }
                : {}),
              ...(cleanText(rawPest.reporterName, 120)
                ? { reporterName: cleanText(rawPest.reporterName, 120) }
                : {}),
              ...(typeof rawPest.responseWithin24h === 'boolean'
                ? { responseWithin24h: rawPest.responseWithin24h }
                : {}),
              ...(Number.isFinite(respHoursNum) && respHoursNum >= 0
                ? { responseTimeHours: Math.min(720, Math.round(respHoursNum)) }
                : {}),
              ...(cleanText(rawPest.initialAction, 600)
                ? { initialAction: cleanText(rawPest.initialAction, 600) }
                : {}),
              ...(inspectorSource ? { inspectorSource } : {}),
              ...(cleanText(rawPest.vendorName, 120)
                ? { vendorName: cleanText(rawPest.vendorName, 120) }
                : {}),
              ...(cleanText(rawPest.findingIndicator, 160)
                ? { findingIndicator: cleanText(rawPest.findingIndicator, 160) }
                : {}),
              ...(cleanText(rawPest.treatmentMethod, 160)
                ? { treatmentMethod: cleanText(rawPest.treatmentMethod, 160) }
                : {}),
              ...(deviceStatus ? { deviceStatus } : {}),
              ...(cleanText(rawPest.unitRecommendation, 600)
                ? { unitRecommendation: cleanText(rawPest.unitRecommendation, 600) }
                : {}),
              ...(cleanText(rawPest.evaluationPeriod, 120)
                ? { evaluationPeriod: cleanText(rawPest.evaluationPeriod, 120) }
                : {}),
              ...(cleanText(rawPest.targetUnit, 180)
                ? { targetUnit: cleanText(rawPest.targetUnit, 180) }
                : {}),
              ...(dominantPest ? { dominantPest } : {}),
              ...(Number.isFinite(relatedNum) && relatedNum > 0
                ? { relatedCasesCount: Math.min(999, Math.round(relatedNum)) }
                : {}),
              ...(cleanText(rawPest.problemStatement, 800)
                ? { problemStatement: cleanText(rawPest.problemStatement, 800) }
                : {}),
              ...(contributingFactors && contributingFactors.length > 0
                ? { contributingFactors }
                : {}),
              ...(whyChain && whyChain.length > 0 ? { whyChain } : {}),
              ...(cleanText(rawPest.rootCauseConclusion, 800)
                ? { rootCauseConclusion: cleanText(rawPest.rootCauseConclusion, 800) }
                : {}),
              ...(correctiveActions && correctiveActions.length > 0
                ? { correctiveActions }
                : {}),
              ...(cleanText(rawPest.effectivenessNote, 600)
                ? { effectivenessNote: cleanText(rawPest.effectivenessNote, 600) }
                : {}),
            };
          })()
        : undefined;

    const rawWater =
      typeof req.body?.waterData === 'object' && req.body.waterData !== null
        ? (req.body.waterData as Record<string, unknown>)
        : null;
    const validWaterKinds = new Set([
      'wastewater_debit',
      'clean_water_ro',
      'water_lab_measurement',
    ]);
    const validWaterSystems = new Set<string>(WATER_SYSTEM_TYPES);
    const validWaterConds = new Set<string>(WATER_EQUIPMENT_CONDITIONS);
    const validWaterShifts = new Set<string>(WATER_SHIFTS);
    const validWaterLabCategories = new Set<string>(WATER_LAB_CATEGORIES);
    const validLabParamStatuses = new Set<WaterLabParameterResult['status']>([
      'Memenuhi',
      'Melebihi Baku Mutu',
      'Belum Diuji',
    ]);
    const optNum = (v: unknown, min = 0, max = 10_000_000): number | undefined => {
      if (v === undefined || v === null || v === '') return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : undefined;
    };
    const optCond = (v: unknown): WaterEquipmentCondition | undefined =>
      typeof v === 'string' && validWaterConds.has(v) ? (v as WaterEquipmentCondition) : undefined;

    const waterData: WaterOperationalRecordPayload | undefined =
      rawWater && typeof rawWater.kind === 'string' && validWaterKinds.has(rawWater.kind)
        ? (() => {
            const kind = rawWater.kind as WaterOperationalRecordPayload['kind'];
            const shiftLabel =
              typeof rawWater.shiftLabel === 'string' && validWaterShifts.has(rawWater.shiftLabel)
                ? (rawWater.shiftLabel as WaterMeasurementShift)
                : undefined;
            const waterSystemType =
              typeof rawWater.waterSystemType === 'string' &&
              validWaterSystems.has(rawWater.waterSystemType)
                ? (rawWater.waterSystemType as WaterSystemType)
                : undefined;
            const measurementCategory =
              typeof rawWater.measurementCategory === 'string' &&
              validWaterLabCategories.has(rawWater.measurementCategory)
                ? (rawWater.measurementCategory as WaterLabMeasurementCategory)
                : undefined;
            const labParameters: WaterLabParameterResult[] | undefined = Array.isArray(
              rawWater.labParameters
            )
              ? rawWater.labParameters
                  .slice(0, 25)
                  .map((item): WaterLabParameterResult | null => {
                    if (!item || typeof item !== 'object') return null;
                    const p = item as Record<string, unknown>;
                    const key = cleanText(p.key, 60);
                    const label = cleanText(p.label, 120);
                    if (!key || !label) return null;
                    const rawVal = p.measuredValue;
                    let measuredValue: number | null = null;
                    if (rawVal !== null && rawVal !== undefined && rawVal !== '') {
                      const num = Number(rawVal);
                      if (Number.isFinite(num) && num >= 0 && num <= 10_000_000) {
                        measuredValue = Math.round(num * 1000) / 1000;
                      }
                    }
                    const minAllowed = optNum(p.minAllowed, 0, 10_000_000);
                    const maxAllowed = optNum(p.maxAllowed, 0, 10_000_000);
                    const status: WaterLabParameterResult['status'] =
                      typeof p.status === 'string' &&
                      validLabParamStatuses.has(p.status as WaterLabParameterResult['status'])
                        ? (p.status as WaterLabParameterResult['status'])
                        : 'Belum Diuji';
                    return {
                      key,
                      label,
                      unit: cleanText(p.unit, 40),
                      standardLabel: cleanText(p.standardLabel, 80) || '-',
                      ...(minAllowed !== undefined ? { minAllowed } : {}),
                      ...(maxAllowed !== undefined ? { maxAllowed } : {}),
                      measuredValue,
                      status,
                    };
                  })
                  .filter((p): p is WaterLabParameterResult => p !== null)
              : undefined;

            const inletStandAwal = optNum(rawWater.inletStandAwal);
            const inletStandAkhir = optNum(rawWater.inletStandAkhir);
            const inletDebitM3 = optNum(rawWater.inletDebitM3);
            const outletStandAwal = optNum(rawWater.outletStandAwal);
            const outletStandAkhir = optNum(rawWater.outletStandAkhir);
            const outletDebitM3 = optNum(rawWater.outletDebitM3);
            const maxPermitDebitM3 = optNum(rawWater.maxPermitDebitM3, 1, 10000);
            const phInlet = optNum(rawWater.phInlet, 0, 14);
            const phOutlet = optNum(rawWater.phOutlet, 0, 14);
            const tempOutletC = optNum(rawWater.tempOutletC, 0, 100);
            const chlorineMgL = optNum(rawWater.chlorineMgL, 0, 50);
            const blowerCondition = optCond(rawWater.blowerCondition);
            const pumpCondition = optCond(rawWater.pumpCondition);
            const chlorinationCondition = optCond(rawWater.chlorinationCondition);
            const meterStandAwal = optNum(rawWater.meterStandAwal);
            const meterStandAkhir = optNum(rawWater.meterStandAkhir);
            const usageVolumeM3 = optNum(rawWater.usageVolumeM3);
            const roPermeateM3 = optNum(rawWater.roPermeateM3);
            const roRejectM3 = optNum(rawWater.roRejectM3);
            const roRecoveryPct = optNum(rawWater.roRecoveryPct, 0, 100);
            const tdsPpm = optNum(rawWater.tdsPpm, 0, 50000);
            const conductivityUsCm = optNum(rawWater.conductivityUsCm, 0, 50000);
            const cleanWaterPh = optNum(rawWater.cleanWaterPh, 0, 14);
            const freeChlorineMgL = optNum(rawWater.freeChlorineMgL, 0, 50);
            const pressureBar = optNum(rawWater.pressureBar, 0, 100);
            const systemCondition = optCond(rawWater.systemCondition);

            return {
              kind,
              ...(shiftLabel ? { shiftLabel } : {}),
              ...(cleanText(rawWater.meterCode, 80)
                ? { meterCode: cleanText(rawWater.meterCode, 80) }
                : {}),
              ...(inletStandAwal !== undefined ? { inletStandAwal } : {}),
              ...(inletStandAkhir !== undefined ? { inletStandAkhir } : {}),
              ...(inletDebitM3 !== undefined ? { inletDebitM3 } : {}),
              ...(outletStandAwal !== undefined ? { outletStandAwal } : {}),
              ...(outletStandAkhir !== undefined ? { outletStandAkhir } : {}),
              ...(outletDebitM3 !== undefined ? { outletDebitM3 } : {}),
              ...(maxPermitDebitM3 !== undefined ? { maxPermitDebitM3 } : {}),
              ...(phInlet !== undefined ? { phInlet } : {}),
              ...(phOutlet !== undefined ? { phOutlet } : {}),
              ...(tempOutletC !== undefined ? { tempOutletC } : {}),
              ...(chlorineMgL !== undefined ? { chlorineMgL } : {}),
              ...(blowerCondition ? { blowerCondition } : {}),
              ...(pumpCondition ? { pumpCondition } : {}),
              ...(chlorinationCondition ? { chlorinationCondition } : {}),
              ...(waterSystemType ? { waterSystemType } : {}),
              ...(meterStandAwal !== undefined ? { meterStandAwal } : {}),
              ...(meterStandAkhir !== undefined ? { meterStandAkhir } : {}),
              ...(usageVolumeM3 !== undefined ? { usageVolumeM3 } : {}),
              ...(roPermeateM3 !== undefined ? { roPermeateM3 } : {}),
              ...(roRejectM3 !== undefined ? { roRejectM3 } : {}),
              ...(roRecoveryPct !== undefined ? { roRecoveryPct } : {}),
              ...(tdsPpm !== undefined ? { tdsPpm } : {}),
              ...(conductivityUsCm !== undefined ? { conductivityUsCm } : {}),
              ...(cleanWaterPh !== undefined ? { cleanWaterPh } : {}),
              ...(freeChlorineMgL !== undefined ? { freeChlorineMgL } : {}),
              ...(pressureBar !== undefined ? { pressureBar } : {}),
              ...(systemCondition ? { systemCondition } : {}),
              ...(cleanText(rawWater.maintenanceNote, 800)
                ? { maintenanceNote: cleanText(rawWater.maintenanceNote, 800) }
                : {}),
              ...(measurementCategory ? { measurementCategory } : {}),
              ...(cleanText(rawWater.labName, 180)
                ? { labName: cleanText(rawWater.labName, 180) }
                : {}),
              ...(cleanText(rawWater.certificateNumber, 120)
                ? { certificateNumber: cleanText(rawWater.certificateNumber, 120) }
                : {}),
              ...(cleanText(rawWater.samplingPoint, 180)
                ? { samplingPoint: cleanText(rawWater.samplingPoint, 180) }
                : {}),
              ...(cleanText(rawWater.regulationRef, 180)
                ? { regulationRef: cleanText(rawWater.regulationRef, 180) }
                : {}),
              ...(labParameters && labParameters.length > 0 ? { labParameters } : {}),
              ...(cleanText(rawWater.evaluationConclusion, 800)
                ? { evaluationConclusion: cleanText(rawWater.evaluationConclusion, 800) }
                : {}),
              ...(cleanText(rawWater.correctiveActionPlan, 800)
                ? { correctiveActionPlan: cleanText(rawWater.correctiveActionPlan, 800) }
                : {}),
            };
          })()
        : undefined;

    const rawWorkEnv =
      typeof req.body?.workEnvData === 'object' && req.body.workEnvData !== null
        ? (req.body.workEnvData as Record<string, unknown>)
        : null;
    const validWorkEnvKinds = new Set([
      'work_env_plan',
      'work_env_realization',
      'work_env_ergonomics',
    ]);
    const validWorkEnvFactors = new Set<string>(WORK_ENV_FACTORS);
    const validWorkEnvNabs = new Set<string>(WORK_ENV_NAB_STATUSES);
    const validWorkEnvExecTypes = new Set<string>(WORK_ENV_EXECUTOR_TYPES);
    const validErgMethods = new Set<string>(WORK_ENV_ERGONOMICS_METHODS);
    const validErgRisks = new Set<string>(WORK_ENV_ERGONOMICS_RISK_LEVELS);

    const workEnvData: WorkEnvMeasurementPayload | undefined =
      rawWorkEnv &&
      typeof rawWorkEnv.kind === 'string' &&
      validWorkEnvKinds.has(rawWorkEnv.kind)
        ? (() => {
            const kind = rawWorkEnv.kind as WorkEnvMeasurementPayload['kind'];
            const factor: WorkEnvFactor =
              typeof rawWorkEnv.factor === 'string' &&
              validWorkEnvFactors.has(rawWorkEnv.factor)
                ? (rawWorkEnv.factor as WorkEnvFactor)
                : kind === 'work_env_ergonomics'
                  ? 'Ergonomi'
                  : 'Fisik';
            const parameters = Array.isArray(rawWorkEnv.parameters)
              ? rawWorkEnv.parameters
                  .slice(0, 20)
                  .map((p) => cleanText(p, 120))
                  .filter(Boolean)
              : [];
            const targetYear = Math.min(
              2040,
              Math.max(2020, Math.round(Number(rawWorkEnv.targetYear) || 2026))
            );
            const targetMonth = Math.min(
              12,
              Math.max(1, Math.round(Number(rawWorkEnv.targetMonth) || 1))
            );
            const plannedPoints = Math.min(
              2000,
              Math.max(0, Math.round(Number(rawWorkEnv.plannedPoints) || 0))
            );
            const realizedPointsRaw =
              rawWorkEnv.realizedPoints !== undefined &&
              rawWorkEnv.realizedPoints !== null &&
              rawWorkEnv.realizedPoints !== ''
                ? Math.min(
                    2000,
                    Math.max(0, Math.round(Number(rawWorkEnv.realizedPoints) || 0))
                  )
                : undefined;
            const normalizedExecType =
              rawWorkEnv.executorType === 'Internal K3L / Lingkungan'
                ? 'Internal HSE / Lingkungan'
                : rawWorkEnv.executorType;
            const executorType =
              typeof normalizedExecType === 'string' &&
              validWorkEnvExecTypes.has(normalizedExecType)
                ? (normalizedExecType as WorkEnvMeasurementPayload['executorType'])
                : undefined;
            const nabStatus =
              typeof rawWorkEnv.nabStatus === 'string' &&
              validWorkEnvNabs.has(rawWorkEnv.nabStatus)
                ? (rawWorkEnv.nabStatus as WorkEnvNabStatus)
                : undefined;
            const ergonomicsMethod =
              typeof rawWorkEnv.ergonomicsMethod === 'string' &&
              validErgMethods.has(rawWorkEnv.ergonomicsMethod)
                ? (rawWorkEnv.ergonomicsMethod as WorkEnvErgonomicsMethod)
                : undefined;
            const ergonomicsRiskLevel =
              typeof rawWorkEnv.ergonomicsRiskLevel === 'string' &&
              validErgRisks.has(rawWorkEnv.ergonomicsRiskLevel)
                ? (rawWorkEnv.ergonomicsRiskLevel as WorkEnvErgonomicsRisk)
                : undefined;
            const ergonomicsScoreRaw =
              rawWorkEnv.ergonomicsScore !== undefined &&
              rawWorkEnv.ergonomicsScore !== null &&
              rawWorkEnv.ergonomicsScore !== '' &&
              Number.isFinite(Number(rawWorkEnv.ergonomicsScore))
                ? Math.min(100, Math.max(0, Number(rawWorkEnv.ergonomicsScore)))
                : undefined;
            const evaluatedWorkersRaw =
              rawWorkEnv.evaluatedWorkers !== undefined &&
              rawWorkEnv.evaluatedWorkers !== null &&
              rawWorkEnv.evaluatedWorkers !== '' &&
              Number.isFinite(Number(rawWorkEnv.evaluatedWorkers))
                ? Math.min(2000, Math.max(1, Math.round(Number(rawWorkEnv.evaluatedWorkers))))
                : undefined;
            const msdComplaints = Array.isArray(rawWorkEnv.msdComplaints)
              ? rawWorkEnv.msdComplaints
                  .slice(0, 12)
                  .map((m) => cleanText(m, 80))
                  .filter(Boolean)
              : [];

            return {
              kind,
              factor,
              parameters,
              targetYear,
              targetMonth,
              ...(cleanText(rawWorkEnv.targetDate, 20)
                ? { targetDate: cleanText(rawWorkEnv.targetDate, 20) }
                : {}),
              plannedPoints,
              executorLab:
                cleanText(rawWorkEnv.executorLab, 180) || 'Tim Internal HSE MHKN',
              ...(executorType ? { executorType } : {}),
              ...(cleanText(rawWorkEnv.linkedPlanId, 80)
                ? { linkedPlanId: cleanText(rawWorkEnv.linkedPlanId, 80) }
                : {}),
              ...(cleanText(rawWorkEnv.linkedPlanCode, 60)
                ? { linkedPlanCode: cleanText(rawWorkEnv.linkedPlanCode, 60) }
                : {}),
              ...(cleanText(rawWorkEnv.actualDate, 20)
                ? { actualDate: cleanText(rawWorkEnv.actualDate, 20) }
                : {}),
              ...(realizedPointsRaw !== undefined
                ? { realizedPoints: realizedPointsRaw }
                : {}),
              ...(cleanText(rawWorkEnv.reportNumber, 120)
                ? { reportNumber: cleanText(rawWorkEnv.reportNumber, 120) }
                : {}),
              ...(nabStatus ? { nabStatus } : {}),
              ...(cleanText(rawWorkEnv.measuredSummary, 800)
                ? { measuredSummary: cleanText(rawWorkEnv.measuredSummary, 800) }
                : {}),
              ...(cleanText(rawWorkEnv.recommendation, 800)
                ? { recommendation: cleanText(rawWorkEnv.recommendation, 800) }
                : {}),
              ...(ergonomicsMethod ? { ergonomicsMethod } : {}),
              ...(ergonomicsScoreRaw !== undefined ? { ergonomicsScore: ergonomicsScoreRaw } : {}),
              ...(ergonomicsRiskLevel ? { ergonomicsRiskLevel } : {}),
              ...(cleanText(rawWorkEnv.workActivity, 240)
                ? { workActivity: cleanText(rawWorkEnv.workActivity, 240) }
                : {}),
              ...(evaluatedWorkersRaw !== undefined ? { evaluatedWorkers: evaluatedWorkersRaw } : {}),
              ...(msdComplaints.length > 0 ? { msdComplaints } : {}),
              ...(cleanText(rawWorkEnv.postureFindings, 800)
                ? { postureFindings: cleanText(rawWorkEnv.postureFindings, 800) }
                : {}),
              ...(cleanText(rawWorkEnv.controlRecommendations, 800)
                ? { controlRecommendations: cleanText(rawWorkEnv.controlRecommendations, 800) }
                : {}),
            };
          })()
        : undefined;

    const rawKdm =
      typeof req.body?.kdmData === 'object' && req.body.kdmData !== null
        ? (req.body.kdmData as Record<string, unknown>)
        : null;
    const validKdmSignage = new Set<string>(KDM_SIGNAGE_CONDITIONS);
    const validKdmFollowUp = new Set<string>(KDM_FOLLOW_UP_STATUSES);
    const kdmData: KdmInspectionPayload | undefined =
      rawKdm && moduleId === 'ling_kdm'
        ? (() => {
            const signageStatus: KdmSignageCondition =
              typeof rawKdm.signageStatus === 'string' &&
              validKdmSignage.has(rawKdm.signageStatus)
                ? (rawKdm.signageStatus as KdmSignageCondition)
                : 'Terpasang & Baik';
            const followUpStatus: KdmFollowUpStatus =
              typeof rawKdm.followUpStatus === 'string' &&
              validKdmFollowUp.has(rawKdm.followUpStatus)
                ? (rawKdm.followUpStatus as KdmFollowUpStatus)
                : 'Tidak Diperlukan';
            const signageCount =
              rawKdm.signageCount !== undefined &&
              rawKdm.signageCount !== null &&
              rawKdm.signageCount !== ''
                ? Math.min(200, Math.max(0, Math.round(Number(rawKdm.signageCount) || 0)))
                : undefined;
            const violationCount = Math.min(
              100,
              Math.max(0, Math.round(Number(rawKdm.violationCount) || 0))
            );
            const cigaretteButtCount = Math.min(
              500,
              Math.max(0, Math.round(Number(rawKdm.cigaretteButtCount) || 0))
            );
            return {
              floorZone:
                cleanText(rawKdm.floorZone, 80) || inferKdmFloorZone(location),
              signageStatus,
              ...(signageCount !== undefined ? { signageCount } : {}),
              violationCount,
              cigaretteButtCount,
              ...(cleanText(rawKdm.violationNotes, 600)
                ? { violationNotes: cleanText(rawKdm.violationNotes, 600) }
                : {}),
              ...(cleanText(rawKdm.followUpAction, 800)
                ? { followUpAction: cleanText(rawKdm.followUpAction, 800) }
                : {}),
              ...(cleanText(rawKdm.followUpPic, 120)
                ? { followUpPic: cleanText(rawKdm.followUpPic, 120) }
                : {}),
              ...(cleanText(rawKdm.followUpTargetDate, 20)
                ? { followUpTargetDate: cleanText(rawKdm.followUpTargetDate, 20) }
                : {}),
              followUpStatus,
            };
          })()
        : undefined;

    const rawB3Waste =
      typeof req.body?.b3WasteData === 'object' && req.body.b3WasteData !== null
        ? (req.body.b3WasteData as Record<string, unknown>)
        : null;
    const validB3Kinds = new Set(['lb3_monitoring', 'lb3_checklist']);
    const validB3Categories = new Set<string>(
      LIMBAH_B3_WASTE_CATEGORIES.map((c) => c.category)
    );
    const validB3StorageConds = new Set<string>(LIMBAH_B3_STORAGE_CONDITIONS);
    const validB3Stages = new Set<string>(LIMBAH_B3_ACTIVITY_STAGES);
    const b3WasteData: LimbahB3RecordPayload | undefined =
      rawB3Waste &&
      moduleId === 'ling_limbah_b3' &&
      typeof rawB3Waste.kind === 'string' &&
      validB3Kinds.has(rawB3Waste.kind)
        ? (() => {
            const kind = rawB3Waste.kind as LimbahB3RecordPayload['kind'];
            const wasteCategory: LimbahB3WasteCategory | undefined =
              typeof rawB3Waste.wasteCategory === 'string' &&
              validB3Categories.has(rawB3Waste.wasteCategory)
                ? (rawB3Waste.wasteCategory as LimbahB3WasteCategory)
                : undefined;
            const storageCondition: LimbahB3StorageCondition | undefined =
              typeof rawB3Waste.storageCondition === 'string' &&
              validB3StorageConds.has(rawB3Waste.storageCondition)
                ? (rawB3Waste.storageCondition as LimbahB3StorageCondition)
                : undefined;
            const activityStage: LimbahB3ActivityStage | undefined =
              typeof rawB3Waste.activityStage === 'string' &&
              validB3Stages.has(rawB3Waste.activityStage)
                ? (rawB3Waste.activityStage as LimbahB3ActivityStage)
                : undefined;
            const parseNonNeg = (v: unknown, max: number): number | undefined => {
              if (v === undefined || v === null || v === '') return undefined;
              const n = Number(v);
              if (!Number.isFinite(n)) return undefined;
              return Math.min(max, Math.max(0, Math.round(n * 100) / 100));
            };
            const tpsTempRaw =
              rawB3Waste.tpsTempC !== undefined &&
              rawB3Waste.tpsTempC !== null &&
              rawB3Waste.tpsTempC !== ''
                ? Number(rawB3Waste.tpsTempC)
                : undefined;
            const tpsTempC =
              tpsTempRaw !== undefined && Number.isFinite(tpsTempRaw)
                ? Math.min(60, Math.max(-40, Math.round(tpsTempRaw * 10) / 10))
                : undefined;
            const maxStorageDays =
              rawB3Waste.maxStorageDays !== undefined &&
              rawB3Waste.maxStorageDays !== null &&
              rawB3Waste.maxStorageDays !== ''
                ? Math.min(365, Math.max(1, Math.round(Number(rawB3Waste.maxStorageDays) || 2)))
                : undefined;
            const generationKg = parseNonNeg(rawB3Waste.generationKg, 100_000);
            const storedInTpsKg = parseNonNeg(rawB3Waste.storedInTpsKg, 100_000);
            const transportedKg = parseNonNeg(rawB3Waste.transportedKg, 100_000);

            return {
              kind,
              ...(cleanText(rawB3Waste.sourceUnit, 140)
                ? { sourceUnit: cleanText(rawB3Waste.sourceUnit, 140) }
                : {}),
              ...(wasteCategory
                ? {
                    wasteCategory,
                    wasteCode:
                      cleanText(rawB3Waste.wasteCode, 30) ||
                      getWasteCodeForCategory(wasteCategory),
                  }
                : {}),
              ...(generationKg !== undefined ? { generationKg } : {}),
              ...(storedInTpsKg !== undefined ? { storedInTpsKg } : {}),
              ...(cleanText(rawB3Waste.storageDate, 20)
                ? { storageDate: cleanText(rawB3Waste.storageDate, 20) }
                : {}),
              ...(maxStorageDays !== undefined ? { maxStorageDays } : {}),
              ...(storageCondition ? { storageCondition } : {}),
              ...(tpsTempC !== undefined ? { tpsTempC } : {}),
              ...(activityStage ? { activityStage } : {}),
              ...(transportedKg !== undefined ? { transportedKg } : {}),
              ...(cleanText(rawB3Waste.transportDate, 20)
                ? { transportDate: cleanText(rawB3Waste.transportDate, 20) }
                : {}),
              ...(cleanText(rawB3Waste.transporterName, 160)
                ? { transporterName: cleanText(rawB3Waste.transporterName, 160) }
                : {}),
              ...(cleanText(rawB3Waste.transporterPermitNo, 140)
                ? {
                    transporterPermitNo: cleanText(
                      rawB3Waste.transporterPermitNo,
                      140
                    ),
                  }
                : {}),
              ...(cleanText(rawB3Waste.manifestNumber, 100)
                ? { manifestNumber: cleanText(rawB3Waste.manifestNumber, 100) }
                : {}),
              ...(cleanText(rawB3Waste.inspectionArea, 160)
                ? { inspectionArea: cleanText(rawB3Waste.inspectionArea, 160) }
                : {}),
              ...(cleanText(rawB3Waste.checklistShift, 80)
                ? { checklistShift: cleanText(rawB3Waste.checklistShift, 80) }
                : {}),
              ...(cleanText(rawB3Waste.followUpAction, 800)
                ? { followUpAction: cleanText(rawB3Waste.followUpAction, 800) }
                : {}),
              ...(cleanText(rawB3Waste.followUpPic, 120)
                ? { followUpPic: cleanText(rawB3Waste.followUpPic, 120) }
                : {}),
              ...(cleanText(rawB3Waste.followUpTargetDate, 20)
                ? {
                    followUpTargetDate: cleanText(
                      rawB3Waste.followUpTargetDate,
                      20
                    ),
                  }
                : {}),
            };
          })()
        : undefined;

    const rawEnvReport =
      typeof req.body?.envReportData === 'object' && req.body.envReportData !== null
        ? (req.body.envReportData as Record<string, unknown>)
        : null;
    const validEnvPlatforms = new Set<string>(ENV_REPORT_PLATFORMS);
    const validEnvDocTypes = new Set<string>(ALL_ENV_REPORT_DOC_TYPES);
    const validEnvPeriodTypes = new Set<string>(ENV_REPORT_PERIOD_TYPES);
    const envReportData: EnvReportRecordPayload | undefined =
      rawEnvReport &&
      moduleId === 'ling_laporan_lingkungan' &&
      typeof rawEnvReport.platform === 'string' &&
      validEnvPlatforms.has(rawEnvReport.platform)
        ? (() => {
            const platform = rawEnvReport.platform as EnvReportPlatform;
            const documentType: EnvReportDocumentType =
              typeof rawEnvReport.documentType === 'string' &&
              validEnvDocTypes.has(rawEnvReport.documentType)
                ? (rawEnvReport.documentType as EnvReportDocumentType)
                : platform === 'SKL'
                  ? 'Dokumen SKL (Surat Kelayakan Lingkungan)'
                  : 'Laporan UKL-UPL (SIMPEL KLHK)';
            const periodType: EnvReportPeriodType =
              typeof rawEnvReport.periodType === 'string' &&
              validEnvPeriodTypes.has(rawEnvReport.periodType)
                ? (rawEnvReport.periodType as EnvReportPeriodType)
                : 'Semester (6 Bulanan)';
            const reportingYearNum = Number(rawEnvReport.reportingYear);
            const reportingYear =
              Number.isFinite(reportingYearNum) && reportingYearNum >= 2000 && reportingYearNum <= 2100
                ? Math.round(reportingYearNum)
                : Number(date.slice(0, 4)) || 2026;
            const reminderDaysRaw = Number(rawEnvReport.reminderDaysBefore);
            const reminderDaysBefore =
              Number.isFinite(reminderDaysRaw) && reminderDaysRaw >= 1 && reminderDaysRaw <= 180
                ? Math.round(reminderDaysRaw)
                : 21;
            const cleanDue = cleanText(rawEnvReport.dueDate, 20) || cleanText(req.body?.dueDate, 20) || date;
            return {
              platform,
              documentType,
              reportingPeriod:
                cleanText(rawEnvReport.reportingPeriod, 120) || `Periode ${reportingYear}`,
              periodType,
              reportingYear,
              agencyName:
                cleanText(rawEnvReport.agencyName, 180) ||
                ENV_REPORT_AGENCIES_BY_PLATFORM[platform][0],
              ...(cleanText(rawEnvReport.receiptNumber, 120)
                ? { receiptNumber: cleanText(rawEnvReport.receiptNumber, 120) }
                : {}),
              ...(cleanText(rawEnvReport.submittedDate, 20)
                ? { submittedDate: cleanText(rawEnvReport.submittedDate, 20) }
                : {}),
              dueDate: cleanDue,
              ...(cleanText(rawEnvReport.portalAccountRef, 100)
                ? { portalAccountRef: cleanText(rawEnvReport.portalAccountRef, 100) }
                : {}),
              ...(cleanText(rawEnvReport.complianceNotes, 1000)
                ? { complianceNotes: cleanText(rawEnvReport.complianceNotes, 1000) }
                : {}),
              reminderEnabled: rawEnvReport.reminderEnabled !== false,
              reminderDaysBefore,
            };
          })()
        : undefined;

    const shortCode =
      moduleId === 'ling_laporan_lingkungan' && envReportData
        ? envReportData.platform
        : moduleId.replace(/^(k3_|ling_)/, '').slice(0, 4).toUpperCase();
    const recYear = /^\d{4}/.test(date) ? date.slice(0, 4) : String(new Date().getFullYear());
    const recPrefix = `${shortCode}-${recYear}-`;
    const recordCode = nextSequentialCode(
      `record:${shortCode}:${recYear}`,
      recPrefix,
      hseStore.records.map((r) => r.code),
      3
    );
    const record: HseRecord = {
      id: `rec-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code: recordCode,
      moduleId,
      branch: modDef.branch,
      subCategory,
      flowDetail: modDef.subFlows.find((s) => s.id === subCategory)?.flowPath || modDef.title,
      title,
      reportTitle,
      location,
      date,
      dueDate: cleanText(req.body?.dueDate, 20) || envReportData?.dueDate || undefined,
      status,
      riskLevel,
      pic: cleanText(req.body?.pic, 100) || user.name,
      assigneeUnit: modDef.defaultVerifierUnit,
      numericValue: Number.isFinite(numVal) ? numVal : undefined,
      numericTarget: Number.isFinite(numTarget) ? numTarget : undefined,
      numericUnit: cleanText(req.body?.numericUnit, 24) || modDef.subFlows.find((s) => s.id === subCategory)?.metricUnit,
      secondaryValue: Number.isFinite(secVal) ? secVal : undefined,
      secondaryLabel: cleanText(req.body?.secondaryLabel, 60) || modDef.subFlows.find((s) => s.id === subCategory)?.secondaryMetricLabel,
      rcaSummary: cleanText(req.body?.rcaSummary, 600) || undefined,
      documentRef: cleanText(req.body?.documentRef, 80) || envReportData?.receiptNumber || undefined,
      checklist: checklist.length > 0 ? checklist : undefined,
      ...(facilityTourData ? { facilityTourData } : {}),
      ...(tenantAuditData ? { tenantAuditData } : {}),
      ...(pcraData ? { pcraData } : {}),
      ...(inventoryData ? { inventoryData } : {}),
      ...(pestData ? { pestData } : {}),
      ...(waterData ? { waterData } : {}),
      ...(workEnvData ? { workEnvData } : {}),
      ...(kdmData ? { kdmData } : {}),
      ...(b3WasteData ? { b3WasteData } : {}),
      ...(envReportData ? { envReportData } : {}),
      notes: cleanText(req.body?.notes, 1200) || undefined,
      attachment,
      createdAt: nowIso,
      createdBy: user.name,
    };

    hseStore.records.unshift(record);

    let notification: RealtimeNotification | undefined;
    if (moduleId === 'ling_laporan_lingkungan') {
      const envData = resolveEnvReportData(record);
      const envRem = evaluateEnvReportReminder(record);
      const platformLabel = envData.platform === 'SIMPEL' ? 'SIMPEL KLHK' : 'SKL';
      notification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'record:created',
        title: `Pelaporan Lingkungan (${platformLabel}) — ${envRem.reminderState}`,
        message: `${record.code} (${envData.reportingPeriod}): ${record.title}${envData.receiptNumber ? ` · No. ${envData.receiptNumber}` : ''} · Batas ${envRem.dueDate} (${user.name}).`,
        severity:
          envRem.reminderState === 'Terlambat Submit'
            ? 'Tinggi'
            : envRem.reminderState === 'Segera Jatuh Tempo'
              ? 'Sedang'
              : 'Rendah',
        moduleId,
        recipients: [modDef.defaultVerifierUnit, 'Admin'],
        createdAt: nowIso,
        readBy: [],
      };
      hseStore.notifications.unshift(notification);
    } else if (status === 'Menunggu Verifikasi' || status === 'Perlu Tindak Lanjut' || status === 'Terlambat') {
      notification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'record:created',
        title: `${modDef.title} — ${status}`,
        message: `${record.code}: ${record.reportTitle || record.title} di ${record.location} (${user.name}).`,
        severity: riskLevel ?? 'Sedang',
        moduleId,
        recipients: [modDef.defaultVerifierUnit, 'Admin'],
        createdAt: nowIso,
        readBy: [user.id],
      };
      hseStore.notifications.unshift(notification);
    }

    saveStore(hseStore);
    broadcastEvent('record:created', { record, notification });
    res.status(201).json({ record, notification });
  });

  // Trigger a live reminder notification for an Environmental Report (SKL / SIMPEL)
  app.post('/api/env-reports/remind', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const recordId = cleanText(req.body?.recordId, 80);
    const record = hseStore.records.find(
      (r) => r.id === recordId && r.moduleId === 'ling_laporan_lingkungan'
    );
    if (!record) {
      res.status(404).json({ error: 'Arsip pelaporan lingkungan tidak ditemukan.' });
      return;
    }

    const envData = resolveEnvReportData(record);
    const rem = evaluateEnvReportReminder(record);
    const platformLabel = envData.platform === 'SIMPEL' ? 'SIMPEL KLHK' : 'SKL';
    const deltaText =
      rem.reminderState === 'Sudah di-Submit'
        ? `Status sudah di-submit${envData.receiptNumber ? ` (No. ${envData.receiptNumber})` : ''}.`
        : rem.daysDelta < 0
          ? `Terlambat ${Math.abs(rem.daysDelta)} hari dari batas waktu ${rem.dueDate}.`
          : `Batas submit ${rem.dueDate} (${rem.daysDelta} hari lagi).`;

    const notification: RealtimeNotification = {
      id: `notif-env-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'record:created',
      title: `Pengingat Pelaporan ${platformLabel} — ${rem.reminderState}`,
      message: `${record.code} (${envData.reportingPeriod}): ${record.title}. ${deltaText} Dikirim oleh ${user.name}.`,
      severity:
        rem.reminderState === 'Terlambat Submit'
          ? 'Tinggi'
          : rem.reminderState === 'Segera Jatuh Tempo'
            ? 'Sedang'
            : 'Rendah',
      moduleId: 'ling_laporan_lingkungan',
      recipients: ['FMSGA', 'Admin'],
      createdAt: new Date().toISOString(),
      readBy: [],
    };

    hseStore.notifications.unshift(notification);
    saveStore(hseStore);
    broadcastEvent('env-report:reminded', { recordId: record.id, notification });
    res.status(201).json({ notification });
  });

  // Verify or update status of an HSE record (Verifikator or Admin)
  app.patch('/api/records/:id/verify', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'VERIFIKATOR') {
      res.status(403).json({ error: 'Hanya Admin atau Verifikator yang dapat memperbarui verifikasi.' });
      return;
    }
    const record = hseStore.records.find((r) => r.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Data HSE tidak ditemukan.' });
      return;
    }

    const statusRaw = cleanText(req.body?.status, 40) as RecordStatus;
    if (!ALLOWED_STATUSES.has(statusRaw)) {
      res.status(400).json({ error: 'Status verifikasi tidak valid.' });
      return;
    }

    record.status = statusRaw;
    record.verifiedBy = user.unit ? `${user.name} (${user.unit})` : `${user.name} (Admin HSE)`;
    record.verifiedAt = new Date().toISOString();
    const note = cleanText(req.body?.verificationNote, 500);
    if (note) {
      record.verificationNote = note;
    }

    saveStore(hseStore);
    broadcastEvent('record:updated', { record });
    res.json({ record });
  });

  // === PROTEKSI KEBAKARAN — APAR INVENTARIS & KARTU PEMERIKSAAN 2026 ===
  const ALLOWED_APAR_FLOORS = new Set<string>(APAR_FLOORS_ORDER);
  const ALLOWED_APAR_MEDIA = new Set<string>(APAR_MEDIA_TYPES);
  const ALLOWED_APAR_MONTHS = new Set<string>(APAR_MONTHS);

  function normalizeAparFloor(raw: unknown): AparFloorGroup {
    const val = cleanText(raw, 40).toUpperCase();
    if (ALLOWED_APAR_FLOORS.has(val)) return val as AparFloorGroup;
    if (val.includes('BASEMENT') || val.includes('B1')) return 'BASEMENT';
    if (val.includes('BINAKARSA') && val.includes('15')) return 'BINAKARSA LT 15';
    if (val.includes('BINAKARSA')) return 'BINAKARSA LT 6';
    if (val.includes('AMBUL') || val.includes('SHUTTLE')) return 'AMBULANCE DAN SHUTTLE';
    if (val.includes('ROOF')) return 'ROOFTOP';
    const match = val.match(/LANTAI\s*([12356789])/);
    if (match) {
      const candidate = `LANTAI ${match[1]}` as AparFloorGroup;
      if (ALLOWED_APAR_FLOORS.has(candidate)) return candidate;
    }
    return 'LANTAI 1';
  }

  function normalizeAparMedia(raw: unknown): AparMediaType {
    const val = cleanText(raw, 30).toUpperCase();
    if (ALLOWED_APAR_MEDIA.has(val)) return val as AparMediaType;
    if (val.includes('CO2') || val.includes('CO 2')) return 'CO2';
    if (val.includes('WATER') || val.includes('SPRAY')) return 'WATER SPRAY';
    return 'POWDER';
  }

  function normalizeAparCheck(raw: unknown): AparCheckStatus {
    const val = cleanText(raw, 10).toUpperCase();
    if (val === 'B' || val === 'BAIK') return 'B';
    if (val === 'R' || val === 'RUSAK') return 'R';
    if (val === 'T/A' || val === 'TA' || val === 'TIDAK ADA') return 'T/A';
    return '';
  }

  app.post('/api/apar', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const posisi = cleanText(req.body?.posisi, 120).toUpperCase();
    if (!nomor || !posisi) {
      res.status(400).json({ error: 'Nomor APAR dan Posisi/Lokasi wajib diisi.' });
      return;
    }
    const list = (hseStore.aparUnits ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor APAR ${nomor} sudah terdaftar.` });
      return;
    }
    const lantai = normalizeAparFloor(req.body?.lantai);
    const jenis = normalizeAparMedia(req.body?.jenis);
    const rawKap = Number(String(req.body?.kapasitasKg ?? '3').replace(',', '.'));
    const kapasitasKg = Number.isFinite(rawKap) && rawKap > 0 ? Math.min(100, rawKap) : 3;

    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
    const unit: AparUnit = {
      id: `apar-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      nomor,
      lantai,
      posisi,
      jenis,
      kapasitasKg,
      refillDate: cleanText(req.body?.refillDate, 30) || '27/02/2026',
      expDate: cleanText(req.body?.expDate, 30) || '27-Feb-28',
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      keterangan: cleanText(req.body?.keterangan, 300),
      year: 2026,
      inspections: {},
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    refreshAparExpiryNotifications(true);
    broadcastEvent('apar:created', { unit });
    res.status(201).json({ unit, notifications: hseStore.notifications });
  });

  app.patch('/api/apar/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.aparUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit APAR tidak ditemukan.' });
      return;
    }
    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) unit.nomor = nextNomor;
    }
    if (req.body?.posisi !== undefined) {
      const nextPos = cleanText(req.body.posisi, 120).toUpperCase();
      if (nextPos) unit.posisi = nextPos;
    }
    if (req.body?.lantai !== undefined) unit.lantai = normalizeAparFloor(req.body.lantai);
    if (req.body?.jenis !== undefined) unit.jenis = normalizeAparMedia(req.body.jenis);
    if (req.body?.kapasitasKg !== undefined) {
      const kap = Number(String(req.body.kapasitasKg).replace(',', '.'));
      if (Number.isFinite(kap) && kap > 0) unit.kapasitasKg = Math.min(100, kap);
    }
    if (req.body?.refillDate !== undefined) unit.refillDate = cleanText(req.body.refillDate, 30);
    if (req.body?.expDate !== undefined) unit.expDate = cleanText(req.body.expDate, 30);
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300);
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    refreshAparExpiryNotifications(true);
    broadcastEvent('apar:updated', { unit });
    res.json({ unit, notifications: hseStore.notifications });
  });

  app.patch('/api/apar/:id/inspection', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.aparUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit APAR tidak ditemukan.' });
      return;
    }

    const monthRaw = cleanText(req.body?.month, 10);
    if (!ALLOWED_APAR_MONTHS.has(monthRaw)) {
      res.status(400).json({ error: 'Bulan inspeksi tidak valid (Jan–Des).' });
      return;
    }
    const month = monthRaw as AparMonthKey;
    const nowIso = new Date().toISOString();

    const inspectorName = cleanText(req.body?.inspectorName, 120) || cleanText(req.body?.paraf, 120) || req.user!.name;

    let signatureDataUrl: string | undefined;
    if (typeof req.body?.signatureDataUrl === 'string' && req.body.signatureDataUrl.trim()) {
      const sigRaw = req.body.signatureDataUrl.trim();
      if (sigRaw.length <= 450_000 && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(sigRaw)) {
        signatureDataUrl = sigRaw;
      } else {
        res.status(400).json({ error: 'Format tanda tangan digital tidak valid atau terlalu besar.' });
        return;
      }
    }

    let evidencePhotoUrl: string | undefined;
    if (typeof req.body?.evidencePhotoUrl === 'string' && req.body.evidencePhotoUrl.trim()) {
      const photoRaw = req.body.evidencePhotoUrl.trim();
      if (photoRaw.length <= 2_200_000 && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(photoRaw)) {
        evidencePhotoUrl = photoRaw;
      } else {
        res.status(400).json({ error: 'Format foto bukti pemeriksaan tidak valid atau ukuran melebihi batas (maks. 1,5 MB).' });
        return;
      }
    }

    const evidencePhotoName = cleanText(req.body?.evidencePhotoName, 120) || undefined;

    const inspection: AparMonthlyInspection = {
      tanggalInspeksi: cleanText(req.body?.tanggalInspeksi, 24) || new Date().toLocaleDateString('id-ID'),
      pinPengaman: normalizeAparCheck(req.body?.pinPengaman),
      valve: normalizeAparCheck(req.body?.valve),
      handle: normalizeAparCheck(req.body?.handle),
      pressure: normalizeAparCheck(req.body?.pressure),
      tabung: normalizeAparCheck(req.body?.tabung),
      hose: normalizeAparCheck(req.body?.hose),
      nozzle: normalizeAparCheck(req.body?.nozzle),
      roda: normalizeAparCheck(req.body?.roda),
      paraf: inspectorName,
      inspectorName,
      signatureDataUrl,
      evidencePhotoUrl,
      evidencePhotoName,
      catatan: cleanText(req.body?.catatan, 300) || undefined,
      updatedAt: nowIso,
    };

    unit.inspections = { ...(unit.inspections ?? {}), [month]: inspection };
    if (inspection.catatan) {
      unit.keterangan = inspection.catatan;
    }
    unit.updatedAt = nowIso;

    saveStore(hseStore);
    broadcastEvent('apar:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/apar/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.aparUnits ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit APAR tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    refreshAparExpiryNotifications(true);
    broadcastEvent('apar:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id, notifications: hseStore.notifications });
  });

  app.post('/api/apar/import', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = Array.isArray(req.body?.units) ? req.body.units : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris APAR valid untuk diimpor.' });
      return;
    }
    const list = (hseStore.aparUnits ??= []);
    const imported: AparUnit[] = [];
    const nowIso = new Date().toISOString();

    for (const raw of rows.slice(0, 250)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const nomor = cleanText(obj.nomor, 40).toUpperCase();
      const posisi = cleanText(obj.posisi, 120).toUpperCase();
      if (!nomor || !posisi) continue;
      if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) continue;

      const lantai = normalizeAparFloor(obj.lantai);
      const jenis = normalizeAparMedia(obj.jenis);
      const rawKap = Number(String(obj.kapasitasKg ?? '3').replace(',', '.'));
      const kapasitasKg = Number.isFinite(rawKap) && rawKap > 0 ? Math.min(100, rawKap) : 3;
      const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;

      const unit: AparUnit = {
        id: `apar-imp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        no: nextNo,
        nomor,
        lantai,
        posisi,
        jenis,
        kapasitasKg,
        refillDate: cleanText(obj.refillDate, 30) || '27/02/2026',
        expDate: cleanText(obj.expDate, 30) || '27-Feb-28',
        pic: cleanText(obj.pic, 80) || 'Dedi Handoko',
        keterangan: cleanText(obj.keterangan, 300),
        year: 2026,
        inspections: {},
        updatedAt: nowIso,
      };
      list.push(unit);
      imported.push(unit);
    }

    if (imported.length === 0) {
      res.status(400).json({ error: 'Semua nomor APAR sudah ada atau kolom Excel belum sesuai format inventaris APAR.' });
      return;
    }

    saveStore(hseStore);
    refreshAparExpiryNotifications(true);
    broadcastEvent('apar:imported', { units: imported });
    res.status(201).json({ importedCount: imported.length, units: imported, notifications: hseStore.notifications });
  });

  // === PROTEKSI KEBAKARAN — APAR CADANGAN (GRACIA / GWT BASEMEN) ===
  const ALLOWED_SPARE_CONDITIONS = new Set<string>(APAR_SPARE_CONDITIONS);

  function normalizeSpareCondition(raw: unknown): AparSpareCondition {
    const val = cleanText(raw, 30).toUpperCase();
    if (ALLOWED_SPARE_CONDITIONS.has(val)) return val as AparSpareCondition;
    if (val.includes('RUSAK') || val.includes('KOSONG') || val.includes('DEFECT')) return 'RUSAK';
    return 'ISI';
  }

  app.post('/api/apar-spare', requireAuth, (req: AuthedRequest, res: Response) => {
    const posisi = cleanText(req.body?.posisi, 120).toUpperCase() || 'GWT BASEMEN';
    const jenis = normalizeAparMedia(req.body?.jenis);
    const kapasitasKg = Number(String(req.body?.kapasitasKg ?? '3').replace(',', '.')) || 3;
    const expDate = cleanText(req.body?.expDate, 40) || '27-Feb-28';
    const jumlah = Math.max(1, Math.round(Number(req.body?.jumlah ?? 1) || 1));
    const keterangan = normalizeSpareCondition(req.body?.keterangan);

    const list = (hseStore.aparSpareUnits ??= []);
    const nextNo = list.reduce((max, e) => Math.max(max, e.no), 0) + 1;
    const entry: AparSpareEntry = {
      id: `apar-spare-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      posisi,
      jenis,
      kapasitasKg,
      expDate,
      jumlah,
      keterangan,
      updatedAt: new Date().toISOString(),
    };
    list.push(entry);
    saveStore(hseStore);
    broadcastEvent('apar_spare:created', { entry });
    res.status(201).json({ entry });
  });

  app.patch('/api/apar-spare/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.aparSpareUnits ??= []);
    const entry = list.find((e) => e.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Data APAR cadangan tidak ditemukan.' });
      return;
    }
    if (req.body?.posisi !== undefined) {
      const nextPosisi = cleanText(req.body.posisi, 120).toUpperCase();
      if (nextPosisi) entry.posisi = nextPosisi;
    }
    if (req.body?.jenis !== undefined) {
      entry.jenis = normalizeAparMedia(req.body.jenis);
    }
    if (req.body?.kapasitasKg !== undefined) {
      const kap = Number(String(req.body.kapasitasKg).replace(',', '.'));
      if (Number.isFinite(kap) && kap > 0) entry.kapasitasKg = kap;
    }
    if (req.body?.expDate !== undefined) {
      entry.expDate = cleanText(req.body.expDate, 40) || entry.expDate;
    }
    if (req.body?.jumlah !== undefined) {
      const jml = Math.round(Number(req.body.jumlah));
      if (Number.isFinite(jml) && jml >= 0) entry.jumlah = jml;
    }
    if (req.body?.keterangan !== undefined) {
      entry.keterangan = normalizeSpareCondition(req.body.keterangan);
    }
    entry.updatedAt = new Date().toISOString();
    saveStore(hseStore);
    broadcastEvent('apar_spare:updated', { entry });
    res.json({ entry });
  });

  app.delete('/api/apar-spare/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.aparSpareUnits ??= []);
    const idx = list.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data APAR cadangan tidak ditemukan.' });
      return;
    }
    list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('apar_spare:deleted', { id: req.params.id });
    res.json({ ok: true });
  });

  // === PROTEKSI KEBAKARAN — HYDRANT INDOOR & OUTDOOR INVENTARIS & CHECKLIST 2026 ===
  const ALLOWED_HYDRANT_TYPES = new Set<string>(HYDRANT_BOX_TYPES);
  const ALLOWED_HYDRANT_FLOORS = new Set<string>(HYDRANT_FLOORS_ORDER);

  function normalizeHydrantFloor(raw: unknown): HydrantFloorGroup {
    const val = cleanText(raw, 40).toUpperCase();
    if (ALLOWED_HYDRANT_FLOORS.has(val)) return val as HydrantFloorGroup;
    if (val.includes('ROOF') || val.includes('ATAP')) return 'ROOFTOP';
    if (val.includes('BASEM') || val.includes('B1') || val.includes('B2')) return 'BASEMENT';
    if (val.includes('OUTDOOR') || val.includes('HALAMAN')) return 'LANTAI 1';
    const match = val.match(/LANTAI\s*([12356789])/);
    if (match) {
      const candidate = `LANTAI ${match[1]}` as HydrantFloorGroup;
      if (ALLOWED_HYDRANT_FLOORS.has(candidate)) return candidate;
    }
    return 'LANTAI 1';
  }

  function normalizeHydrantBoxType(raw: unknown): HydrantBoxType {
    const val = cleanText(raw, 40).toUpperCase();
    if (ALLOWED_HYDRANT_TYPES.has(val)) return val as HydrantBoxType;
    if (val.includes('OUTDOOR') || val.includes('PILLAR') || val.includes('PILAR')) return 'HYDRANT OUTDOOR';
    return 'HYDRANT INDOOR';
  }

  function normalizeHydrantCheck(raw: unknown): AparCheckStatus {
    const val = cleanText(raw, 16).toUpperCase();
    if (val === 'B' || val === 'BAIK' || val === '✓' || val === 'V' || val === 'OK') return 'B';
    if (val === 'R' || val === 'RUSAK' || val === 'X') return 'R';
    if (val === 'T/A' || val === 'TA' || val === 'TIDAK ADA') return 'T/A';
    return '';
  }

  app.post('/api/hydrant', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const lokasi = cleanText(req.body?.lokasi, 140).toUpperCase();
    if (!nomor || !lokasi) {
      res.status(400).json({ error: 'Nomor Hydrant dan Lokasi wajib diisi.' });
      return;
    }
    const list = (hseStore.hydrantUnits ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor Hydrant ${nomor} sudah terdaftar.` });
      return;
    }

    const lantai = normalizeHydrantFloor(req.body?.lantai);
    const tipeBox = normalizeHydrantBoxType(req.body?.tipeBox);
    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;

    const unit: HydrantUnit = {
      id: `hyd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      nomor,
      lantai,
      lokasi,
      departemen: cleanText(req.body?.departemen, 80) || HYDRANT_DEFAULT_DEPARTMENT,
      tipeBox,
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      documentCode: cleanText(req.body?.documentCode, 50) || HYDRANT_DOCUMENT_CODE,
      keterangan: cleanText(req.body?.keterangan, 300),
      year: 2026,
      inspections: {},
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    broadcastEvent('hydrant:created', { unit });
    res.status(201).json({ unit });
  });

  app.patch('/api/hydrant/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.hydrantUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Hydrant tidak ditemukan.' });
      return;
    }
    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) unit.nomor = nextNomor;
    }
    if (req.body?.lokasi !== undefined) {
      const nextLoc = cleanText(req.body.lokasi, 140).toUpperCase();
      if (nextLoc) unit.lokasi = nextLoc;
    }
    if (req.body?.lantai !== undefined) unit.lantai = normalizeHydrantFloor(req.body.lantai);
    if (req.body?.departemen !== undefined) {
      unit.departemen = cleanText(req.body.departemen, 80) || HYDRANT_DEFAULT_DEPARTMENT;
    }
    if (req.body?.tipeBox !== undefined) unit.tipeBox = normalizeHydrantBoxType(req.body.tipeBox);
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.documentCode !== undefined) {
      unit.documentCode = cleanText(req.body.documentCode, 50) || HYDRANT_DOCUMENT_CODE;
    }
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300);
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('hydrant:updated', { unit });
    res.json({ unit });
  });

  app.patch('/api/hydrant/:id/inspection', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.hydrantUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Hydrant tidak ditemukan.' });
      return;
    }

    const monthRaw = cleanText(req.body?.month, 10);
    if (!ALLOWED_APAR_MONTHS.has(monthRaw)) {
      res.status(400).json({ error: 'Bulan inspeksi tidak valid (Jan–Des).' });
      return;
    }
    const month = monthRaw as AparMonthKey;
    const nowIso = new Date().toISOString();

    const inspectorName = cleanText(req.body?.inspectorName, 120) || cleanText(req.body?.paraf, 120) || req.user!.name;

    let signatureDataUrl: string | undefined;
    if (typeof req.body?.signatureDataUrl === 'string' && req.body.signatureDataUrl.trim()) {
      const sigRaw = req.body.signatureDataUrl.trim();
      if (sigRaw.length <= 450_000 && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(sigRaw)) {
        signatureDataUrl = sigRaw;
      } else {
        res.status(400).json({ error: 'Format tanda tangan digital tidak valid atau terlalu besar.' });
        return;
      }
    }

    let evidencePhotoUrl: string | undefined;
    if (typeof req.body?.evidencePhotoUrl === 'string' && req.body.evidencePhotoUrl.trim()) {
      const photoRaw = req.body.evidencePhotoUrl.trim();
      if (photoRaw.length <= 2_200_000 && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(photoRaw)) {
        evidencePhotoUrl = photoRaw;
      } else {
        res.status(400).json({ error: 'Format foto bukti pemeriksaan tidak valid atau ukuran melebihi batas (maks. 1,5 MB).' });
        return;
      }
    }

    const evidencePhotoName = cleanText(req.body?.evidencePhotoName, 120) || undefined;

    const inspection: HydrantMonthlyInspection = {
      tanggalInspeksi: cleanText(req.body?.tanggalInspeksi, 24) || new Date().toLocaleDateString('id-ID'),
      itemNormal: normalizeHydrantCheck(req.body?.itemNormal),
      lampuIndikator: normalizeHydrantCheck(req.body?.lampuIndikator),
      pullPushButton: normalizeHydrantCheck(req.body?.pullPushButton),
      phoneJack: normalizeHydrantCheck(req.body?.phoneJack),
      hornSirene: normalizeHydrantCheck(req.body?.hornSirene),
      hoseSelang: normalizeHydrantCheck(req.body?.hoseSelang),
      nozzle: normalizeHydrantCheck(req.body?.nozzle),
      valve: normalizeHydrantCheck(req.body?.valve),
      paraf: inspectorName,
      inspectorName,
      signatureDataUrl,
      evidencePhotoUrl,
      evidencePhotoName,
      catatan: cleanText(req.body?.catatan, 300) || undefined,
      updatedAt: nowIso,
    };

    unit.inspections = { ...(unit.inspections ?? {}), [month]: inspection };
    if (inspection.catatan) {
      unit.keterangan = inspection.catatan;
    }
    unit.updatedAt = nowIso;

    saveStore(hseStore);
    broadcastEvent('hydrant:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/hydrant/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.hydrantUnits ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit Hydrant tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('hydrant:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  app.post('/api/hydrant/import', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = Array.isArray(req.body?.units) ? req.body.units : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris Hydrant valid untuk diimpor.' });
      return;
    }
    const list = (hseStore.hydrantUnits ??= []);
    const imported: HydrantUnit[] = [];
    const nowIso = new Date().toISOString();

    for (const raw of rows.slice(0, 250)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const nomor = cleanText(obj.nomor, 40).toUpperCase();
      const lokasi = cleanText(obj.lokasi, 140).toUpperCase();
      if (!nomor || !lokasi) continue;
      if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) continue;

      const lantai = normalizeHydrantFloor(obj.lantai);
      const tipeBox = normalizeHydrantBoxType(obj.tipeBox);
      const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;

      const unit: HydrantUnit = {
        id: `hyd-imp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        no: nextNo,
        nomor,
        lantai,
        lokasi,
        departemen: cleanText(obj.departemen, 80) || HYDRANT_DEFAULT_DEPARTMENT,
        tipeBox,
        pic: cleanText(obj.pic, 80) || 'Dedi Handoko',
        documentCode: cleanText(obj.documentCode, 50) || HYDRANT_DOCUMENT_CODE,
        keterangan: cleanText(obj.keterangan, 300),
        year: 2026,
        inspections: {},
        updatedAt: nowIso,
      };
      list.push(unit);
      imported.push(unit);
    }

    if (imported.length === 0) {
      res.status(400).json({ error: 'Semua nomor Hydrant sudah ada atau kolom Excel belum sesuai format inventaris Hydrant.' });
      return;
    }

    saveStore(hseStore);
    broadcastEvent('hydrant:imported', { units: imported });
    res.status(201).json({ importedCount: imported.length, units: imported });
  });

  // === INVENTARIS APAR SUMATO (TANPA KARTU PEMERIKSAAN / CHECKLIST) ===
  function normalizeSumatoFloor(raw: unknown): SumatoFloorGroup {
    const val = cleanText(raw, 40).toUpperCase();
    const exact = SUMATO_FLOORS_ORDER.find((f) => f === val);
    if (exact) return exact;
    if (val.includes('BASEMENT') || val === 'B' || val === 'B1' || val === 'B2') return 'BASEMENT';
    if (val.includes('10') || val.includes('LT 10') || val.includes('LT. 10')) return 'LANTAI 10';
    if (val.includes('ROOF')) return 'ROOFTOP';
    for (const num of ['9', '8', '7', '6', '5', '3', '2', '1']) {
      if (val.includes(`LANTAI ${num}`) || val.includes(`LT ${num}`) || val.includes(`LT.${num}`) || val === `L${num}`) {
        return `LANTAI ${num}` as SumatoFloorGroup;
      }
    }
    return 'BASEMENT';
  }

  function parseSumatoCapacity(raw: unknown): number {
    const cleaned = String(raw ?? '').trim().replace(',', '.');
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) return SUMATO_DEFAULT_CAPACITY_KG;
    return Math.min(100, Math.round(num * 100) / 100);
  }

  app.post('/api/sumato', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const posisi = cleanText(req.body?.posisi, 160).toUpperCase();
    if (!nomor || !posisi) {
      res.status(400).json({ error: 'Nomor dan Posisi APAR Sumato wajib diisi.' });
      return;
    }

    const list = (hseStore.sumatoUnits ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor APAR Sumato "${nomor}" sudah terdaftar.` });
      return;
    }

    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
    const unit: SumatoUnit = {
      id: `sumato-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      nomor,
      lantai: normalizeSumatoFloor(req.body?.lantai),
      posisi,
      namaApar: cleanText(req.body?.namaApar, 40).toUpperCase() || SUMATO_DEFAULT_MODEL,
      jenis: cleanText(req.body?.jenis, 40).toUpperCase() || SUMATO_DEFAULT_TYPE,
      kapasitasKg: parseSumatoCapacity(req.body?.kapasitasKg),
      expDate: cleanText(req.body?.expDate, 32) || SUMATO_DEFAULT_EXP_DATE,
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      keterangan: cleanText(req.body?.keterangan, 300),
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    broadcastEvent('sumato:created', { unit });
    res.status(201).json({ unit });
  });

  app.patch('/api/sumato/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.sumatoUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit APAR Sumato tidak ditemukan.' });
      return;
    }
    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) {
        const dup = list.find((u) => u.id !== unit.id && u.nomor.toLowerCase() === nextNomor.toLowerCase());
        if (dup) {
          res.status(409).json({ error: `Nomor APAR Sumato "${nextNomor}" sudah dipakai unit lain.` });
          return;
        }
        unit.nomor = nextNomor;
      }
    }
    if (req.body?.posisi !== undefined) {
      const nextPos = cleanText(req.body.posisi, 160).toUpperCase();
      if (nextPos) unit.posisi = nextPos;
    }
    if (req.body?.lantai !== undefined) unit.lantai = normalizeSumatoFloor(req.body.lantai);
    if (req.body?.namaApar !== undefined) {
      unit.namaApar = cleanText(req.body.namaApar, 40).toUpperCase() || SUMATO_DEFAULT_MODEL;
    }
    if (req.body?.jenis !== undefined) {
      unit.jenis = cleanText(req.body.jenis, 40).toUpperCase() || SUMATO_DEFAULT_TYPE;
    }
    if (req.body?.kapasitasKg !== undefined) unit.kapasitasKg = parseSumatoCapacity(req.body.kapasitasKg);
    if (req.body?.expDate !== undefined) {
      unit.expDate = cleanText(req.body.expDate, 32) || SUMATO_DEFAULT_EXP_DATE;
    }
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300);
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('sumato:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/sumato/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.sumatoUnits ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit APAR Sumato tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('sumato:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  app.post('/api/sumato/import', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = Array.isArray(req.body?.units) ? req.body.units : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris APAR Sumato valid untuk diimpor.' });
      return;
    }
    const list = (hseStore.sumatoUnits ??= []);
    const imported: SumatoUnit[] = [];
    const nowIso = new Date().toISOString();

    for (const raw of rows.slice(0, 300)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const nomor = cleanText(obj.nomor, 40).toUpperCase();
      const posisi = cleanText(obj.posisi, 160).toUpperCase();
      if (!nomor || !posisi) continue;
      if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) continue;

      const rawJenis = cleanText(obj.jenis, 40).toUpperCase();
      const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
      const unit: SumatoUnit = {
        id: `sumato-imp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        no: nextNo,
        nomor,
        lantai: normalizeSumatoFloor(obj.lantai),
        posisi,
        namaApar: cleanText(obj.namaApar, 40).toUpperCase() || SUMATO_DEFAULT_MODEL,
        jenis: !rawJenis || rawJenis === 'SUMATO' ? SUMATO_DEFAULT_TYPE : rawJenis,
        kapasitasKg: parseSumatoCapacity(obj.kapasitasKg),
        expDate: cleanText(obj.expDate, 32) || SUMATO_DEFAULT_EXP_DATE,
        pic: cleanText(obj.pic, 80) || 'Dedi Handoko',
        keterangan: cleanText(obj.keterangan, 300),
        updatedAt: nowIso,
      };
      list.push(unit);
      imported.push(unit);
    }

    if (imported.length === 0) {
      res.status(400).json({
        error: 'Semua nomor APAR Sumato sudah ada atau kolom Excel belum sesuai format inventaris APAR Sumato.',
      });
      return;
    }

    saveStore(hseStore);
    broadcastEvent('sumato:imported', { units: imported });
    res.status(201).json({ importedCount: imported.length, units: imported });
  });

  // === KOTAK K3 — DATA INVENTARIS PERALATAN TANGGAP DARURAT MHKN ===
  function normalizeKotakK3Floor(raw: unknown): KotakK3FloorGroup {
    const val = cleanText(raw, 40).toUpperCase();
    const matched = KOTAK_K3_FLOORS_ORDER.find((f) => f === val);
    if (matched) return matched;
    if (val.includes('BASEMEN') || val.includes('BASEMENT')) return 'BASEMENT';
    if (val.includes('BINAKARSA') && val.includes('15')) return 'BINAKARSA LT 15';
    if (val.includes('BINAKARSA')) return 'BINAKARSA LT 6';
    if (val.includes('10')) return 'LANTAI 10';
    for (const num of ['9', '8', '7', '6', '5', '3', '2', '1']) {
      if (val.includes(`LANTAI ${num}`) || val.includes(`LT ${num}`) || val.includes(`LT.${num}`)) {
        return `LANTAI ${num}` as KotakK3FloorGroup;
      }
    }
    return 'BASEMENT';
  }

  function normalizeKotakK3BoxType(raw: unknown): KotakK3BoxType {
    const val = cleanText(raw, 40).toUpperCase();
    const matched = KOTAK_K3_BOX_TYPES.find((t) => t === val);
    if (matched) return matched;
    if (val.includes('CENTRAL')) return 'BOX K3 CENTRAL';
    return 'BOX K3';
  }

  function normalizeKotakK3Condition(raw: unknown): KotakK3ItemCondition {
    const val = cleanText(raw, 20).toUpperCase();
    const matched = KOTAK_K3_ITEM_CONDITIONS.find((c) => c === val);
    return matched ?? 'BAIK';
  }

  function normalizeKotakK3Items(raw: unknown, boxIdPrefix: string): KotakK3EquipmentItem[] {
    if (!Array.isArray(raw)) return [];
    const result: KotakK3EquipmentItem[] = [];
    for (const entry of raw.slice(0, 60)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const jenisAlat = cleanText(obj.jenisAlat, 120).toUpperCase();
      if (!jenisAlat) continue;
      const qtyRaw = Number(obj.jumlah);
      const jumlah = Number.isFinite(qtyRaw) ? Math.max(0, Math.min(999, Math.round(qtyRaw))) : 0;
      const rawCond = normalizeKotakK3Condition(obj.keterangan);
      const keterangan: KotakK3ItemCondition = jumlah === 0 ? 'KOSONG' : rawCond;
      const id = cleanText(obj.id, 80) || `${boxIdPrefix}-item-${result.length + 1}-${crypto.randomBytes(2).toString('hex')}`;
      result.push({ id, jenisAlat, keterangan, jumlah });
    }
    return result;
  }

  app.post('/api/kotak-k3', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const posisi = cleanText(req.body?.posisi, 160).toUpperCase();
    if (!nomor || !posisi) {
      res.status(400).json({ error: 'Nomor Kotak K3 dan Posisi wajib diisi.' });
      return;
    }

    const list = (hseStore.kotakK3Units ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor Kotak K3 "${nomor}" sudah terdaftar.` });
      return;
    }

    const boxId = `kk3-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const parsedItems = normalizeKotakK3Items(req.body?.items, boxId);
    const items = parsedItems.length > 0 ? parsedItems : createStandardKotakK3Items(boxId);

    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
    const unit: KotakK3Unit = {
      id: boxId,
      no: nextNo,
      nomor,
      lantai: normalizeKotakK3Floor(req.body?.lantai),
      posisi,
      jenisBox: normalizeKotakK3BoxType(req.body?.jenisBox),
      items,
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      keterangan: cleanText(req.body?.keterangan, 300),
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    broadcastEvent('kotak_k3:created', { unit });
    res.status(201).json({ unit });
  });

  app.patch('/api/kotak-k3/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakK3Units ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Kotak K3 tidak ditemukan.' });
      return;
    }

    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) {
        const dup = list.some(
          (u) => u.id !== unit.id && u.nomor.toLowerCase() === nextNomor.toLowerCase()
        );
        if (dup) {
          res.status(409).json({ error: `Nomor Kotak K3 "${nextNomor}" sudah dipakai unit lain.` });
          return;
        }
        unit.nomor = nextNomor;
      }
    }
    if (req.body?.posisi !== undefined) {
      const nextPos = cleanText(req.body.posisi, 160).toUpperCase();
      if (nextPos) unit.posisi = nextPos;
    }
    if (req.body?.lantai !== undefined) unit.lantai = normalizeKotakK3Floor(req.body.lantai);
    if (req.body?.jenisBox !== undefined) unit.jenisBox = normalizeKotakK3BoxType(req.body.jenisBox);
    if (req.body?.items !== undefined) {
      const items = normalizeKotakK3Items(req.body.items, unit.id);
      if (items.length === 0) {
        res.status(400).json({ error: 'Minimal 1 item jenis alat wajib diisi pada Kotak K3.' });
        return;
      }
      unit.items = items;
    }
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300);
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('kotak_k3:updated', { unit });
    res.json({ unit });
  });

  app.patch('/api/kotak-k3/:id/inspection', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakK3Units ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Kotak K3 tidak ditemukan.' });
      return;
    }

    const monthRaw = cleanText(req.body?.month, 8) as AparMonthKey;
    if (!APAR_MONTHS.includes(monthRaw)) {
      res.status(400).json({ error: 'Bulan pemeriksaan tidak valid.' });
      return;
    }

    const rawChecks = req.body?.itemChecks && typeof req.body.itemChecks === 'object'
      ? (req.body.itemChecks as Record<string, unknown>)
      : {};
    const itemChecks: Record<string, KotakK3CheckMark> = {};
    for (const def of KOTAK_K3_STANDARD_EQUIPMENT_LIST) {
      const val = cleanText(rawChecks[def.key], 8).toUpperCase();
      itemChecks[def.key] = val === 'B' || val === 'R' || val === 'T/A' ? (val as KotakK3CheckMark) : '';
    }

    const prev = unit.inspections?.[monthRaw];
    const sigPng =
      req.body?.signatureDataUrl === '' || req.body?.signatureDataUrl === null
        ? undefined
        : sanitizeDigitalSignaturePng(req.body?.signatureDataUrl) ?? prev?.signatureDataUrl;

    const entry: KotakK3MonthlyInspection = {
      tanggalInspeksi: cleanText(req.body?.tanggalInspeksi, 24) || new Date().toISOString().slice(0, 10),
      itemChecks,
      paraf: cleanText(req.body?.paraf, 40) || req.user?.name || 'Petugas K3',
      inspectorName: cleanText(req.body?.inspectorName, 120) || req.user?.name || 'Petugas K3',
      signatureDataUrl: sigPng,
      catatan: cleanText(req.body?.catatan, 600) || undefined,
      updatedAt: new Date().toISOString(),
    };

    const rawYear = Number(req.body?.year);
    if (Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= 2100) {
      unit.year = Math.round(rawYear);
    } else if (!unit.year) {
      unit.year = new Date().getFullYear();
    }

    unit.inspections = { ...(unit.inspections || {}), [monthRaw]: entry };
    unit.updatedAt = new Date().toISOString();
    saveStore(hseStore);
    broadcastEvent('kotak_k3:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/kotak-k3/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakK3Units ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit Kotak K3 tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('kotak_k3:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  // === KESELAMATAN KERJA — KOTAK P3K TYPE A (INVENTARIS + CEKLIS BARCODE QR) ===
  app.post('/api/kotak-p3k', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const lokasi = cleanText(req.body?.lokasi, 160);
    if (!nomor || !lokasi) {
      res.status(400).json({ error: 'Nomor Kotak P3K dan Lokasi wajib diisi.' });
      return;
    }

    const list = (hseStore.kotakP3kUnits ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor Kotak P3K "${nomor}" sudah terdaftar.` });
      return;
    }

    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
    const unit: KotakP3kUnit = {
      id: `p3k-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      nomor,
      tipeKotak: 'TYPE A',
      lantai: cleanText(req.body?.lantai, 40).toUpperCase() || 'LANTAI 1',
      lokasi,
      unitRuangan: cleanText(req.body?.unitRuangan, 100) || lokasi,
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      year: Number.isFinite(Number(req.body?.year)) ? Math.round(Number(req.body.year)) : new Date().getFullYear(),
      inspections: {},
      keterangan: cleanText(req.body?.keterangan, 300) || undefined,
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    broadcastEvent('kotak_p3k:created', { unit });
    res.status(201).json({ unit });
  });

  app.patch('/api/kotak-p3k/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakP3kUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Kotak P3K tidak ditemukan.' });
      return;
    }
    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) {
        if (list.some((u) => u.id !== unit.id && u.nomor.toLowerCase() === nextNomor.toLowerCase())) {
          res.status(409).json({ error: `Nomor Kotak P3K "${nextNomor}" sudah dipakai unit lain.` });
          return;
        }
        unit.nomor = nextNomor;
      }
    }
    if (req.body?.lantai !== undefined) unit.lantai = cleanText(req.body.lantai, 40).toUpperCase() || unit.lantai;
    if (req.body?.lokasi !== undefined) unit.lokasi = cleanText(req.body.lokasi, 160) || unit.lokasi;
    if (req.body?.unitRuangan !== undefined) unit.unitRuangan = cleanText(req.body.unitRuangan, 100) || unit.unitRuangan;
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300) || undefined;
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('kotak_p3k:updated', { unit });
    res.json({ unit });
  });

  app.patch('/api/kotak-p3k/:id/inspection', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakP3kUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Kotak P3K tidak ditemukan.' });
      return;
    }

    const monthRaw = cleanText(req.body?.month, 8) as AparMonthKey;
    if (!APAR_MONTHS.includes(monthRaw)) {
      res.status(400).json({ error: 'Bulan pemeriksaan tidak valid.' });
      return;
    }

    const rawChecks = req.body?.itemChecks && typeof req.body.itemChecks === 'object'
      ? (req.body.itemChecks as Record<string, unknown>)
      : {};
    const itemChecks: Record<string, KotakP3kCheckMark> = {};
    for (const def of KOTAK_P3K_TYPE_A_ITEMS) {
      const val = cleanText(rawChecks[def.key], 4).toUpperCase();
      itemChecks[def.key] = val === 'V' || val === 'X' ? (val as KotakP3kCheckMark) : '';
    }

    const rawNotes = req.body?.itemNotes && typeof req.body.itemNotes === 'object'
      ? (req.body.itemNotes as Record<string, unknown>)
      : {};
    const itemNotes: Record<string, string> = {};
    for (const def of KOTAK_P3K_TYPE_A_ITEMS) {
      const noteText = cleanText(rawNotes[def.key], 180);
      if (noteText) itemNotes[def.key] = noteText;
    }

    const closedRaw = cleanText(req.body?.kotakTertutup, 10);
    const kotakTertutup: 'Ya' | 'Tidak' | '' =
      closedRaw === 'Ya' || closedRaw === 'Tidak' ? closedRaw : '';

    const prev = unit.inspections?.[monthRaw];
    const sigPng =
      req.body?.signatureDataUrl === '' || req.body?.signatureDataUrl === null
        ? undefined
        : sanitizeDigitalSignaturePng(req.body?.signatureDataUrl) ?? prev?.signatureDataUrl;

    const entry: KotakP3kMonthlyInspection = {
      tanggalDiperiksa: cleanText(req.body?.tanggalDiperiksa, 24) || new Date().toISOString().slice(0, 10),
      itemChecks,
      itemNotes: Object.keys(itemNotes).length > 0 ? itemNotes : undefined,
      kotakTertutup,
      pemeriksaName: cleanText(req.body?.pemeriksaName, 120) || req.user?.name || 'Petugas HSE',
      signatureDataUrl: sigPng,
      catatan: cleanText(req.body?.catatan, 600) || undefined,
      updatedAt: new Date().toISOString(),
    };

    const rawYear = Number(req.body?.year);
    if (Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= 2100) {
      unit.year = Math.round(rawYear);
    }
    unit.inspections = { ...(unit.inspections || {}), [monthRaw]: entry };
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('kotak_p3k:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/kotak-p3k/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.kotakP3kUnits ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit Kotak P3K tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('kotak_p3k:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  // === KESELAMATAN KERJA — EYE WASH & BODY WASHER (FRM/MHG/FGA/004-01) ===
  app.post('/api/eye-wash', requireAuth, (req: AuthedRequest, res: Response) => {
    const nomor = cleanText(req.body?.nomor, 40).toUpperCase();
    const unitArea = cleanText(req.body?.unitArea, 120);
    if (!nomor || !unitArea) {
      res.status(400).json({ error: 'Nomor unit dan Unit/Area penempatan wajib diisi.' });
      return;
    }

    const list = (hseStore.eyeWashUnits ??= []);
    if (list.some((u) => u.nomor.toLowerCase() === nomor.toLowerCase())) {
      res.status(409).json({ error: `Nomor unit "${nomor}" sudah terdaftar.` });
      return;
    }

    const eqRaw = cleanText(req.body?.equipmentType, 24);
    const equipmentType: EyeWashEquipmentType =
      eqRaw === 'Body Washer' ? 'Body Washer' : 'Eye Wash';

    const nextNo = list.reduce((max, u) => Math.max(max, u.no), 0) + 1;
    const unit: EyeWashUnit = {
      id: `${equipmentType === 'Body Washer' ? 'bw' : 'ew'}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      nomor,
      equipmentType,
      lantai: cleanText(req.body?.lantai, 40).toUpperCase() || 'BASEMENT',
      unitArea,
      lokasiDetail: cleanText(req.body?.lokasiDetail, 180) || unitArea,
      pic: cleanText(req.body?.pic, 80) || 'Dedi Handoko',
      year: Number.isFinite(Number(req.body?.year)) ? Math.round(Number(req.body.year)) : new Date().getFullYear(),
      inspections: {},
      keterangan: cleanText(req.body?.keterangan, 300) || undefined,
      updatedAt: new Date().toISOString(),
    };

    list.push(unit);
    saveStore(hseStore);
    broadcastEvent('eye_wash:created', { unit });
    res.status(201).json({ unit });
  });

  app.patch('/api/eye-wash/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.eyeWashUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Eye Wash / Body Washer tidak ditemukan.' });
      return;
    }
    if (req.body?.nomor !== undefined) {
      const nextNomor = cleanText(req.body.nomor, 40).toUpperCase();
      if (nextNomor) {
        if (list.some((u) => u.id !== unit.id && u.nomor.toLowerCase() === nextNomor.toLowerCase())) {
          res.status(409).json({ error: `Nomor unit "${nextNomor}" sudah dipakai unit lain.` });
          return;
        }
        unit.nomor = nextNomor;
      }
    }
    if (req.body?.equipmentType !== undefined) {
      unit.equipmentType = cleanText(req.body.equipmentType, 24) === 'Body Washer' ? 'Body Washer' : 'Eye Wash';
    }
    if (req.body?.lantai !== undefined) unit.lantai = cleanText(req.body.lantai, 40).toUpperCase() || unit.lantai;
    if (req.body?.unitArea !== undefined) unit.unitArea = cleanText(req.body.unitArea, 120) || unit.unitArea;
    if (req.body?.lokasiDetail !== undefined) unit.lokasiDetail = cleanText(req.body.lokasiDetail, 180) || unit.lokasiDetail;
    if (req.body?.pic !== undefined) unit.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.keterangan !== undefined) unit.keterangan = cleanText(req.body.keterangan, 300) || undefined;
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('eye_wash:updated', { unit });
    res.json({ unit });
  });

  app.patch('/api/eye-wash/:id/inspection', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.eyeWashUnits ??= []);
    const unit = list.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Unit Eye Wash / Body Washer tidak ditemukan.' });
      return;
    }

    const monthRaw = cleanText(req.body?.month, 8) as AparMonthKey;
    if (!APAR_MONTHS.includes(monthRaw)) {
      res.status(400).json({ error: 'Bulan pemeriksaan tidak valid.' });
      return;
    }

    const prevMonth = unit.inspections?.[monthRaw];
    const rawWeeks = req.body?.weeks && typeof req.body.weeks === 'object'
      ? (req.body.weeks as Record<string, unknown>)
      : {};
    const weeks: Partial<Record<EyeWashWeekKey, EyeWashWeekEntry>> = {};

    for (const wk of EYE_WASH_WEEKS) {
      const rawWk = rawWeeks[wk.key];
      if (!rawWk || typeof rawWk !== 'object') continue;
      const obj = rawWk as Record<string, unknown>;
      const rawChecks = obj.checks && typeof obj.checks === 'object'
        ? (obj.checks as Record<string, unknown>)
        : {};
      const checks: Record<string, EyeWashWeekMark> = {};
      let hasAny = false;
      for (const item of EYE_WASH_CHECKLIST_ITEMS) {
        const val = cleanText(rawChecks[item.key], 4).toUpperCase();
        const mark: EyeWashWeekMark = val === 'V' || val === 'X' ? (val as EyeWashWeekMark) : '';
        checks[item.key] = mark;
        if (mark) hasAny = true;
      }
      const tanggal = cleanText(obj.tanggal, 24);
      if (hasAny || tanggal) {
        weeks[wk.key] = {
          tanggal,
          checks,
          inspectorName: cleanText(obj.inspectorName, 120) || req.user?.name || 'Petugas HSE',
          updatedAt: new Date().toISOString(),
        };
      }
    }

    const kepalaSig =
      req.body?.kepalaUnitRuanganSignatureDataUrl === '' || req.body?.kepalaUnitRuanganSignatureDataUrl === null
        ? undefined
        : sanitizeDigitalSignaturePng(req.body?.kepalaUnitRuanganSignatureDataUrl) ??
          prevMonth?.kepalaUnitRuanganSignatureDataUrl;
    const hseSig =
      req.body?.unitHeadHseSignatureDataUrl === '' || req.body?.unitHeadHseSignatureDataUrl === null
        ? undefined
        : sanitizeDigitalSignaturePng(req.body?.unitHeadHseSignatureDataUrl) ??
          prevMonth?.unitHeadHseSignatureDataUrl;

    const monthEntry: EyeWashMonthlyInspection = {
      weeks,
      saranRekomendasi: cleanText(req.body?.saranRekomendasi, 800) || undefined,
      kepalaUnitRuanganName: cleanText(req.body?.kepalaUnitRuanganName, 120) || prevMonth?.kepalaUnitRuanganName || undefined,
      kepalaUnitRuanganSignatureDataUrl: kepalaSig,
      unitHeadHseName: cleanText(req.body?.unitHeadHseName, 120) || prevMonth?.unitHeadHseName || 'Dedi Handoko',
      unitHeadHseSignatureDataUrl: hseSig,
      updatedAt: new Date().toISOString(),
    };

    const rawYear = Number(req.body?.year);
    if (Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= 2100) {
      unit.year = Math.round(rawYear);
    }
    unit.inspections = { ...(unit.inspections || {}), [monthRaw]: monthEntry };
    unit.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('eye_wash:updated', { unit });
    res.json({ unit });
  });

  app.delete('/api/eye-wash/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.eyeWashUnits ??= []);
    const idx = list.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Unit Eye Wash / Body Washer tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('eye_wash:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  // === KEDARURATAN & BENCANA — INVENTARIS ALAT EVAKUASI (TANDU, BABEVAC, SKI SHEET) ===
  function normalizeEvacuationCategory(raw: unknown): EvacuationEquipmentCategory {
    const up = cleanText(raw, 24).toUpperCase();
    if ((EVACUATION_CATEGORIES_ORDER as string[]).includes(up)) {
      return up as EvacuationEquipmentCategory;
    }
    return 'TANDU';
  }

  function normalizeEvacuationFloor(raw: unknown): EvacuationEquipmentFloor {
    const up = cleanText(raw, 32).toUpperCase().replace(/\s+/g, ' ');
    if ((EVACUATION_FLOORS_ORDER as string[]).includes(up)) {
      return up as EvacuationEquipmentFloor;
    }
    return 'LANTAI 1';
  }

  function normalizeEvacuationCondition(raw: unknown): EvacuationEquipmentCondition {
    const up = cleanText(raw, 32).toUpperCase();
    if ((EVACUATION_CONDITIONS as string[]).includes(up)) {
      return up as EvacuationEquipmentCondition;
    }
    return 'LAYAK PAKAI';
  }

  app.post('/api/evacuation-equipment', requireAuth, (req: AuthedRequest, res: Response) => {
    const posisi = cleanText(req.body?.posisi, 140).toUpperCase();
    const jenis = cleanText(req.body?.jenis, 140).toUpperCase();
    const jumlahNum = Number(req.body?.jumlah);

    if (!posisi || !jenis) {
      res.status(400).json({ error: 'Posisi dan Jenis alat evakuasi wajib diisi.' });
      return;
    }
    if (!Number.isFinite(jumlahNum) || jumlahNum < 0 || jumlahNum > 999) {
      res.status(400).json({ error: 'Jumlah unit harus berupa angka antara 0 dan 999.' });
      return;
    }

    const category = normalizeEvacuationCategory(req.body?.category);
    const list = (hseStore.evacuationEquipment ??= []);
    const sameCategory = list.filter((i) => i.category === category);
    const nextNo = sameCategory.reduce((max, i) => Math.max(max, i.no), 0) + 1;

    const item: EvacuationEquipmentItem = {
      id: `evac-${category.toLowerCase()}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      category,
      lantai: normalizeEvacuationFloor(req.body?.lantai),
      posisi,
      jenis,
      jumlah: Math.round(jumlahNum),
      keterangan: normalizeEvacuationCondition(req.body?.keterangan),
      pic: cleanText(req.body?.pic, 80) || req.user?.name || 'Dedi Handoko',
      catatan: cleanText(req.body?.catatan, 300) || undefined,
      updatedAt: new Date().toISOString(),
    };

    list.push(item);
    saveStore(hseStore);
    broadcastEvent('evacuation:created', { item });
    res.status(201).json({ item });
  });

  app.patch('/api/evacuation-equipment/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.evacuationEquipment ??= []);
    const item = list.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Data inventaris alat evakuasi tidak ditemukan.' });
      return;
    }

    if (req.body?.category !== undefined) item.category = normalizeEvacuationCategory(req.body.category);
    if (req.body?.lantai !== undefined) item.lantai = normalizeEvacuationFloor(req.body.lantai);
    if (req.body?.posisi !== undefined) {
      const nextPos = cleanText(req.body.posisi, 140).toUpperCase();
      if (nextPos) item.posisi = nextPos;
    }
    if (req.body?.jenis !== undefined) {
      const nextJenis = cleanText(req.body.jenis, 140).toUpperCase();
      if (nextJenis) item.jenis = nextJenis;
    }
    if (req.body?.jumlah !== undefined) {
      const qty = Number(req.body.jumlah);
      if (!Number.isFinite(qty) || qty < 0 || qty > 999) {
        res.status(400).json({ error: 'Jumlah unit harus berupa angka antara 0 dan 999.' });
        return;
      }
      item.jumlah = Math.round(qty);
    }
    if (req.body?.keterangan !== undefined) {
      item.keterangan = normalizeEvacuationCondition(req.body.keterangan);
    }
    if (req.body?.pic !== undefined) item.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    if (req.body?.catatan !== undefined) item.catatan = cleanText(req.body.catatan, 300) || undefined;
    item.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('evacuation:updated', { item });
    res.json({ item });
  });

  app.delete(
    '/api/evacuation-equipment/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const list = (hseStore.evacuationEquipment ??= []);
      const idx = list.findIndex((i) => i.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data inventaris alat evakuasi tidak ditemukan.' });
        return;
      }
      const [removed] = list.splice(idx, 1);
      saveStore(hseStore);
      broadcastEvent('evacuation:deleted', { id: removed.id });
      res.json({ ok: true, id: removed.id });
    }
  );

  // === LAPORAN KEGIATAN FIRE DRILL (PROTEKSI KEBAKARAN) ===
  function normalizeFireDrillScenario(raw: unknown): FireDrillScenario {
    const val = cleanText(raw, 80);
    if ((FIRE_DRILL_SCENARIOS as readonly string[]).includes(val)) {
      return val as FireDrillScenario;
    }
    return 'Simulasi Code Red';
  }

  function normalizeFireDrillStatus(raw: unknown): FireDrillStatus {
    const val = cleanText(raw, 40);
    if ((FIRE_DRILL_STATUSES as readonly string[]).includes(val)) {
      return val as FireDrillStatus;
    }
    return 'Menunggu Verifikasi';
  }

  function resolveFireDrillFilePath(storedFileName: string): string | null {
    const safeName = path.basename(storedFileName);
    if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) return null;
    const resolved = path.resolve(FIRE_DRILL_FILES_DIR, safeName);
    if (!resolved.startsWith(FIRE_DRILL_FILES_DIR + path.sep)) return null;
    return resolved;
  }

  function saveUploadedFireDrillDocument(
    reportId: string,
    upload: unknown
  ): { meta?: FireDrillDocumentMeta; error?: string } {
    if (!upload || typeof upload !== 'object') return {};
    const obj = upload as Record<string, unknown>;
    const fileName = cleanText(obj.fileName, 180);
    const mimeType = cleanText(obj.mimeType, 120);
    const base64Raw = typeof obj.base64Data === 'string' ? obj.base64Data.trim() : '';

    if (!fileName || !mimeType || !base64Raw) {
      return { error: 'Data file dokumen laporan Fire Drill tidak lengkap.' };
    }

    const ext = FIRE_DRILL_ALLOWED_MIMES[mimeType];
    if (!ext) {
      return {
        error:
          'Format dokumen tidak didukung. Gunakan PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, atau gambar (PNG/JPG/WebP).',
      };
    }

    const cleanedB64 = base64Raw.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanedB64)) {
      return { error: 'Encoding dokumen tidak valid.' };
    }

    const buf = Buffer.from(cleanedB64, 'base64');
    if (buf.length === 0 || buf.length > FIRE_DRILL_MAX_FILE_BYTES) {
      return { error: 'Ukuran dokumen maksimal 10 MB.' };
    }

    if (!fs.existsSync(FIRE_DRILL_FILES_DIR)) {
      fs.mkdirSync(FIRE_DRILL_FILES_DIR, { recursive: true });
    }

    const safePrefix = reportId.replace(/[^a-zA-Z0-9_-]/g, '');
    const storedFileName = `${safePrefix}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const targetPath = resolveFireDrillFilePath(storedFileName);
    if (!targetPath) {
      return { error: 'Gagal menyimpan file dokumen.' };
    }

    fs.writeFileSync(targetPath, buf);
    return {
      meta: {
        fileName,
        mimeType,
        sizeBytes: buf.length,
        uploadedAt: new Date().toISOString(),
        storedFileName,
      },
    };
  }

  function removeStoredFireDrillDocument(meta?: FireDrillDocumentMeta): void {
    if (!meta?.storedFileName) return;
    const targetPath = resolveFireDrillFilePath(meta.storedFileName);
    if (targetPath && fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  app.post('/api/fire-drill', requireAuth, (req: AuthedRequest, res: Response) => {
    const judulKegiatan = cleanText(req.body?.judulKegiatan, 200);
    const tanggal = cleanText(req.body?.tanggal, 20);
    const lokasi = cleanText(req.body?.lokasi, 160);
    const ringkasan = cleanText(req.body?.ringkasan, 2000);

    if (!judulKegiatan || !tanggal || !lokasi) {
      res.status(400).json({ error: 'Judul kegiatan, tanggal pelaksanaan, dan lokasi wajib diisi.' });
      return;
    }

    const list = (hseStore.fireDrillReports ??= []);
    const now = new Date().toISOString();
    const year = /^\d{4}/.test(tanggal) ? tanggal.slice(0, 4) : String(new Date().getFullYear());
    const id = `fd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const customCode = cleanText(req.body?.code, 60).toUpperCase();
    const fdPrefix = `FD-MHKN-${year}-`;
    const code =
      customCode ||
      nextSequentialCode(`firedrill:${year}`, fdPrefix, list.map((r) => r.code), 3);

    let docMeta: FireDrillDocumentMeta | undefined;
    if (req.body?.documentUpload) {
      const saved = saveUploadedFireDrillDocument(id, req.body.documentUpload);
      if (saved.error) {
        res.status(400).json({ error: saved.error });
        return;
      }
      docMeta = saved.meta;
    }

    const photoDataUrl = sanitizeAvatarOrLogo(req.body?.photoDataUrl, 1_500_000);
    const jumlahPesertaNum = Number(req.body?.jumlahPeserta);
    const jumlahPeserta =
      Number.isFinite(jumlahPesertaNum) && jumlahPesertaNum >= 0
        ? Math.min(5000, Math.round(jumlahPesertaNum))
        : 0;

    const report: FireDrillReport = {
      id,
      code,
      judulKegiatan,
      tanggal,
      waktu: cleanText(req.body?.waktu, 60) || undefined,
      lokasi,
      skenario: normalizeFireDrillScenario(req.body?.skenario),
      jumlahPeserta,
      unitPeserta: cleanText(req.body?.unitPeserta, 240) || 'Tim Code Red & Staf Unit Terkait',
      waktuEvakuasi: cleanText(req.body?.waktuEvakuasi, 60) || undefined,
      koordinator: cleanText(req.body?.koordinator, 100) || req.user?.name || 'Dedi Handoko',
      ringkasan: ringkasan || 'Kegiatan simulasi fire drill terlaksana sesuai skenario.',
      evaluasi: cleanText(req.body?.evaluasi, 1500) || undefined,
      rekomendasi: cleanText(req.body?.rekomendasi, 1500) || undefined,
      status: normalizeFireDrillStatus(req.body?.status),
      document: docMeta,
      photoDataUrl,
      photoName: photoDataUrl ? cleanText(req.body?.photoName, 140) || 'dokumentasi-fire-drill.jpg' : undefined,
      createdBy: req.user?.name || 'Petugas HSE',
      createdAt: now,
      updatedAt: now,
    };

    list.unshift(report);
    saveStore(hseStore);
    broadcastEvent('fire_drill:created', { report });
    res.status(201).json({ report });
  });

  app.patch('/api/fire-drill/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.fireDrillReports ??= []);
    const report = list.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Dokumen laporan kegiatan Fire Drill tidak ditemukan.' });
      return;
    }

    if (req.body?.code !== undefined) {
      const nextCode = cleanText(req.body.code, 60).toUpperCase();
      if (nextCode) report.code = nextCode;
    }
    if (req.body?.judulKegiatan !== undefined) {
      const nextTitle = cleanText(req.body.judulKegiatan, 200);
      if (nextTitle) report.judulKegiatan = nextTitle;
    }
    if (req.body?.tanggal !== undefined) {
      const nextDate = cleanText(req.body.tanggal, 20);
      if (nextDate) report.tanggal = nextDate;
    }
    if (req.body?.waktu !== undefined) report.waktu = cleanText(req.body.waktu, 60) || undefined;
    if (req.body?.lokasi !== undefined) {
      const nextLok = cleanText(req.body.lokasi, 160);
      if (nextLok) report.lokasi = nextLok;
    }
    if (req.body?.skenario !== undefined) {
      report.skenario = normalizeFireDrillScenario(req.body.skenario);
    }
    if (req.body?.jumlahPeserta !== undefined) {
      const num = Number(req.body.jumlahPeserta);
      if (Number.isFinite(num) && num >= 0) report.jumlahPeserta = Math.min(5000, Math.round(num));
    }
    if (req.body?.unitPeserta !== undefined) {
      report.unitPeserta = cleanText(req.body.unitPeserta, 240) || report.unitPeserta;
    }
    if (req.body?.waktuEvakuasi !== undefined) {
      report.waktuEvakuasi = cleanText(req.body.waktuEvakuasi, 60) || undefined;
    }
    if (req.body?.koordinator !== undefined) {
      const nextKoord = cleanText(req.body.koordinator, 100);
      if (nextKoord) report.koordinator = nextKoord;
    }
    if (req.body?.ringkasan !== undefined) {
      report.ringkasan = cleanText(req.body.ringkasan, 2000) || report.ringkasan;
    }
    if (req.body?.evaluasi !== undefined) {
      report.evaluasi = cleanText(req.body.evaluasi, 1500) || undefined;
    }
    if (req.body?.rekomendasi !== undefined) {
      report.rekomendasi = cleanText(req.body.rekomendasi, 1500) || undefined;
    }
    if (req.body?.status !== undefined) {
      const nextStatus = normalizeFireDrillStatus(req.body.status);
      report.status = nextStatus;
      if (nextStatus === 'Terverifikasi') {
        report.verifiedBy = req.user?.name || 'Unit Head HSE';
        report.verifiedAt = new Date().toISOString();
      }
    }

    if (req.body?.removeDocument === true) {
      removeStoredFireDrillDocument(report.document);
      report.document = undefined;
    } else if (req.body?.documentUpload) {
      const saved = saveUploadedFireDrillDocument(report.id, req.body.documentUpload);
      if (saved.error) {
        res.status(400).json({ error: saved.error });
        return;
      }
      removeStoredFireDrillDocument(report.document);
      report.document = saved.meta;
    }

    if (req.body?.removePhoto === true) {
      report.photoDataUrl = undefined;
      report.photoName = undefined;
    } else if (req.body?.photoDataUrl !== undefined) {
      const photo = sanitizeAvatarOrLogo(req.body.photoDataUrl, 1_500_000);
      if (photo) {
        report.photoDataUrl = photo;
        report.photoName = cleanText(req.body.photoName, 140) || 'dokumentasi-fire-drill.jpg';
      }
    }

    report.updatedAt = new Date().toISOString();
    saveStore(hseStore);
    broadcastEvent('fire_drill:updated', { report });
    res.json({ report });
  });

  app.get('/api/fire-drill/:id/document', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = hseStore.fireDrillReports ?? [];
    const report = list.find((r) => r.id === req.params.id);
    if (!report || !report.document) {
      res.status(404).json({ error: 'File dokumen Fire Drill tidak ditemukan.' });
      return;
    }

    const filePath = resolveFireDrillFilePath(report.document.storedFileName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File dokumen tidak tersedia di penyimpanan server.' });
      return;
    }

    const safeDownloadName = report.document.fileName.replace(/[\r\n"\\]/g, '_');
    const forceDownload = req.query.download === '1';
    const disposition = forceDownload ? 'attachment' : 'inline';

    res.setHeader('Content-Type', report.document.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeDownloadName}"`);
    res.sendFile(filePath);
  });

  app.delete(
    '/api/fire-drill/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const list = (hseStore.fireDrillReports ??= []);
      const idx = list.findIndex((r) => r.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Dokumen laporan Fire Drill tidak ditemukan.' });
        return;
      }
      const [removed] = list.splice(idx, 1);
      removeStoredFireDrillDocument(removed.document);
      saveStore(hseStore);
      broadcastEvent('fire_drill:deleted', { id: removed.id });
      res.json({ ok: true, id: removed.id });
    }
  );

  // === ARSIP DOKUMEN (CUSTOM FOLDERS & DIRECT DOCUMENT UPLOADS) ===
  const ARCHIVE_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
  const ARCHIVE_ALLOWED_MIMES: Record<string, string> = {
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'application/vnd.ms-powerpoint': '.ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'text/csv': '.csv',
    'text/plain': '.txt',
  };
  const ARCHIVE_FOLDER_COLORS: readonly ArchiveFolderColor[] = [
    'blue',
    'emerald',
    'amber',
    'rose',
    'violet',
    'slate',
  ];

  function normalizeArchiveFolderColor(raw: unknown): ArchiveFolderColor {
    const val = cleanText(raw, 20).toLowerCase();
    if ((ARCHIVE_FOLDER_COLORS as readonly string[]).includes(val)) {
      return val as ArchiveFolderColor;
    }
    return 'blue';
  }

  function resolveArchiveFilePath(storedFileName: string): string | null {
    const safeName = path.basename(storedFileName);
    if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) return null;
    const resolved = path.resolve(ARCHIVE_FILES_DIR, safeName);
    if (!resolved.startsWith(ARCHIVE_FILES_DIR + path.sep)) return null;
    return resolved;
  }

  function removeStoredArchiveFile(storedFileName?: string): void {
    if (!storedFileName) return;
    const target = resolveArchiveFilePath(storedFileName);
    if (target && fs.existsSync(target)) {
      try {
        fs.unlinkSync(target);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  function saveUploadedArchiveFile(
    docId: string,
    upload: unknown
  ): {
    meta?: { fileName: string; mimeType: string; sizeBytes: number; storedFileName: string };
    error?: string;
  } {
    if (!upload || typeof upload !== 'object') {
      return { error: 'File dokumen wajib dipilih.' };
    }
    const obj = upload as Record<string, unknown>;
    const fileName = cleanText(obj.fileName, 180);
    const rawMime = cleanText(obj.mimeType, 120).toLowerCase();
    const base64Raw = typeof obj.base64Data === 'string' ? obj.base64Data.trim() : '';

    if (!fileName || !base64Raw) {
      return { error: 'Data file dokumen tidak lengkap.' };
    }

    // Fallback MIME resolution by extension only for known safe office/text types when browser reports empty or octet-stream
    let resolvedMime = rawMime;
    if (!ARCHIVE_ALLOWED_MIMES[resolvedMime]) {
      const lower = fileName.toLowerCase();
      if (lower.endsWith('.pdf')) resolvedMime = 'application/pdf';
      else if (lower.endsWith('.docx')) {
        resolvedMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      } else if (lower.endsWith('.doc')) resolvedMime = 'application/msword';
      else if (lower.endsWith('.xlsx')) {
        resolvedMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else if (lower.endsWith('.xls')) resolvedMime = 'application/vnd.ms-excel';
      else if (lower.endsWith('.pptx')) {
        resolvedMime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
      } else if (lower.endsWith('.ppt')) resolvedMime = 'application/vnd.ms-powerpoint';
      else if (lower.endsWith('.png')) resolvedMime = 'image/png';
      else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) resolvedMime = 'image/jpeg';
      else if (lower.endsWith('.webp')) resolvedMime = 'image/webp';
      else if (lower.endsWith('.csv')) resolvedMime = 'text/csv';
      else if (lower.endsWith('.txt')) resolvedMime = 'text/plain';
    }

    const ext = ARCHIVE_ALLOWED_MIMES[resolvedMime];
    if (!ext) {
      return {
        error:
          'Format dokumen tidak didukung. Gunakan PDF, Word (DOC/DOCX), Excel (XLS/XLSX), PowerPoint (PPT/PPTX), CSV, TXT, atau gambar (PNG/JPG/WebP).',
      };
    }

    const cleanedB64 = base64Raw.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanedB64)) {
      return { error: 'Encoding file dokumen tidak valid.' };
    }

    const buf = Buffer.from(cleanedB64, 'base64');
    if (buf.length === 0 || buf.length > ARCHIVE_MAX_FILE_BYTES) {
      return { error: 'Ukuran file maksimal 10 MB.' };
    }

    if (!fs.existsSync(ARCHIVE_FILES_DIR)) {
      fs.mkdirSync(ARCHIVE_FILES_DIR, { recursive: true });
    }

    const safePrefix = docId.replace(/[^a-zA-Z0-9_-]/g, '');
    const storedFileName = `${safePrefix}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const targetPath = resolveArchiveFilePath(storedFileName);
    if (!targetPath) {
      return { error: 'Gagal menyimpan file dokumen.' };
    }

    fs.writeFileSync(targetPath, buf);
    return {
      meta: {
        fileName,
        mimeType: resolvedMime,
        sizeBytes: buf.length,
        storedFileName,
      },
    };
  }

  function isFolderDescendant(
    folders: ArchiveFolder[],
    candidateParentId: string,
    folderId: string
  ): boolean {
    let cursor: string | null | undefined = candidateParentId;
    const visited = new Set<string>();
    while (cursor) {
      if (cursor === folderId) return true;
      if (visited.has(cursor)) return true;
      visited.add(cursor);
      const found = folders.find((f) => f.id === cursor);
      cursor = found?.parentId ?? null;
    }
    return false;
  }

  app.post('/api/archive/folders', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const name = cleanText(req.body?.name, 80);
    const description = cleanText(req.body?.description, 220) || undefined;
    const color = normalizeArchiveFolderColor(req.body?.color);
    const rawParentId = cleanText(req.body?.parentId, 80) || null;

    if (!name) {
      res.status(400).json({ error: 'Nama folder wajib diisi.' });
      return;
    }

    const folders = (hseStore.archiveFolders ??= []);
    if (rawParentId && !folders.some((f) => f.id === rawParentId)) {
      res.status(400).json({ error: 'Folder induk tidak ditemukan.' });
      return;
    }

    const duplicate = folders.some(
      (f) =>
        (f.parentId || null) === rawParentId &&
        f.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: 'Nama folder tersebut sudah ada di lokasi ini.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const folder: ArchiveFolder = {
      id: `fld-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      description,
      color,
      parentId: rawParentId,
      createdBy: user.name,
      createdById: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    folders.push(folder);
    saveStore(hseStore);
    broadcastEvent('archive:folder_created', { folder });
    res.status(201).json({ folder });
  });

  app.patch('/api/archive/folders/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const folders = (hseStore.archiveFolders ??= []);
    const folder = folders.find((f) => f.id === req.params.id);
    if (!folder) {
      res.status(404).json({ error: 'Folder tidak ditemukan.' });
      return;
    }
    if (user.role !== 'ADMIN' && folder.createdById !== user.id && folder.createdBy !== user.name) {
      res.status(403).json({ error: 'Hanya Admin atau pembuat folder yang dapat mengubah folder ini.' });
      return;
    }

    if (req.body?.name !== undefined) {
      const nextName = cleanText(req.body.name, 80);
      if (!nextName) {
        res.status(400).json({ error: 'Nama folder tidak boleh kosong.' });
        return;
      }
      folder.name = nextName;
    }
    if (req.body?.description !== undefined) {
      folder.description = cleanText(req.body.description, 220) || undefined;
    }
    if (req.body?.color !== undefined) {
      folder.color = normalizeArchiveFolderColor(req.body.color);
    }
    if (req.body?.parentId !== undefined) {
      const nextParentId = cleanText(req.body.parentId, 80) || null;
      if (nextParentId) {
        if (!folders.some((f) => f.id === nextParentId)) {
          res.status(400).json({ error: 'Folder induk tidak ditemukan.' });
          return;
        }
        if (isFolderDescendant(folders, nextParentId, folder.id)) {
          res.status(400).json({ error: 'Folder tidak dapat dipindahkan ke dalam dirinya sendiri.' });
          return;
        }
      }
      folder.parentId = nextParentId;
    }

    folder.updatedAt = new Date().toISOString();
    saveStore(hseStore);
    broadcastEvent('archive:folder_updated', { folder });
    res.json({ folder });
  });

  app.delete('/api/archive/folders/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const folders = (hseStore.archiveFolders ??= []);
    const idx = folders.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Folder tidak ditemukan.' });
      return;
    }
    const target = folders[idx];
    if (user.role !== 'ADMIN' && target.createdById !== user.id && target.createdBy !== user.name) {
      res.status(403).json({ error: 'Hanya Admin atau pembuat folder yang dapat menghapus folder ini.' });
      return;
    }

    const fallbackParentId = target.parentId ?? null;
    folders.splice(idx, 1);

    // Move nested folders and documents safely to parent/root instead of deleting user files
    for (const child of folders) {
      if (child.parentId === target.id) {
        child.parentId = fallbackParentId;
      }
    }
    const docs = (hseStore.archiveDocuments ??= []);
    for (const doc of docs) {
      if (doc.folderId === target.id) {
        doc.folderId = fallbackParentId;
      }
    }
    const assignments = (hseStore.archiveFolderAssignments ??= {});
    for (const key of Object.keys(assignments)) {
      if (assignments[key] === target.id) {
        if (fallbackParentId) {
          assignments[key] = fallbackParentId;
        } else {
          delete assignments[key];
        }
      }
    }

    saveStore(hseStore);
    broadcastEvent('archive:folder_deleted', {
      id: target.id,
      fallbackParentId,
    });
    res.json({ ok: true, id: target.id, fallbackParentId });
  });

  app.post('/api/archive/documents', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const folders = (hseStore.archiveFolders ??= []);
    const rawFolderId = cleanText(req.body?.folderId, 80) || null;
    if (rawFolderId && !folders.some((f) => f.id === rawFolderId)) {
      res.status(400).json({ error: 'Folder tujuan tidak ditemukan.' });
      return;
    }

    const docId = `adoc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const saved = saveUploadedArchiveFile(docId, req.body?.file);
    if (saved.error || !saved.meta) {
      res.status(400).json({ error: saved.error || 'Gagal mengunggah file dokumen.' });
      return;
    }

    const rawTitle = cleanText(req.body?.title, 180);
    const defaultTitle = saved.meta.fileName.replace(/\.[^.]+$/, '') || saved.meta.fileName;
    const description = cleanText(req.body?.description, 320) || undefined;
    const category = cleanText(req.body?.category, 80) || 'Dokumen Umum';
    const nowIso = new Date().toISOString();

    const docs = (hseStore.archiveDocuments ??= []);
    const arsYear = nowIso.slice(0, 4);
    const arsPrefix = `ARS-MHKN-${arsYear}-`;
    const docNumber = nextSequentialCode(
      `archive:${arsYear}`,
      arsPrefix,
      docs.map((d) => d.docNumber || '').filter(Boolean),
      3
    );

    const doc: ArchiveDocument = {
      id: docId,
      docNumber,
      folderId: rawFolderId,
      title: rawTitle || defaultTitle,
      description,
      category,
      fileName: saved.meta.fileName,
      mimeType: saved.meta.mimeType,
      sizeBytes: saved.meta.sizeBytes,
      storedFileName: saved.meta.storedFileName,
      uploadedBy: user.name,
      uploadedById: user.id,
      uploadedAt: nowIso,
      updatedAt: nowIso,
    };

    docs.unshift(doc);
    saveStore(hseStore);
    broadcastEvent('archive:document_created', { document: doc });
    res.status(201).json({ document: doc });
  });

  app.patch('/api/archive/documents/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const docs = (hseStore.archiveDocuments ??= []);
    const doc = docs.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Dokumen arsip tidak ditemukan.' });
      return;
    }
    if (user.role !== 'ADMIN' && doc.uploadedById !== user.id && doc.uploadedBy !== user.name) {
      res.status(403).json({ error: 'Hanya Admin atau pengunggah yang dapat mengubah dokumen ini.' });
      return;
    }

    if (req.body?.folderId !== undefined) {
      const nextFolderId = cleanText(req.body.folderId, 80) || null;
      const folders = hseStore.archiveFolders ?? [];
      if (nextFolderId && !folders.some((f) => f.id === nextFolderId)) {
        res.status(400).json({ error: 'Folder tujuan tidak ditemukan.' });
        return;
      }
      doc.folderId = nextFolderId;
    }
    if (req.body?.title !== undefined) {
      const nextTitle = cleanText(req.body.title, 180);
      if (nextTitle) doc.title = nextTitle;
    }
    if (req.body?.description !== undefined) {
      doc.description = cleanText(req.body.description, 320) || undefined;
    }
    if (req.body?.category !== undefined) {
      doc.category = cleanText(req.body.category, 80) || 'Dokumen Umum';
    }

    doc.updatedAt = new Date().toISOString();
    saveStore(hseStore);
    broadcastEvent('archive:document_updated', { document: doc });
    res.json({ document: doc });
  });

  app.get('/api/archive/documents/:id/file', requireAuth, (req: AuthedRequest, res: Response) => {
    const docs = hseStore.archiveDocuments ?? [];
    const doc = docs.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Dokumen arsip tidak ditemukan.' });
      return;
    }

    const filePath = resolveArchiveFilePath(doc.storedFileName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File dokumen tidak tersedia di penyimpanan server.' });
      return;
    }

    const safeDownloadName = doc.fileName.replace(/[\r\n"\\]/g, '_');
    const forceDownload = req.query.download === '1';
    const disposition = forceDownload ? 'attachment' : 'inline';

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeDownloadName}"`);
    res.sendFile(filePath);
  });

  app.delete('/api/archive/documents/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const docs = (hseStore.archiveDocuments ??= []);
    const idx = docs.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dokumen arsip tidak ditemukan.' });
      return;
    }
    const target = docs[idx];
    if (user.role !== 'ADMIN' && target.uploadedById !== user.id && target.uploadedBy !== user.name) {
      res.status(403).json({ error: 'Hanya Admin atau pengunggah yang dapat menghapus dokumen ini.' });
      return;
    }

    docs.splice(idx, 1);
    removeStoredArchiveFile(target.storedFileName);
    saveStore(hseStore);
    broadcastEvent('archive:document_deleted', { id: target.id });
    res.json({ ok: true, id: target.id });
  });

  // Assign or unassign any portal-generated/module document to a custom archive folder
  app.patch('/api/archive/assignments', requireAuth, (req: AuthedRequest, res: Response) => {
    const docKey = cleanText(req.body?.docKey, 160);
    const folderId = cleanText(req.body?.folderId, 80) || null;
    if (
      !docKey ||
      !/^[a-zA-Z0-9_-]{3,160}$/.test(docKey) ||
      docKey === '__proto__' ||
      docKey === 'constructor' ||
      docKey === 'prototype'
    ) {
      res.status(400).json({ error: 'ID dokumen tidak valid.' });
      return;
    }
    const folders = hseStore.archiveFolders ?? [];
    if (folderId && !folders.some((f) => f.id === folderId)) {
      res.status(400).json({ error: 'Folder tujuan tidak ditemukan.' });
      return;
    }

    const assignments = (hseStore.archiveFolderAssignments ??= Object.create(null));
    if (folderId) {
      assignments[docKey] = folderId;
    } else {
      delete assignments[docKey];
    }

    saveStore(hseStore);
    broadcastEvent('archive:assignment_updated', { docKey, folderId });
    res.json({ docKey, folderId });
  });

  // === INVENTARIS APD & FORM PEMAKAIAN APD (KESELAMATAN KERJA) ===
  function normalizeApdCondition(raw: unknown): ApdCondition {
    const up = cleanText(raw, 40).toUpperCase();
    if ((APD_CONDITIONS as readonly string[]).includes(up)) return up as ApdCondition;
    return 'LAYAK PAKAI';
  }

  function normalizeApdUnit(raw: unknown): ApdUnitType {
    const up = cleanText(raw, 20).toUpperCase();
    if ((APD_UNITS as readonly string[]).includes(up)) return up as ApdUnitType;
    return 'PCS';
  }

  app.post('/api/apd-inventory', requireAuth, (req: AuthedRequest, res: Response) => {
    const posisi = cleanText(req.body?.posisi, 140);
    const jenis = cleanText(req.body?.jenis, 140);
    const jumlahNum = Number(req.body?.jumlah);

    if (!posisi || !jenis) {
      res.status(400).json({ error: 'Posisi penyimpanan dan jenis APD wajib diisi.' });
      return;
    }
    if (!Number.isFinite(jumlahNum) || jumlahNum < 0 || jumlahNum > 9999) {
      res.status(400).json({ error: 'Jumlah stok APD harus berupa angka antara 0 dan 9999.' });
      return;
    }

    const list = (hseStore.apdInventory ??= []);
    const nextNo = list.reduce((max, i) => Math.max(max, i.no), 0) + 1;
    const kondisi = normalizeApdCondition(req.body?.kondisi);
    const keterangan = cleanText(req.body?.keterangan, 160) || kondisi;

    const item: ApdInventoryItem = {
      id: `apd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: nextNo,
      displayNo: cleanText(req.body?.displayNo, 12) || String(nextNo),
      posisi,
      jenis,
      jumlah: Math.round(jumlahNum),
      satuan: normalizeApdUnit(req.body?.satuan),
      kondisi,
      keterangan,
      pic: cleanText(req.body?.pic, 80) || req.user?.name || 'Dedi Handoko',
      updatedAt: new Date().toISOString(),
    };

    list.push(item);
    saveStore(hseStore);
    broadcastEvent('apd:created', { item });
    res.status(201).json({ item });
  });

  app.patch('/api/apd-inventory/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.apdInventory ??= []);
    const item = list.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Data inventaris APD tidak ditemukan.' });
      return;
    }

    if (req.body?.posisi !== undefined) {
      const next = cleanText(req.body.posisi, 140);
      if (next) item.posisi = next;
    }
    if (req.body?.jenis !== undefined) {
      const next = cleanText(req.body.jenis, 140);
      if (next) item.jenis = next;
    }
    if (req.body?.jumlah !== undefined) {
      const num = Number(req.body.jumlah);
      if (!Number.isFinite(num) || num < 0 || num > 9999) {
        res.status(400).json({ error: 'Jumlah stok APD tidak valid.' });
        return;
      }
      item.jumlah = Math.round(num);
    }
    if (req.body?.satuan !== undefined) item.satuan = normalizeApdUnit(req.body.satuan);
    if (req.body?.kondisi !== undefined) item.kondisi = normalizeApdCondition(req.body.kondisi);
    if (req.body?.keterangan !== undefined) {
      item.keterangan = cleanText(req.body.keterangan, 160) || item.kondisi;
    }
    if (req.body?.pic !== undefined) item.pic = cleanText(req.body.pic, 80) || 'Dedi Handoko';
    item.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('apd:updated', { item });
    res.json({ item });
  });

  app.delete(
    '/api/apd-inventory/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const list = (hseStore.apdInventory ??= []);
      const idx = list.findIndex((i) => i.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data inventaris APD tidak ditemukan.' });
        return;
      }
      const [removed] = list.splice(idx, 1);
      saveStore(hseStore);
      broadcastEvent('apd:deleted', { id: removed.id });
      res.json({ ok: true, id: removed.id });
    }
  );

  // Tenant / Penyewa Lahan Master Directory CRUD
  app.post('/api/tenants', requireAuth, (req: AuthedRequest, res: Response) => {
    const name = cleanText(req.body?.name, 140);
    const location = cleanText(req.body?.location, 160);
    const picName = cleanText(req.body?.picName, 120);
    const category = cleanText(req.body?.category, 80) || 'F&B / Minuman & Makanan';
    const statusRaw = cleanText(req.body?.status, 20);
    const status: 'Aktif' | 'Nonaktif' = statusRaw === 'Nonaktif' ? 'Nonaktif' : 'Aktif';

    if (!name || !location) {
      res.status(400).json({ error: 'Nama tenant dan lokasi tenant wajib diisi.' });
      return;
    }

    const list = (hseStore.tenants ??= createInitialTenantProfilesSeed());
    const dup = list.some((t) => t.name.trim().toLowerCase() === name.toLowerCase());
    if (dup) {
      res.status(409).json({ error: `Tenant "${name}" sudah terdaftar.` });
      return;
    }

    const tenant: TenantProfile = {
      id: `tenant-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      location,
      picName: picName || `PIC ${name}`,
      category,
      status,
      createdAt: new Date().toISOString(),
      createdBy: req.user?.name || 'Admin HSE',
    };

    list.push(tenant);
    saveStore(hseStore);
    broadcastEvent('tenant:created', { tenant });
    res.status(201).json({ tenant });
  });

  app.patch('/api/tenants/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.tenants ??= createInitialTenantProfilesSeed());
    const tenant = list.find((t) => t.id === req.params.id);
    if (!tenant) {
      res.status(404).json({ error: 'Data tenant tidak ditemukan.' });
      return;
    }

    if (req.body?.name !== undefined) {
      const nextName = cleanText(req.body.name, 140);
      if (!nextName) {
        res.status(400).json({ error: 'Nama tenant tidak boleh kosong.' });
        return;
      }
      const dup = list.some(
        (t) => t.id !== tenant.id && t.name.trim().toLowerCase() === nextName.toLowerCase()
      );
      if (dup) {
        res.status(409).json({ error: `Tenant "${nextName}" sudah terdaftar.` });
        return;
      }
      tenant.name = nextName;
    }
    if (req.body?.location !== undefined) {
      const nextLoc = cleanText(req.body.location, 160);
      if (nextLoc) tenant.location = nextLoc;
    }
    if (req.body?.picName !== undefined) {
      tenant.picName = cleanText(req.body.picName, 120);
    }
    if (req.body?.category !== undefined) {
      const nextCat = cleanText(req.body.category, 80);
      if (nextCat) tenant.category = nextCat;
    }
    if (req.body?.status !== undefined) {
      tenant.status = cleanText(req.body.status, 20) === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    }

    saveStore(hseStore);
    broadcastEvent('tenant:updated', { tenant });
    res.json({ tenant });
  });

  app.delete(
    '/api/tenants/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const list = (hseStore.tenants ??= createInitialTenantProfilesSeed());
      const idx = list.findIndex((t) => t.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data tenant tidak ditemukan.' });
        return;
      }
      const [removed] = list.splice(idx, 1);
      saveStore(hseStore);
      broadcastEvent('tenant:deleted', { id: removed.id });
      res.json({ ok: true, id: removed.id });
    }
  );

  app.post('/api/apd-usage', requireAuth, (req: AuthedRequest, res: Response) => {
    const apdItemId = cleanText(req.body?.apdItemId, 80);
    const pemakaiNama = cleanText(req.body?.pemakaiNama, 120);
    const pemakaiUnit = cleanText(req.body?.pemakaiUnit, 120);
    const lokasiPekerjaan = cleanText(req.body?.lokasiPekerjaan, 160);
    const keperluan = cleanText(req.body?.keperluan, 240);
    const tanggalPakai = cleanText(req.body?.tanggalPakai, 20) || new Date().toISOString().slice(0, 10);
    const jumlahNum = Number(req.body?.jumlah);

    if (!apdItemId || !pemakaiNama || !lokasiPekerjaan || !keperluan) {
      res.status(400).json({
        error: 'Jenis APD, nama pemakai, lokasi pekerjaan, dan keperluan pemakaian wajib diisi.',
      });
      return;
    }
    if (!Number.isFinite(jumlahNum) || jumlahNum < 1 || jumlahNum > 999) {
      res.status(400).json({ error: 'Jumlah pemakaian APD minimal 1.' });
      return;
    }

    const inventory = hseStore.apdInventory ?? [];
    const targetItem = inventory.find((i) => i.id === apdItemId);
    if (!targetItem) {
      res.status(404).json({ error: 'Item APD yang dipilih tidak ditemukan dalam inventaris.' });
      return;
    }

    const usageTypeRaw = cleanText(req.body?.usageType, 40);
    const usageType: ApdUsageType =
      usageTypeRaw === 'Habis Pakai' ? 'Habis Pakai' : 'Dipinjam / Pakai Ulang';

    const usages = (hseStore.apdUsages ??= []);
    const activeInUse = usages
      .filter((u) => u.apdItemId === targetItem.id && u.status === 'Sedang Dipakai')
      .reduce((sum, u) => sum + u.jumlah, 0);
    const available = Math.max(0, targetItem.jumlah - activeInUse);

    if (usageType === 'Dipinjam / Pakai Ulang' && Math.round(jumlahNum) > available) {
      res.status(400).json({
        error: `Stok ${targetItem.jenis} tersedia saat ini hanya ${available} ${targetItem.satuan} (${activeInUse} ${targetItem.satuan} sedang dipakai).`,
      });
      return;
    }

    const now = new Date().toISOString();
    const year = /^\d{4}/.test(tanggalPakai) ? tanggalPakai.slice(0, 4) : String(new Date().getFullYear());
    const kondisiAwalRaw = cleanText(req.body?.kondisiAwal, 40);
    const kondisiAwal: ApdUsageRecord['kondisiAwal'] =
      kondisiAwalRaw === 'Perlu Perhatian' ? 'Perlu Perhatian' : 'Baik & Layak Pakai';

    const status: ApdUsageStatus =
      usageType === 'Habis Pakai' ? 'Habis Pakai' : 'Sedang Dipakai';

    const apdPrefix = `APD-USE-${year}-`;
    const usageCode = nextSequentialCode(
      `apdusage:${year}`,
      apdPrefix,
      usages.map((u) => u.code),
      3
    );

    const usage: ApdUsageRecord = {
      id: `apduse-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code: usageCode,
      apdItemId: targetItem.id,
      apdJenis: targetItem.jenis,
      apdPosisi: targetItem.posisi,
      jumlah: Math.round(jumlahNum),
      satuan: normalizeApdUnit(req.body?.satuan || targetItem.satuan),
      usageType,
      pemakaiNama,
      pemakaiUnit: pemakaiUnit || req.user?.department || 'Unit Operasional',
      tanggalPakai,
      waktuPakai: cleanText(req.body?.waktuPakai, 20) || undefined,
      lokasiPekerjaan,
      keperluan,
      kondisiAwal,
      status,
      catatan: cleanText(req.body?.catatan, 400) || undefined,
      createdBy: req.user?.name || pemakaiNama,
      createdAt: now,
      updatedAt: now,
    };

    usages.unshift(usage);
    saveStore(hseStore);
    broadcastEvent('apd_usage:created', { usage });
    res.status(201).json({ usage });
  });

  app.patch('/api/apd-usage/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const usages = (hseStore.apdUsages ??= []);
    const usage = usages.find((u) => u.id === req.params.id);
    if (!usage) {
      res.status(404).json({ error: 'Data pemakaian APD tidak ditemukan.' });
      return;
    }

    if (req.body?.status !== undefined) {
      const nextStatus = cleanText(req.body.status, 30);
      if (
        nextStatus === 'Sedang Dipakai' ||
        nextStatus === 'Dikembalikan' ||
        nextStatus === 'Habis Pakai'
      ) {
        usage.status = nextStatus;
        if (nextStatus === 'Dikembalikan' && !usage.tanggalKembali) {
          usage.tanggalKembali =
            cleanText(req.body?.tanggalKembali, 20) || new Date().toISOString().slice(0, 10);
        }
      }
    }
    if (req.body?.tanggalKembali !== undefined) {
      usage.tanggalKembali = cleanText(req.body.tanggalKembali, 20) || undefined;
    }
    if (req.body?.kondisiKembali !== undefined) {
      const kk = cleanText(req.body.kondisiKembali, 40);
      usage.kondisiKembali =
        kk === 'Rusak / Perlu Perbaikan' ? 'Rusak / Perlu Perbaikan' : 'Baik';
    }
    if (req.body?.catatan !== undefined) {
      usage.catatan = cleanText(req.body.catatan, 400) || undefined;
    }
    usage.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('apd_usage:updated', { usage });
    res.json({ usage });
  });

  app.delete(
    '/api/apd-usage/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const usages = (hseStore.apdUsages ??= []);
      const idx = usages.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pemakaian APD tidak ditemukan.' });
        return;
      }
      const [removed] = usages.splice(idx, 1);
      saveStore(hseStore);
      broadcastEvent('apd_usage:deleted', { id: removed.id });
      res.json({ ok: true, id: removed.id });
    }
  );

  // === SAMPAH DOMESTIK TPS — LOG BOOK PENCATATAN HARIAN ===
  function parseNullableKg(raw: unknown): number | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const normalized = String(raw).trim().replace(',', '.');
    if (!normalized || normalized === '-') return null;
    const num = Number(normalized);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.min(100000, Math.round(num * 100) / 100);
  }

  function normalizeWasteIsoDate(raw: unknown): string {
    const val = cleanText(raw, 24);
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    return new Date().toISOString().slice(0, 10);
  }

  app.post('/api/domestic-waste', requireAuth, (req: AuthedRequest, res: Response) => {
    const sumberSampah = cleanText(req.body?.sumberSampah, 80);
    if (!sumberSampah) {
      res.status(400).json({ error: 'Sumber Sampah wajib diisi.' });
      return;
    }

    const date = normalizeWasteIsoDate(req.body?.date);
    const dateLabel = cleanText(req.body?.dateLabel, 24) || formatIsoToExcelDate(date);
    const periodLabel = (cleanText(req.body?.periodLabel, 40) || derivePeriodLabelFromIso(date)).toUpperCase();

    const kardusKg = parseNullableKg(req.body?.kardusKg);
    const botolKg = parseNullableKg(req.body?.botolKg);
    const kertasKg = parseNullableKg(req.body?.kertasKg);
    const daurUlangLainnyaKg = parseNullableKg(req.body?.daurUlangLainnyaKg);
    const residuKg = parseNullableKg(req.body?.residuKg);
    const mudahTeruraiKg = parseNullableKg(req.body?.mudahTeruraiKg);
    const olahDaurUlangKg = parseNullableKg(req.body?.olahDaurUlangKg);
    const olahResiduKg = parseNullableKg(req.body?.olahResiduKg);
    const olahMudahTeruraiKg = parseNullableKg(req.body?.olahMudahTeruraiKg);

    const hasAnyWeight = [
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

    if (!hasAnyWeight) {
      res.status(400).json({ error: 'Minimal satu kolom berat sampah (Kg) harus diisi lebih dari 0.' });
      return;
    }

    const list = (hseStore.domesticWaste ??= []);
    const samePeriodCount = list.filter((e) => e.periodLabel === periodLabel).length;

    const entry: DomesticWasteEntry = {
      id: `dw-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      no: samePeriodCount + 1,
      periodLabel,
      date,
      dateLabel,
      sumberSampah,
      kardusKg,
      botolKg,
      kertasKg,
      daurUlangLainnyaKg,
      residuKg,
      mudahTeruraiKg,
      petugas: cleanText(req.body?.petugas, 60) || req.user!.name.split(' ')[0] || 'Petugas TPS',
      olahDaurUlangKg,
      olahResiduKg,
      olahMudahTeruraiKg,
      namaPerusahaan: cleanText(req.body?.namaPerusahaan, 100) || 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: cleanText(req.body?.penanggungJawabTps, 100) || 'Unit Lingkungan (HSE)',
      updatedAt: new Date().toISOString(),
    };

    list.push(entry);
    saveStore(hseStore);
    broadcastEvent('waste:created', { entry });
    res.status(201).json({ entry });
  });

  app.patch('/api/domestic-waste/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.domesticWaste ??= []);
    const entry = list.find((e) => e.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Data log book sampah domestik tidak ditemukan.' });
      return;
    }

    if (req.body?.date !== undefined) {
      const nextDate = normalizeWasteIsoDate(req.body.date);
      entry.date = nextDate;
      entry.dateLabel = cleanText(req.body?.dateLabel, 24) || formatIsoToExcelDate(nextDate);
      entry.periodLabel = (cleanText(req.body?.periodLabel, 40) || derivePeriodLabelFromIso(nextDate)).toUpperCase();
    } else if (req.body?.periodLabel !== undefined) {
      const nextPeriod = cleanText(req.body.periodLabel, 40).toUpperCase();
      if (nextPeriod) entry.periodLabel = nextPeriod;
    }
    if (req.body?.sumberSampah !== undefined) {
      const nextSrc = cleanText(req.body.sumberSampah, 80);
      if (nextSrc) entry.sumberSampah = nextSrc;
    }
    if (req.body?.kardusKg !== undefined) entry.kardusKg = parseNullableKg(req.body.kardusKg);
    if (req.body?.botolKg !== undefined) entry.botolKg = parseNullableKg(req.body.botolKg);
    if (req.body?.kertasKg !== undefined) entry.kertasKg = parseNullableKg(req.body.kertasKg);
    if (req.body?.daurUlangLainnyaKg !== undefined) entry.daurUlangLainnyaKg = parseNullableKg(req.body.daurUlangLainnyaKg);
    if (req.body?.residuKg !== undefined) entry.residuKg = parseNullableKg(req.body.residuKg);
    if (req.body?.mudahTeruraiKg !== undefined) entry.mudahTeruraiKg = parseNullableKg(req.body.mudahTeruraiKg);
    if (req.body?.petugas !== undefined) entry.petugas = cleanText(req.body.petugas, 60) || entry.petugas;
    if (req.body?.olahDaurUlangKg !== undefined) entry.olahDaurUlangKg = parseNullableKg(req.body.olahDaurUlangKg);
    if (req.body?.olahResiduKg !== undefined) entry.olahResiduKg = parseNullableKg(req.body.olahResiduKg);
    if (req.body?.olahMudahTeruraiKg !== undefined) entry.olahMudahTeruraiKg = parseNullableKg(req.body.olahMudahTeruraiKg);
    if (req.body?.penanggungJawabTps !== undefined) {
      entry.penanggungJawabTps = cleanText(req.body.penanggungJawabTps, 100) || entry.penanggungJawabTps;
    }
    entry.updatedAt = new Date().toISOString();

    saveStore(hseStore);
    broadcastEvent('waste:updated', { entry });
    res.json({ entry });
  });

  app.delete('/api/domestic-waste/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const list = (hseStore.domesticWaste ??= []);
    const idx = list.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data log book sampah domestik tidak ditemukan.' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    saveStore(hseStore);
    broadcastEvent('waste:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  app.post('/api/domestic-waste/import', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris valid untuk diimpor dari file Excel sampah domestik.' });
      return;
    }

    const list = (hseStore.domesticWaste ??= []);
    const imported: DomesticWasteEntry[] = [];
    const nowIso = new Date().toISOString();

    for (const raw of rows.slice(0, 1000)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const sumberSampah = cleanText(obj.sumberSampah, 80);
      if (!sumberSampah) continue;

      const kardusKg = parseNullableKg(obj.kardusKg);
      const botolKg = parseNullableKg(obj.botolKg);
      const kertasKg = parseNullableKg(obj.kertasKg);
      const daurUlangLainnyaKg = parseNullableKg(obj.daurUlangLainnyaKg);
      const residuKg = parseNullableKg(obj.residuKg);
      const mudahTeruraiKg = parseNullableKg(obj.mudahTeruraiKg);
      const olahDaurUlangKg = parseNullableKg(obj.olahDaurUlangKg);
      const olahResiduKg = parseNullableKg(obj.olahResiduKg);
      const olahMudahTeruraiKg = parseNullableKg(obj.olahMudahTeruraiKg);

      const hasAnyWeight = [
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
      if (!hasAnyWeight) continue;

      const date = normalizeWasteIsoDate(obj.date);
      const dateLabel = cleanText(obj.dateLabel, 24) || formatIsoToExcelDate(date);
      const periodLabel = (cleanText(obj.periodLabel, 40) || derivePeriodLabelFromIso(date)).toUpperCase();
      const samePeriodCount = list.filter((e) => e.periodLabel === periodLabel).length;

      const entry: DomesticWasteEntry = {
        id: `dw-imp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        no: samePeriodCount + 1,
        periodLabel,
        date,
        dateLabel,
        sumberSampah,
        kardusKg,
        botolKg,
        kertasKg,
        daurUlangLainnyaKg,
        residuKg,
        mudahTeruraiKg,
        petugas: cleanText(obj.petugas, 60) || req.user!.name.split(' ')[0] || 'Petugas TPS',
        olahDaurUlangKg,
        olahResiduKg,
        olahMudahTeruraiKg,
        namaPerusahaan: cleanText(obj.namaPerusahaan, 100) || 'Mayapada Hospital Kuningan (MHKN)',
        penanggungJawabTps: cleanText(obj.penanggungJawabTps, 100) || 'Unit Lingkungan (HSE)',
        updatedAt: nowIso,
      };
      list.push(entry);
      imported.push(entry);
    }

    if (imported.length === 0) {
      res.status(400).json({ error: 'Kolom file Excel belum sesuai format Log Book Sampah Domestik TPS.' });
      return;
    }

    saveStore(hseStore);
    broadcastEvent('waste:imported', { entries: imported });
    res.status(201).json({ importedCount: imported.length, entries: imported });
  });

  // Mark notifications as read for current user
  app.patch('/api/notifications/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : null;
    for (const notif of hseStore.notifications) {
      if (!ids || ids.includes(notif.id)) {
        if (!notif.readBy.includes(user.id)) {
          notif.readBy.push(user.id);
        }
      }
    }
    saveStore(hseStore);
    res.json({ ok: true });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mayapada Hospital Kuningan (MHKN) HSE Portal running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HSE server:', err);
  process.exit(1);
});
